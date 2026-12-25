// HelioString - Unified AC/DC Cable & Breaker Sizing Calculation Engine
// References: PUIL 2011 §5.5, IEC 60364-5-52, IEC 60364-7-712, IEC 60947, EN 50618

import {
  CableRatingRow,
  lvCableRatings,
  lvXlpeCableRatings,
  mvCableRatings,
  pvDcCableRatings,
  standardBreakerSizes,
  dcFuseAndBreakerSizes,
  mvProtectionRatings,
  standardTransformerSizes,
  installationDerating,
  getResistanceAtTemp,
  getACResistance,
  getCableReactance,
  getCableOperatingTemp,
  getTempDeratingFactor,
  getEn50618TempDeratingFactor,
  CableBrandId,
} from './cableBreakerData'

// ===== Types =====

export type VoltageOption = 'lv' | 'mv'
export type LvInsulationType = 'xlpe' | 'pvc'
export type PhaseCount = 1 | 3
export type ConductorType = 'cu' | 'al'
export type InstallMethod = 'air' | 'tray' | 'conduit' | 'buried'
export type StatusLabel = 'ok' | 'warning' | 'overload'

export type SystemMode = 'ac' | 'dc'
export type BreakerLoadType = 'continuous_pv' | 'general'
export type DcInputMode = 'isc' | 'power'
export type DcSafetyMode = 'pv_156' | 'feeder_125'

export interface CableBreakerInput {
  systemMode?: SystemMode
  // AC parameters
  voltageOption: VoltageOption
  lvInsulation?: LvInsulationType   // 'xlpe' (N2XY 90°C) | 'pvc' (NYY 70°C)
  acVoltageV?: number
  lvVoltage?: number                // Legacy alias fallback if acVoltageV omitted
  powerKw: number
  cosPhi: number
  phases: PhaseCount
  breakerLoadType?: BreakerLoadType
  // DC parameters
  dcInputMode?: DcInputMode
  dcVoltageV?: number
  dcVocClass?: 1000 | 1500
  stringIsc?: number
  stringCount?: number
  dcSafetyMode?: DcSafetyMode
  // Common cable & installation parameters
  cableBrand: CableBrandId
  conductor: ConductorType
  cableLength: number
  installMethod: InstallMethod
  ambientTemp: number
  maxVdropTarget?: number
  autoUpsizeVdrop?: boolean         // false (default: Murni KHA Arus) | true (KHA + Auto V-Drop)
  cableSizeOverride?: 'auto' | number
}

export type CompleteCableBreakerInput = Required<Omit<CableBreakerInput, 'lvVoltage'>> & {
  lvVoltage?: number
}

export interface CableBreakerPrefill {
  seq: number
  sourceLabel: string
  patch: Partial<CableBreakerInput>
}

export interface CableBreakerResult {
  // Status / mode summary
  isReady: boolean
  systemMode: SystemMode
  voltage: number
  voltageLabel: string
  powerKw: number
  cosPhi: number
  phases: PhaseCount

  // Current calculations
  designCurrent: number
  designCurrentSF: number
  safetyFactorUsed: number
  breakerFactorUsed: number
  currentFormulaText: string

  // Cable selection (auto-recommended or manual override)
  cableType: string
  cableBrandLabel: string
  conductorLabel: string
  selectedCableSize: number
  recommendedParallel: number
  cableCurrentRatingPerCore: number
  cableDeratedAmpacity: number
  cableTotalAmpacity: number
  ampacityUtilization: number
  availableCableSizes: number[]
  upsizedReason?: 'ampacity' | 'breaker_coord' | 'vdrop' | 'manual'

  // Voltage drop & power loss
  voltageDrop: number
  voltageDropPercent: number
  powerLossW: number
  powerLossPct: number

  // Protection device
  recommendedBreaker: number
  breakerMargin: number
  protectionDeviceLabel: string

  // Transformer (MV AC only)
  apparentPowerKVA: number
  transformerRequiredKVA: number
  recommendedTransformerKVA: number

