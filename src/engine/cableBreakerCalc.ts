// HelioString - Cable & Breaker Sizing Calculation Engine
// References: PUIL 2011 §5.5, IEC 60364-5-52, IEC 60947

import {
  CableRatingRow, lvCableRatings, mvCableRatings,
  standardBreakerSizes, standardTransformerSizes,
  installationDerating,
  getACResistance, getCableReactance, getCableOperatingTemp,
  getTempDeratingFactor, CableBrandId,
} from './cableBreakerData'

// ===== Types =====

export type VoltageOption = 'lv' | 'mv'
export type PhaseCount = 1 | 3
export type ConductorType = 'cu' | 'al'
export type InstallMethod = 'air' | 'tray' | 'conduit' | 'buried'
export type StatusLabel = 'ok' | 'warning' | 'overload'

export interface CableBreakerInput {
  voltageOption: VoltageOption
  lvVoltage: number         // 220–230 V (used when LV)
  powerKw: number           // load power in kW
  cosPhi: number            // power factor (0.6–1.0)
  phases: PhaseCount
  cableBrand: CableBrandId
  conductor: ConductorType
  cableLength: number       // meters (one-way)
  installMethod: InstallMethod
  ambientTemp: number       // °C (20–55)
}

export interface CableBreakerResult {
  // Input summary
  voltage: number
  voltageLabel: string
  powerKw: number
  cosPhi: number
  phases: PhaseCount

  // Current calculations
  designCurrent: number          // I = P / (√3·V·cosφ)
  designCurrentSF: number        // I × 1.25 (safety factor)

  // Cable selection (auto-recommended)
  cableType: string              // 'PVC 0.6/1kV' or 'XLPE 20kV'
  cableBrandLabel: string
  conductorLabel: string
  selectedCableSize: number      // mm²
  recommendedParallel: number    // auto-selected parallel count
  cableCurrentRatingPerCore: number  // A (per core, before derating)
  cableDeratedAmpacity: number    // A (after temp + install derating)
  cableTotalAmpacity: number      // A (× recommendedParallel)
  ampacityUtilization: number     // %

  // Voltage drop
  voltageDrop: number            // V
  voltageDropPercent: number     // % of nominal voltage

  // Breaker
  recommendedBreaker: number     // A (standard size)
  breakerMargin: number          // % margin

  // Transformer (MV only)
  apparentPowerKVA: number       // S = P / cosφ (kVA)
  transformerRequiredKVA: number // S / loading_factor (kVA minimal)
  recommendedTransformerKVA: number // next standard size

  // Status
  overallStatus: StatusLabel
  messages: string[]             // warnings / recommendations

  // Short-circuit capacity check (informational)
  cableThermalCapacity: number   // I²t estimate
}

// ===== Constants =====

const SAFETY_FACTOR = 1.25           // PUIL 2011 §5.5 — untuk kabel
const TRANSFORMER_LOADING = 0.80     // SPLN No.50/1997 & SPLN No.17/2014 — maks 80% pembebanan trafo
const MAX_PARALLEL = 4

// ===== Helpers =====

/** Clamp a number to a range */
function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(val, max))
}

/** Find nearest standard breaker size ≥ required */
function findBreakerSize(required: number): number {
  for (const sz of standardBreakerSizes) {
    if (sz >= required) return sz
  }
  return standardBreakerSizes[standardBreakerSizes.length - 1]
}

/** Find nearest standard transformer size ≥ required */
function findTransformerSize(required: number): number {
  for (const sz of standardTransformerSizes) {
    if (sz >= required) return sz
  }
  return standardTransformerSizes[standardTransformerSizes.length - 1]
}

// ===== Core Calculation =====