  // Status
  overallStatus: StatusLabel
  messages: string[]

  // Short-circuit capacity check (informational)
  cableThermalCapacity: number
}

// ===== Constants =====

const TRANSFORMER_LOADING = 0.80 // SPLN No.50/1997 & SPLN No.17/2014 — max 80% loading
const MAX_PARALLEL = 4

// ===== Defaults & Helpers =====

export function createDefaultCableBreakerInput(): CompleteCableBreakerInput {
  return {
    systemMode: 'ac',
    voltageOption: 'lv',
    lvInsulation: 'xlpe',
    acVoltageV: 400,
    powerKw: 0,
    cosPhi: 0.95,
    phases: 3,
    breakerLoadType: 'continuous_pv',
    dcInputMode: 'isc',
    dcVoltageV: 700,
    dcVocClass: 1500,
    stringIsc: 0,
    stringCount: 1,
    dcSafetyMode: 'pv_156',
    cableBrand: 'supreme',
    conductor: 'cu',
    cableLength: 0,
    installMethod: 'tray',
    ambientTemp: 35,
    maxVdropTarget: 3.0,
    autoUpsizeVdrop: false,
    cableSizeOverride: 'auto',
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(val, max))
}

function finiteOr(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback
}

function finitePositiveOrZero(val: number | undefined): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : 0
}

function findNextRating(table: number[], required: number): number {
  for (const sz of table) {
    if (sz >= required) return sz
  }
  return table[table.length - 1]
}

function findTransformerSize(required: number): number {
  for (const sz of standardTransformerSizes) {
    if (sz >= required) return sz
  }
  return standardTransformerSizes[standardTransformerSizes.length - 1]
}

function formatVoltageKv(voltageV: number): string {
  const kv = voltageV / 1000
  return Number.isInteger(kv) ? `${kv}` : kv.toFixed(1)
}

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

// ===== Core Calculation =====

export function calculateCableBreaker(rawInput: CableBreakerInput | Partial<CableBreakerInput>): CableBreakerResult {
  const defaults = createDefaultCableBreakerInput()
  const messages: string[] = []

  const systemMode: SystemMode = rawInput.systemMode === 'dc' ? 'dc' : 'ac'
  const voltageOption: VoltageOption = rawInput.voltageOption === 'mv' ? 'mv' : 'lv'
  const lvInsulation: LvInsulationType = rawInput.lvInsulation === 'pvc' ? 'pvc' : 'xlpe'
  const phases: PhaseCount = rawInput.phases === 1 ? 1 : 3
  const breakerLoadType: BreakerLoadType = rawInput.breakerLoadType === 'general' ? 'general' : 'continuous_pv'
  const autoUpsizeVdrop: boolean = rawInput.autoUpsizeVdrop === true

  const dcInputMode: DcInputMode = rawInput.dcInputMode === 'power' ? 'power' : 'isc'
  const dcVocClass: 1000 | 1500 = rawInput.dcVocClass === 1000 ? 1000 : 1500
  const dcSafetyMode: DcSafetyMode = rawInput.dcSafetyMode === 'feeder_125' ? 'feeder_125' : 'pv_156'

  const cableBrand: CableBrandId = rawInput.cableBrand ?? defaults.cableBrand
  const conductor: ConductorType = rawInput.conductor === 'al' ? 'al' : 'cu'
  const installMethod: InstallMethod = rawInput.installMethod ?? defaults.installMethod

  const powerKw = finitePositiveOrZero(rawInput.powerKw)
  const cosPhi = clamp(finiteOr(rawInput.cosPhi, defaults.cosPhi), 0.6, 1.0)
  const cableLength = finitePositiveOrZero(rawInput.cableLength)
  const ambientTemp = clamp(finiteOr(rawInput.ambientTemp, defaults.ambientTemp), 15, 70)
  const maxVdropTarget = clamp(
    finiteOr(rawInput.maxVdropTarget, systemMode === 'dc' ? 2.0 : 3.0),
    0.1,
    25.0,
  )

  const cableSizeOverride: 'auto' | number =
    typeof rawInput.cableSizeOverride === 'number' && Number.isFinite(rawInput.cableSizeOverride) && rawInput.cableSizeOverride > 0
      ? rawInput.cableSizeOverride
      : 'auto'

  // --- 1. Resolve system voltage & formula ---
  let acVoltageV: number
  if (rawInput.acVoltageV !== undefined) {
    acVoltageV = finitePositiveOrZero(rawInput.acVoltageV)
  } else if (voltageOption === 'lv' && rawInput.lvVoltage !== undefined) {
    const lv = finitePositiveOrZero(rawInput.lvVoltage)
    acVoltageV = lv > 0 ? (phases === 3 ? Math.round(lv * Math.sqrt(3)) : lv) : 0
  } else {
    acVoltageV = voltageOption === 'mv' ? 20000 : (phases === 3 ? 400 : 230)
  }

  const dcVoltageV = rawInput.dcVoltageV !== undefined
    ? finitePositiveOrZero(rawInput.dcVoltageV)
    : defaults.dcVoltageV

  const stringIsc = finitePositiveOrZero(rawInput.stringIsc)
  const stringCount = rawInput.stringCount !== undefined
    ? (Number.isFinite(rawInput.stringCount) && rawInput.stringCount > 0 ? Math.round(rawInput.stringCount) : 0)
    : defaults.stringCount

  const isDc = systemMode === 'dc'
  const isMv = !isDc && voltageOption === 'mv'

  const voltage = isDc ? dcVoltageV : acVoltageV
  const effectivePhases: PhaseCount = isDc ? 1 : phases

  const voltageLabel = isDc
    ? `${voltage} V DC (${dcVocClass}V class)`
    : isMv
      ? `${formatVoltageKv(voltage)} kV AC (MV)`
      : `${voltage} V AC (LV)`

  // --- 2. Design current & formula text ---
  let designCurrent = 0
  let currentFormulaText: string

  if (isDc) {
    if (dcInputMode === 'isc') {
      currentFormulaText = 'I = N_str × I_sc'
      if (voltage > 0 && stringIsc > 0 && stringCount > 0) {
        designCurrent = stringCount * stringIsc
      }
    } else {
      currentFormulaText = 'I = P_dc / V_mp'
      if (voltage > 0 && powerKw > 0) {
        designCurrent = (powerKw * 1000) / voltage
      }
    }
  } else if (phases === 3) {
    currentFormulaText = 'I = P / (√3 · V_LL · cosφ)'
    if (voltage > 0 && powerKw > 0) {
      designCurrent = (powerKw * 1000) / (Math.sqrt(3) * voltage * cosPhi)
    }
  } else {
    currentFormulaText = 'I = P / (V_LN · cosφ)'
    if (voltage > 0 && powerKw > 0) {
      designCurrent = (powerKw * 1000) / (voltage * cosPhi)
    }
  }

  if (!Number.isFinite(designCurrent) || designCurrent < 0) designCurrent = 0

  // --- 3. Select cable rating table, thermal/derating params & available sizes ---
  const isLvXlpe = !isDc && !isMv && lvInsulation === 'xlpe'
  const ratings: CableRatingRow[] = isDc
    ? pvDcCableRatings
    : isMv
      ? mvCableRatings
      : isLvXlpe
        ? lvXlpeCableRatings
        : lvCableRatings

  const cableType = isDc
    ? (conductor === 'cu' ? `EN 50618 H1Z2Z2-K ${dcVocClass}V DC` : `XLPE ${dcVocClass}V DC`)
    : isMv
      ? `XLPE ${formatVoltageKv(voltage > 0 ? voltage : 20000)}kV`
      : isLvXlpe
        ? 'XLPE 0.6/1kV (N2XY)'
        : 'PVC 0.6/1kV (NYY)'

  const isXlpe = isDc || isMv || isLvXlpe
  const opTemp = isXlpe ? 90 : getCableOperatingTemp(false)
  const tempFactor = isDc && conductor === 'cu'
    ? getEn50618TempDeratingFactor(ambientTemp)
    : getTempDeratingFactor(ambientTemp, isXlpe)
  const installFactor = installationDerating[installMethod] ?? 1.0
  const overallDerating = tempFactor * installFactor

  const currentPerCore = conductor === 'cu'
    ? (entry: CableRatingRow) => installMethod === 'buried' ? (entry.cuBuried ?? entry.cuAir) : entry.cuAir
    : (entry: CableRatingRow) => installMethod === 'buried' ? (entry.alBuried ?? entry.alAir) : entry.alAir

  const availableCableSizes = ratings
    .filter(entry => currentPerCore(entry) > 0)
    .map(entry => entry.size)

  // --- 4. Safety & breaker factors ---
  // PUIL 2011 §5.5: cable KHA safety factor is 1.25× on AC / DC feeder, 1.56× on PV DC string
  const safetyFactorUsed = isDc
    ? (dcInputMode === 'isc' && dcSafetyMode === 'pv_156' ? 1.56 : 1.25)
    : 1.25
  const breakerFactorUsed = isDc
    ? safetyFactorUsed
    : isMv
      ? 1.25
      : (breakerLoadType === 'continuous_pv' ? 1.25 : 1.0)
  const designCurrentSF = designCurrent * safetyFactorUsed

  const baseProtectionLabel = isDc
    ? (dcInputMode === 'isc' && dcSafetyMode === 'pv_156'
        ? `gPV DC String Fuse ${dcVocClass}V DC`
        : `DC MCCB ${dcVocClass}V DC`)
    : isMv
      ? 'MV HRC Fuse / VCB'
      : `MCCB / MCB ${voltage > 0 ? voltage : 400}V AC`

  const cableBrandLabel = cableBrand.charAt(0).toUpperCase() + cableBrand.slice(1)
  const conductorLabel = conductor === 'cu' ? 'Tembaga (Cu)' : 'Aluminium (Al)'

  const isReady = designCurrent > 0 && voltage > 0

  if (!isReady) {
    return {
      isReady: false,
      systemMode,
      voltage,
      voltageLabel,
      powerKw: round2(powerKw),
      cosPhi,
      phases: effectivePhases,
      designCurrent: 0,
      designCurrentSF: 0,
      safetyFactorUsed,
      breakerFactorUsed,
      currentFormulaText,
      cableType,
      cableBrandLabel,
      conductorLabel,
      selectedCableSize: 0,
      recommendedParallel: 1,
      cableCurrentRatingPerCore: 0,
      cableDeratedAmpacity: 0,
      cableTotalAmpacity: 0,
      ampacityUtilization: 0,
      availableCableSizes,
      voltageDrop: 0,
      voltageDropPercent: 0,
      powerLossW: 0,
      powerLossPct: 0,
      recommendedBreaker: 0,
      breakerMargin: 0,
      protectionDeviceLabel: baseProtectionLabel,
      apparentPowerKVA: 0,
      transformerRequiredKVA: 0,
      recommendedTransformerKVA: 0,
      overallStatus: 'ok',
      messages: [],
      cableThermalCapacity: 0,
    }
  }

  // --- 5. Size protection device first ---
  const breakerReq = designCurrent * breakerFactorUsed
  let recommendedBreaker: number
  if (isDc) {
    const minDc = dcInputMode === 'isc' && dcSafetyMode === 'pv_156' ? 10 : 6
    recommendedBreaker = findNextRating(dcFuseAndBreakerSizes, Math.max(breakerReq, minDc))
  } else if (isMv) {
    recommendedBreaker = findNextRating(mvProtectionRatings, Math.max(breakerReq, 6.3))
  } else {
    recommendedBreaker = findNextRating(standardBreakerSizes, breakerReq)
  }

  const protectionDeviceLabel = isDc
    ? recommendedBreaker <= 32
      ? dcInputMode === 'isc'
        ? `gPV DC String Fuse / DC MCB ${dcVocClass}V DC`
        : `DC MCB ${dcVocClass}V DC`
      : `DC MCCB ${dcVocClass}V DC`
    : isMv
      ? `MV HRC Fuse / VCB ${recommendedBreaker}A Trip`
      : baseProtectionLabel

  const breakerMargin = designCurrent > 0
    ? ((recommendedBreaker - designCurrent) / designCurrent) * 100
    : 0

  // --- 6. Voltage-drop & power-loss evaluators for a candidate (size, n) ---
  const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi))

  const calcVdrop = (size: number, n: number): { vdrop: number; vdropPct: number } => {
    const safeN = Math.max(n, 1)
    let vdrop: number
    if (isDc) {
      const rDc = getResistanceAtTemp(size, conductor, opTemp)
      vdrop = 2 * designCurrent * (cableLength / 1000) * rDc / safeN
    } else {
      const rAc = getACResistance(size, conductor, opTemp)
      const x = getCableReactance(size, isMv)
      const factor = phases === 3 ? Math.sqrt(3) : 2
      vdrop = factor * designCurrent * (cableLength / 1000) * (rAc * cosPhi + x * sinPhi) / safeN
    }
    if (!Number.isFinite(vdrop) || vdrop < 0) vdrop = 0
    const vdropPct = voltage > 0 ? (vdrop / voltage) * 100 : 0
    return { vdrop, vdropPct: Number.isFinite(vdropPct) ? vdropPct : 0 }
  }

  // --- 7. Cable selection (auto strictly by KHA, or KHA + V-drop if autoUpsizeVdrop=true, or manual override) ---
  const minAutoSize = isDc ? 4 : 0
  const enforceVdropInAuto = autoUpsizeVdrop && cableLength > 0

  interface Candidate {
    size: number
    n: number
    baseRating: number
    derated: number
    total: number
    vdrop: number
    vdropPct: number
  }

  let selectedCableSize = ratings[ratings.length - 1].size
  let recommendedParallel = 1
  let cableRatingPerCore = 0
  let cableDeratedAmpacity = 0
  let cableTotalAmpacity = 0
  let upsizedReason: CableBreakerResult['upsizedReason'] = 'ampacity'
  let ampacityMet = false
  let vdropTargetMet = true

  if (cableSizeOverride !== 'auto') {
    upsizedReason = 'manual'
    const matched = ratings.find(r => r.size === cableSizeOverride)
    const baseRating = matched ? currentPerCore(matched) : 0
    selectedCableSize = cableSizeOverride

    if (!matched || baseRating <= 0) {
      recommendedParallel = 1
      cableRatingPerCore = 0
      cableDeratedAmpacity = 0
      cableTotalAmpacity = 0
      ampacityMet = false
      messages.push(
        `⚠️ ${cableSizeOverride} mm² is unavailable for ${conductorLabel} in ${cableType} — select ≥ ${availableCableSizes[0] ?? 16} mm²`,
      )
    } else {
      const derated = baseRating * overallDerating
      let chosenN = 0
      for (let n = 1; n <= MAX_PARALLEL; n++) {
        if (derated * n >= designCurrentSF) {
          chosenN = n
          break
        }
      }
      if (chosenN === 0) {
        chosenN = isDc && dcInputMode === 'isc' && stringCount === 1 ? 1 : MAX_PARALLEL
      }
      recommendedParallel = chosenN
      cableRatingPerCore = baseRating
      cableDeratedAmpacity = derated
      cableTotalAmpacity = derated * chosenN
      ampacityMet = cableTotalAmpacity >= designCurrentSF
    }
  } else {
    let firstAmpacity: Candidate | null = null
    let firstFull: Candidate | null = null
    let largestValid: Candidate | null = null

    for (let n = 1; n <= MAX_PARALLEL; n++) {
      for (const entry of ratings) {
        if (entry.size < minAutoSize) continue
        const baseRating = currentPerCore(entry)
        if (baseRating <= 0) continue

        const derated = baseRating * overallDerating
        const total = derated * n
        const { vdrop, vdropPct } = calcVdrop(entry.size, n)
        const cand: Candidate = {
          size: entry.size,
          n,
          baseRating,
          derated,
          total,
          vdrop,
          vdropPct,
        }
        largestValid = cand

        if (!firstAmpacity && total >= designCurrentSF) {
          firstAmpacity = cand
          if (!enforceVdropInAuto) {
            firstFull = cand
            break
          }
        }
        if (enforceVdropInAuto && !firstFull && total >= designCurrentSF && vdropPct <= maxVdropTarget) {
          firstFull = cand
          break
        }
      }
      if (firstFull) break
    }

    if (firstFull) {
      selectedCableSize = firstFull.size
      recommendedParallel = firstFull.n
      cableRatingPerCore = firstFull.baseRating
      cableDeratedAmpacity = firstFull.derated
      cableTotalAmpacity = firstFull.total
      ampacityMet = true
      vdropTargetMet = !enforceVdropInAuto || firstFull.vdropPct <= maxVdropTarget

      if (enforceVdropInAuto && firstAmpacity && (firstFull.n !== firstAmpacity.n || firstFull.size !== firstAmpacity.size)) {
        upsizedReason = 'vdrop'
      } else {
        upsizedReason = 'ampacity'
      }
    } else if (largestValid) {
      selectedCableSize = largestValid.size
      recommendedParallel = largestValid.n
      cableRatingPerCore = largestValid.baseRating
      cableDeratedAmpacity = largestValid.derated
      cableTotalAmpacity = largestValid.total
      ampacityMet = largestValid.total >= designCurrentSF
      vdropTargetMet = !enforceVdropInAuto || largestValid.vdropPct <= maxVdropTarget
      if (ampacityMet && !vdropTargetMet) {
        upsizedReason = 'vdrop'
      }
    }
  }

  const ampacityUtilization = cableTotalAmpacity > 0
    ? (designCurrentSF / cableTotalAmpacity) * 100
    : 0

  // --- 8. Final voltage drop & power loss ---
  const { vdrop: voltageDrop, vdropPct: voltageDropPercent } = calcVdrop(
    selectedCableSize,
    recommendedParallel,
  )

  const effectiveResPerCore = (isDc
    ? getResistanceAtTemp(selectedCableSize, conductor, opTemp)
    : getACResistance(selectedCableSize, conductor, opTemp)) * (cableLength / 1000) / Math.max(recommendedParallel, 1)

  const lossMultiplier = isDc ? 2 : (phases === 3 ? 3 : 2)
  let powerLossW = lossMultiplier * designCurrent * designCurrent * effectiveResPerCore
  if (!Number.isFinite(powerLossW) || powerLossW < 0) powerLossW = 0

  const activePowerW = isDc
    ? (dcInputMode === 'power' ? powerKw * 1000 : designCurrent * voltage)
    : powerKw * 1000
  const powerLossPct = activePowerW > 0 && Number.isFinite(powerLossW)
    ? (powerLossW / activePowerW) * 100
    : 0

  // --- 9. Transformer sizing (MV AC only) ---
  const effectivePowerKw = isDc
    ? (dcInputMode === 'power' ? powerKw : (designCurrent * voltage) / 1000)
    : powerKw
  const apparentPowerKVA = isMv && effectivePowerKw > 0 && cosPhi > 0
    ? effectivePowerKw / cosPhi
    : 0
  const transformerRequiredKVA = isMv ? apparentPowerKVA / TRANSFORMER_LOADING : 0
  const recommendedTransformerKVA = isMv ? findTransformerSize(transformerRequiredKVA) : 0

  // --- 10. Status & messages ---
  let overallStatus: StatusLabel = 'ok'

  if (!ampacityMet || cableTotalAmpacity <= 0) {
    overallStatus = 'overload'
    if (cableTotalAmpacity > 0) {
      messages.push(
        `⚠️ Cable ampacity (${cableTotalAmpacity.toFixed(1)} A) < required (${designCurrentSF.toFixed(1)} A) — increase cable size or parallel count`,
      )
    }
  } else if (cableTotalAmpacity < designCurrentSF * 1.15) {
    overallStatus = 'warning'
    messages.push(
      `⚡ Cable ampacity (${cableTotalAmpacity.toFixed(1)} A) is marginal — only ${((cableTotalAmpacity / designCurrentSF - 1) * 100).toFixed(0)}% headroom`,
    )
  }

  if (!vdropTargetMet) {
    overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
    messages.push(
      `📉 Voltage drop (${voltageDropPercent.toFixed(2)}%) exceeds ${maxVdropTarget.toFixed(1)}% target even at ${MAX_PARALLEL}× ${selectedCableSize} mm² — reduce run length or raise target`,
    )
  } else if (voltageDropPercent > maxVdropTarget) {
    overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
    messages.push(
      `📉 Voltage drop (${voltageDropPercent.toFixed(2)}%) exceeds ${maxVdropTarget.toFixed(1)}% target — increase cable size or reduce length`,
    )
  }

  if (!isMv && cableTotalAmpacity > 0 && recommendedBreaker > cableTotalAmpacity) {
    if (ampacityMet && cableSizeOverride === 'auto' && recommendedBreaker >= 100) {
      messages.push(
        `ℹ️ Frame MCCB (${recommendedBreaker} A) > KHA kabel (${cableTotalAmpacity.toFixed(1)} A) — atur setelan adjustable thermal trip Ir ≤ ${Math.floor(cableTotalAmpacity)} A (KHA sudah ≥ ${safetyFactorUsed}× In = ${designCurrentSF.toFixed(1)} A)`,
      )
    } else {
      overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
      messages.push(
        `🔌 Protection (${recommendedBreaker} A) exceeds cable ampacity (${cableTotalAmpacity.toFixed(1)} A) — setel trip Ir ≤ ${Math.floor(cableTotalAmpacity)} A atau naikkan ukuran kabel`,
      )
    }
  } else if (isMv && cableTotalAmpacity > 0 && recommendedBreaker > cableTotalAmpacity) {
    messages.push(
      `ℹ️ MV frame/fuse rating (${recommendedBreaker} A) > cable KHA (${cableTotalAmpacity.toFixed(1)} A) — configure VCB CT/protection relay trip ≤ ${cableTotalAmpacity.toFixed(1)} A (do not use uncoordinated ${recommendedBreaker} A HRC fuse)`,
    )
  } else if (cableTotalAmpacity > 0) {
    const breakerToCable = (recommendedBreaker / cableTotalAmpacity) * 100
    if (breakerToCable > 90) {
      messages.push(
        `🔌 Protection (${recommendedBreaker} A ${protectionDeviceLabel}) at ${breakerToCable.toFixed(0)}% of cable capacity — operating near limit`,
      )
    } else {
      messages.push(
        `✅ Protection (${recommendedBreaker} A · ${protectionDeviceLabel}) coordinated with cable (${cableTotalAmpacity.toFixed(1)} A)`,
      )
    }
  }

  if (breakerReq > recommendedBreaker) {
    overallStatus = 'overload'
    messages.push(
      `⚠️ Required protection rating (${breakerReq.toFixed(1)} A) exceeds max standard device table (${recommendedBreaker} A) — use parallel feeders or ACB/custom switchgear.`,
    )
  }

  if (!isDc && !isMv && voltage > 1000) {
    overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
    messages.push(
      `⚠️ Voltage (${voltage} V AC) exceeds standard 0.6/1 kV LV cable rating — verify 1.5 kV insulation or switch to MV.`,
    )
  }
  if (!isDc && isMv && (voltage < 1000 || voltage > 50000)) {
    overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
    messages.push(
      `⚠️ MV voltage (${(voltage / 1000).toFixed(1)} kV) is outside standard 1–36 kV MV XLPE cable class.`,
    )
  }
  if (isDc && voltage > dcVocClass) {
    overallStatus = 'overload'
    messages.push(
      `⚠️ Operating DC voltage (${voltage} V) exceeds selected ${dcVocClass} V DC protection class!`,
    )
  }
  if (isDc && isReady && dcInputMode === 'isc' && stringCount <= 2) {
    messages.push(
      'ℹ️ Inline string fusing is optional for ≤ 2 parallel strings (IEC 62548) unless potential backfeed exceeds module reverse-current rating; use DC MCB/isolator as needed.',
    )
  }

  const cableLabel = `${selectedCableSize} mm²`
  if (ampacityMet) {
    if (recommendedParallel > 1) {
      messages.push(
        `🔀 Recommended: ${recommendedParallel}× ${cableLabel} (total KHA ${cableTotalAmpacity.toFixed(1)} A) — ensure equal current sharing`,
      )
    } else {
      messages.push(
        `✅ Selected cable: 1× ${cableLabel} (KHA ${cableTotalAmpacity.toFixed(1)} A)${upsizedReason === 'vdrop' ? ` · upsized for ≤${maxVdropTarget.toFixed(1)}% Vdrop` : ''}`,
      )
    }
  }

  if (installFactor < 0.85) {
    messages.push(
      `🌡️ Installation derating (${installFactor.toFixed(2)}) significantly reduces ampacity — consider ventilation or tray instead of conduit`,
    )
  }

  messages.push(
    `📋 Design current: ${designCurrent.toFixed(2)} A → with SF ${safetyFactorUsed}: ${designCurrentSF.toFixed(2)} A (${currentFormulaText})`,
  )

  if (isMv) {
    if (transformerRequiredKVA > recommendedTransformerKVA) {
      overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
      messages.push(
        `⚠️ Required transformer (${transformerRequiredKVA.toFixed(1)} kVA) exceeds max standard single unit (${recommendedTransformerKVA} kVA) — use parallel transformers.`,
      )
    }
    messages.push(
      `🏭 Recommended transformer: ${recommendedTransformerKVA} kVA (load ${apparentPowerKVA.toFixed(1)} kVA ÷ ${(TRANSFORMER_LOADING * 100).toFixed(0)}% loading = ${transformerRequiredKVA.toFixed(1)} kVA) — SPLN No.50/1997`,
    )
  }

  // --- 11. Cable thermal capacity (informational) ---
  const kFactor = conductor === 'cu' ? (isXlpe ? 143 : 115) : (isXlpe ? 94 : 76)
  const cableThermalCapacity = selectedCableSize > 0
    ? (kFactor * selectedCableSize / 1000) ** 2
    : 0

  return {
    isReady: true,
    systemMode,
    voltage,
    voltageLabel,
    powerKw: round2(effectivePowerKw),
    cosPhi,
    phases: effectivePhases,
    designCurrent: round2(designCurrent),
    designCurrentSF: round2(designCurrentSF),
    safetyFactorUsed,
    breakerFactorUsed,
    currentFormulaText,
    cableType,
    cableBrandLabel,
    conductorLabel,
    selectedCableSize,
    recommendedParallel,
    cableCurrentRatingPerCore: cableRatingPerCore,
    cableDeratedAmpacity: round2(cableDeratedAmpacity),
    cableTotalAmpacity: round2(cableTotalAmpacity),
    ampacityUtilization: round2(ampacityUtilization),
    availableCableSizes,
    upsizedReason,
    voltageDrop: round2(voltageDrop),
    voltageDropPercent: round2(voltageDropPercent),
    powerLossW: round2(powerLossW),
    powerLossPct: round2(powerLossPct),
    recommendedBreaker,
    breakerMargin: round2(breakerMargin),
    protectionDeviceLabel,
    apparentPowerKVA: round2(apparentPowerKVA),
    transformerRequiredKVA: round2(transformerRequiredKVA),
    recommendedTransformerKVA,
    overallStatus,
    messages,
    cableThermalCapacity: round2(cableThermalCapacity),
  }
}