export function calculateCableBreaker(input: CableBreakerInput): CableBreakerResult {
  const messages: string[] = []
  const {
    voltageOption, lvVoltage, powerKw, cosPhi, phases,
    cableBrand, conductor, cableLength,
    installMethod, ambientTemp,
  } = input

  // --- 1. System voltage ---
  const voltage = voltageOption === 'lv' ? clamp(lvVoltage, 220, 230) : 20000
  const voltageLabel = voltageOption === 'lv' ? `${voltage} V AC (LV)` : '20 kV AC (MV)'
  const isMv = voltageOption === 'mv'

  // --- 2. Design current ---
  // LV: tegangan = phase-to-neutral (V_L-N), default 220V
  //   3-phase: I = P / (3 × V_L-N × cosφ)  karena P = 3 × V_L-N × I × cosφ
  //   1-phase: I = P / (V × cosφ)
  // MV: tegangan = line-to-line (V_L-L), default 20kV
  //   3-phase: I = P / (√3 × V_L-L × cosφ)
  //   1-phase: I = P / (V × cosφ) — theoretical only
  const powerW = powerKw * 1000
  let designCurrent: number
  if (phases === 3) {
    if (isMv) {
      // MV: V is L-L
      designCurrent = powerW / (Math.sqrt(3) * voltage * cosPhi)
    } else {
      // LV: V is L-N
      designCurrent = powerW / (3 * voltage * cosPhi)
    }
  } else {
    designCurrent = powerW / (voltage * cosPhi)
  }
  if (!isFinite(designCurrent) || designCurrent < 0) designCurrent = 0

  // --- 3. Apply safety factor (1.25) ---
  const designCurrentSF = designCurrent * SAFETY_FACTOR

  // --- 4. Select cable type & rating table ---
  const cableType = isMv ? 'XLPE 20kV' : 'PVC 0.6/1kV'
  const ratings: CableRatingRow[] = isMv ? mvCableRatings : lvCableRatings
  const opTemp = getCableOperatingTemp(isMv)

  // --- 5. Apply derating factors ---
  const tempFactor = getTempDeratingFactor(ambientTemp, isMv)
  const installFactor = installationDerating[installMethod] ?? 1.0
  const overallDerating = tempFactor * installFactor
  const currentPerCore = conductor === 'cu'
    ? (entry: CableRatingRow) => installMethod === 'buried' ? (entry.cuBuried ?? entry.cuAir) : entry.cuAir
    : (entry: CableRatingRow) => installMethod === 'buried' ? (entry.alBuried ?? entry.alAir) : entry.alAir

  // --- 6. Auto-select cable + parallel count ---
  // Priority: prefer single cable (n=1) over multiple parallels
  // Try n=1 for all sizes first, then n=2, n=3, n=4
  let selectedCableSize = ratings[ratings.length - 1].size
  let cableRatingPerCore = 0
  let recommendedParallel = 1
  let cableDeratedAmpacity = 0
  let cableTotalAmpacity = 0
  let found = false

  for (let n = 1; n <= MAX_PARALLEL; n++) {
    for (const entry of ratings) {
      const baseRating = currentPerCore(entry)
      if (baseRating <= 0) continue
      const derated = baseRating * overallDerating
      const total = derated * n

      if (total >= designCurrentSF) {
        selectedCableSize = entry.size
        cableRatingPerCore = baseRating
        recommendedParallel = n
        cableDeratedAmpacity = derated
        cableTotalAmpacity = total
        found = true
        break
      }
    }
    if (found) break
  }

  const ampacityUtilization = cableTotalAmpacity > 0
    ? (designCurrentSF / cableTotalAmpacity) * 100
    : 0

  // --- 7. Voltage drop calculation ---
  // 3-phase: ΔV = √3 × I × L × (R·cosφ + X·sinφ) / (1000 × n)
  // 1-phase: ΔV = 2 × I × L × R / (1000 × n)
  const Rac = getACResistance(selectedCableSize, conductor, opTemp) // Ohm/km
  const X = getCableReactance(selectedCableSize, isMv)             // Ohm/km
  const sinPhi = Math.sqrt(1 - cosPhi * cosPhi)
  const n = Math.max(recommendedParallel, 1)

  let voltageDrop: number
  if (phases === 3) {
    voltageDrop = Math.sqrt(3) * designCurrent * (cableLength / 1000) *
      (Rac * cosPhi + X * sinPhi) / n
  } else {
    voltageDrop = 2 * designCurrent * (cableLength / 1000) * Rac / n
  }
  if (!isFinite(voltageDrop) || voltageDrop < 0) voltageDrop = 0

  const voltageDropPercent = voltage > 0 ? (voltageDrop / voltage) * 100 : 0

  // --- 8. Breaker selection ---
  const recommendedBreaker = findBreakerSize(designCurrent)
  const breakerMargin = designCurrent > 0
    ? ((recommendedBreaker - designCurrent) / designCurrent) * 100
    : 0

  // --- 9. Transformer sizing (MV only) ---
  // SPLN No.50/1997: pembebanan maks trafo distribusi = 80%
  // recommended_kVA = load_kVA / TRANSFORMER_LOADING
  // Contoh: load 400 kVA → 400/0.80 = 500 kVA → pilih standard 500 kVA
  const apparentPowerKVA = powerKw > 0 && cosPhi > 0 ? powerKw / cosPhi : 0
  const transformerRequiredKVA = apparentPowerKVA / TRANSFORMER_LOADING
  const recommendedTransformerKVA = findTransformerSize(transformerRequiredKVA)

  // --- 10. Status & messages ---
  let overallStatus: StatusLabel = 'ok'

  if (!found || cableTotalAmpacity < designCurrentSF) {
    overallStatus = 'overload'
    messages.push(`⚠️ Cable ampacity (${cableTotalAmpacity.toFixed(1)} A) < required (${designCurrentSF.toFixed(1)} A) — max ${MAX_PARALLEL}× parallel insufficient, need larger cable type`)
  }

  if (found && cableTotalAmpacity >= designCurrentSF && cableTotalAmpacity < designCurrentSF * 1.15) {
    overallStatus = 'warning'
    messages.push(`⚡ Cable ampacity (${cableTotalAmpacity.toFixed(1)} A) is marginal — only ${((cableTotalAmpacity / designCurrentSF - 1) * 100).toFixed(0)}% headroom`)
  }

  if (voltageDropPercent > 5) {
    overallStatus = overallStatus === 'overload' ? 'overload' : 'warning'
    messages.push(`📉 Voltage drop (${voltageDropPercent.toFixed(2)}%) exceeds 5% — increase cable size or reduce length`)
  } else if (voltageDropPercent > 3) {
    messages.push(`📉 Voltage drop at ${voltageDropPercent.toFixed(2)}% — acceptable but consider optimization for long runs`)
  }

  if (recommendedBreaker > cableTotalAmpacity) {
    overallStatus = 'warning'
    messages.push(`🔌 Breaker (${recommendedBreaker} A) exceeds cable ampacity (${cableTotalAmpacity.toFixed(1)} A) — cable not protected`)
  } else {
    const breakerToCable = (recommendedBreaker / cableTotalAmpacity) * 100
    if (breakerToCable > 90) {
      messages.push(`🔌 Breaker (${recommendedBreaker} A) at ${breakerToCable.toFixed(0)}% of cable capacity — operating near limit`)
    } else {
      messages.push(`✅ Breaker (${recommendedBreaker} A) well-matched to cable (${cableTotalAmpacity.toFixed(1)} A)`)
    }
  }

  // Cable parallel recommendation message
  const cableLabel = `${selectedCableSize} mm²`
  if (recommendedParallel > 1) {
    messages.push(`🔀 Recommended: ${recommendedParallel}× ${cableLabel} per phase (total KHA ${cableTotalAmpacity.toFixed(1)} A) — ensure equal current sharing`)
  } else if (found) {
    messages.push(`✅ Recommended cable: 1× ${cableLabel} per phase (KHA ${cableTotalAmpacity.toFixed(1)} A)`)
  }

  if (installFactor < 0.85) {
    messages.push(`🌡️ Installation derating (${installFactor.toFixed(2)}) significantly reduces ampacity — consider ventilation or tray instead of conduit`)
  }

  if (designCurrent > 0) {
    messages.push(`📋 Design current: ${designCurrent.toFixed(1)} A → with SF ${SAFETY_FACTOR}: ${designCurrentSF.toFixed(1)} A`)
  }

  // Transformer message (MV only)
  if (isMv) {
    messages.push(`🏭 Recommended transformer: ${recommendedTransformerKVA} kVA (load ${apparentPowerKVA.toFixed(1)} kVA ÷ ${(TRANSFORMER_LOADING*100).toFixed(0)}% loading = ${transformerRequiredKVA.toFixed(1)} kVA) — SPLN No.50/1997`)
  }

  // --- 11. Cable thermal capacity (informational) ---
  const kFactor = conductor === 'cu' ? (isMv ? 143 : 115) : (isMv ? 94 : 76)
  const cableThermalCapacity = selectedCableSize > 0
    ? (kFactor * selectedCableSize / 1000) ** 2
    : 0

  return {
    voltage,
    voltageLabel,
    powerKw,
    cosPhi,
    phases,
    designCurrent: Math.round(designCurrent * 100) / 100,
    designCurrentSF: Math.round(designCurrentSF * 100) / 100,
    cableType,
    cableBrandLabel: cableBrand.charAt(0).toUpperCase() + cableBrand.slice(1),
    conductorLabel: conductor === 'cu' ? 'Tembaga (Cu)' : 'Aluminium (Al)',
    selectedCableSize,
    recommendedParallel,
    cableCurrentRatingPerCore: cableRatingPerCore,
    cableDeratedAmpacity: Math.round(cableDeratedAmpacity * 100) / 100,
    cableTotalAmpacity: Math.round(cableTotalAmpacity * 100) / 100,
    ampacityUtilization: Math.round(ampacityUtilization * 100) / 100,
    voltageDrop: Math.round(voltageDrop * 100) / 100,
    voltageDropPercent: Math.round(voltageDropPercent * 100) / 100,
    recommendedBreaker,
    breakerMargin: Math.round(breakerMargin * 100) / 100,
    apparentPowerKVA: Math.round(apparentPowerKVA * 100) / 100,
    transformerRequiredKVA: Math.round(transformerRequiredKVA * 100) / 100,
    recommendedTransformerKVA,
    overallStatus,
    messages,
    cableThermalCapacity: Math.round(cableThermalCapacity * 100) / 100,
  }
}
