import {
  CalculationResult, SiteConditions, ModuleSpec, InverterSpec,
  CableParams, PhysicalLayout, StringConfig, SafetyChecks, IVCurveData, IVPoint,
  MpptResult
} from './types'

export function calculateCellTemp(site: SiteConditions, noct: number): number {
  if (site.tempMethod === 'stc') return 25
  if (site.tempMethod === 'manual') return site.manualCellTemp
  return site.tempMax + 1000 * (noct - 20) / 800
}

/** Compute per-MPPT results from module & string config. */
export function calculateMpptResults(
  mod: ModuleSpec, inv: InverterSpec, str: StringConfig,
  cellTempMax: number, site: SiteConditions
): MpptResult[] {
  const dT_hot = cellTempMax - 25
  const dT_cold = site.tempMethod === 'stc' ? 0 : site.tempMin - 25
  const tcVmp = mod.tcPmp - mod.tcIsc
  const irradianceRatio = site.irradiance / 1000
  const vocColdMod = mod.voc * (1 + (mod.tcVoc / 100) * dT_cold)
  const vmpColdMod = mod.vmp * (1 + (tcVmp / 100) * dT_cold)

  return str.mpptNs.map((ns, idx) => {
    const np = str.mpptStrings[idx] || 0
    const vmpMod = mod.vmp * (1 + (tcVmp / 100) * dT_hot)
    const vocMod = mod.voc * (1 + (mod.tcVoc / 100) * dT_hot)
    const vmpStr = vmpMod * ns
    const vocStr = vocMod * ns
    const vocColdString = vocColdMod * ns
    const vmpColdString = vmpColdMod * ns

    // Current depends on # of parallel strings, NOT on Ns
    const imp = mod.imp * irradianceRatio * np * (1 + (mod.tcIsc / 100) * dT_hot)
    const isc = mod.isc * irradianceRatio * np * (1 + (mod.tcIsc / 100) * dT_hot)
    // Single-string current (1 string) for per-input check
    const impSingle = mod.imp * irradianceRatio * (1 + (mod.tcIsc / 100) * dT_hot)
    const iscSingle = mod.isc * irradianceRatio * (1 + (mod.tcIsc / 100) * dT_hot)
    const powerW = vmpStr * imp
    const powerKw = powerW / 1000

    const issues: string[] = []
    if (imp > inv.maxI) issues.push(`Current ${imp.toFixed(2)}A exceeds MPPT max ${inv.maxI}A`)
    if (isc > inv.maxIsc) issues.push(`Short-circuit ${isc.toFixed(2)}A exceeds MPPT limit ${inv.maxIsc}A`)
    if (np > 1 && impSingle > inv.maxInputA) issues.push(`Single-string Imp ${impSingle.toFixed(2)}A exceeds input terminal limit ${inv.maxInputA}A`)
    if (np > 1 && iscSingle > inv.maxInputA) issues.push(`Single-string Isc ${iscSingle.toFixed(2)}A exceeds input terminal limit ${inv.maxInputA}A`)
    if (vocColdString > inv.maxVdc) issues.push(`Cold Voc ${vocColdString.toFixed(1)}V (@${site.tempMethod === 'stc' ? 25 : site.tempMin}°C) exceeds inverter max ${inv.maxVdc}V`)
    if (vocStr > inv.maxVdc) issues.push(`Voc ${vocStr.toFixed(1)}V exceeds inverter max ${inv.maxVdc}V`)
    if (vmpStr < inv.minVmppt) issues.push(`Vmp ${vmpStr.toFixed(1)}V below MPPT min ${inv.minVmppt}V`)

    let status: 'ok' | 'overcurrent' | 'overvoltage' | 'overpower' = 'ok'
    if (imp > inv.maxI || isc > inv.maxIsc) status = 'overcurrent'
    if (vocStr > inv.maxVdc || vocColdString > inv.maxVdc) status = 'overvoltage'

    return {
      idx,
      ns,
      strings: np,
      vmpString: vmpStr,
      vocString: vocStr,
      vocColdString,
      vmpColdString,
      imp,
      isc,
      powerKw,
      powerW,
      status,
      issues
    }
  })
}

/**
 * Calculate all electrical parameters for the PV string configuration.
 */
export function calculateAll(
  site: SiteConditions,
  mod: ModuleSpec,
  inv: InverterSpec,
  cable: CableParams,
  layout: PhysicalLayout,
  str: StringConfig
): CalculationResult {
  const cellTempMax = calculateCellTemp(site, mod.noct)
  const dT_cold = site.tempMethod === 'stc' ? 0 : site.tempMin - 25
  const dT_hot = cellTempMax - 25
  const tcVmp = mod.tcPmp - mod.tcIsc

  // --- Per-MPPT results ---
  const mpptResults = calculateMpptResults(mod, inv, str, cellTempMax, site)

  const activeMppts = str.mpptNs.length
  const totalStrings = str.mpptStrings.reduce((a, b) => a + b, 0)
  const maxNp = Math.max(...str.mpptStrings, 1)
  const maxNs = str.mpptNs.length > 0 ? Math.max(...str.mpptNs) : 1
  const minNs = str.mpptNs.length > 0 ? Math.min(...str.mpptNs) : 18

  // --- Aggregated representative values ---
  // Worst-case (max) Voc for safety
  const vocColdMod = mod.voc * (1 + (mod.tcVoc / 100) * dT_cold)
  const vocColdString = vocColdMod * maxNs

  // Hot Vmp: use the MPPT with lowest Vmp at high temp (worst for min MPPT tracking)
  const vmpHotMod = mod.vmp * (1 + (tcVmp / 100) * dT_hot)
  const vmpHotString = vmpHotMod * minNs

  // Cold Vmp: use the MPPT with highest Vmp at low temp (worst for max MPPT tracking)
  const vmpColdMod = mod.vmp * (1 + (tcVmp / 100) * dT_cold)
  const vmpColdString = vmpColdMod * maxNs

  // Operating values from the MPPT with most power
  const mainMppt = mpptResults.reduce((a, b) => a.powerKw > b.powerKw ? a : b)
  const operatingVmpString = mainMppt.vmpString
  const operatingVocString = mainMppt.vocString

  // Worst-case current across all MPPTs (for cable drop & safety)
  const worstCurrent = mpptResults.reduce((a, b) => b.imp > a.imp ? b : a, mpptResults[0])
  const stringIscSTC = mod.isc * maxNp
  const stringImpSTC = mod.imp * maxNp
  const operatingIscString = worstCurrent.isc
  const operatingImpString = worstCurrent.imp

  // --- Power ---
  const systemPowerSTC = str.mpptNs.reduce((sum, ns, i) =>
    sum + mod.pmp * ns * str.mpptStrings[i], 0)
  const systemOperatingPower = mpptResults.reduce((sum, m) => sum + m.powerKw, 0)

  // DC/AC Ratio
  const dcAcRatio = systemPowerSTC / (inv.acPwr * 1000)

  // Temp loss coefficient
  const tempLossCoeff = mod.tcPmp * dT_hot

  // --- Cable (use worst-case current) ---
  const rho = cable.material === 'copper' ? 0.0178 : 0.0285
  const cableRes = (2 * cable.length * rho) / cable.size
  const cableVdrop = operatingImpString * cableRes
  const cableVdropPct = operatingVmpString > 0 ? (cableVdrop / operatingVmpString) * 100 : 0
  const singleCablePloss = operatingImpString * operatingImpString * cableRes
  const systemCablePloss = singleCablePloss * totalStrings

  // --- Physical Layout (use max Ns for overall dimensions) ---
  const layoutRows = Math.max(1, Math.min(layout.rows, maxNs))
  const hMod = layout.orientation === 'portrait' ? layout.modHeight : layout.modWidth
  const wMod = layout.orientation === 'portrait' ? layout.modWidth : layout.modHeight
  const cols = Math.max(1, layout.columns)

  const wString = (cols * wMod + (cols - 1) * layout.modGap) / 1000
  const hString = (layoutRows * hMod + (layoutRows - 1) * layout.rowGap) / 1000
  const wArray = totalStrings > 0 ? totalStrings * wString + (totalStrings - 1) * (layout.stringGap / 1000) : 0
  const hArray = hString

  const modArea = (layout.modHeight * layout.modWidth) / 1000000
  const totalModules = str.mpptNs.reduce((sum, ns, i) => sum + ns * str.mpptStrings[i], 0)
  const totalArea = totalModules * modArea
  const tiltRad = (layout.tilt * Math.PI) / 180
  const groundArea = totalArea * Math.cos(tiltRad)
  const windArea = totalArea * Math.sin(tiltRad)
  const totalWeight = totalModules * layout.modWeight

  // --- Safety bounds (per-module, for the smallest Ns used) ---
  const maxNs_Voc = Math.floor(inv.maxVdc / vocColdMod)
  const minNs_MPPT = Math.ceil(inv.minVmppt / (mod.vmp * (1 + (tcVmp / 100) * dT_hot)))
  const maxNs_MPPT = Math.floor(inv.maxVmppt / (mod.vmp * (1 + (tcVmp / 100) * dT_cold)))
  const maxNsSafety = Math.min(maxNs_Voc, maxNs_MPPT)

  const maxNp_I = Math.floor(inv.maxI / mod.imp)
  const maxNp_Isc = Math.floor(inv.maxIsc / mod.isc)
  const maxNp_Inputs = inv.inputsPerMppt  // physical input limit
  const maxNpSafety = Math.max(1, Math.min(maxNp_I, maxNp_Isc, maxNp_Inputs))

  return {
    vocColdString, vmpHotString, vmpColdString,
    operatingVmpString, operatingVocString,
    stringIscSTC, stringImpSTC, operatingIscString, operatingImpString,
    mpptResults,
    systemPowerSTC, systemOperatingPower,
    dcAcRatio, tempLossCoeff,
    cableRes, cableVdrop, cableVdropPct, systemCablePloss,
    cellTempMax,
    totalModules, totalArea, groundArea, windArea, totalWeight,
    wString, hString, wArray, hArray,
    maxNs: maxNsSafety, minNs: minNs_MPPT, maxNp: maxNpSafety,
    totalStrings, activeMppts
  }
}

/**
 * Run all safety checks and return results — one check per MPPT for voltage limits.
 */
export function runSafetyChecks(
  calc: CalculationResult,
  inv: InverterSpec,
  _str: StringConfig,
  _site: SiteConditions,
  cableVdropPct: number
): SafetyChecks {
  const emptyMppt: MpptResult = {
    idx: 0,
    ns: 0,
    strings: 0,
    vmpString: 0,
    vocString: 0,
    vocColdString: 0,
    vmpColdString: 0,
    imp: 0,
    isc: 0,
    powerKw: 0,
    powerW: 0,
    status: 'ok',
    issues: [],
  }
  const worstMppt = calc.mpptResults.reduce((worst, m) =>
    m.imp > worst.imp ? m : worst, calc.mpptResults[0] ?? emptyMppt)

  // Check each MPPT for voltage compliance (cold Voc/Vmp for max limits, hot Vmp for min limit)
  const vocFails = calc.mpptResults.filter(m => m.vocColdString > inv.maxVdc)
  const vmpLow = calc.mpptResults.filter(m => m.vmpString < inv.minVmppt)
  const vmpHigh = calc.mpptResults.filter(m => m.vmpColdString > inv.maxVmppt)

  const maxVocCold = calc.mpptResults.reduce((max, m) => Math.max(max, m.vocColdString), 0)
  const minVmpHot = calc.mpptResults.length > 0 ? Math.min(...calc.mpptResults.map(m => m.vmpString)) : 0
  const maxVmpCold = calc.mpptResults.reduce((max, m) => Math.max(max, m.vmpColdString), 0)

  // Build summary strings
  const vocDetail = calc.mpptResults.map(m =>
    `MPPT#${m.idx + 1}: ${m.ns}s = ${m.vocColdString.toFixed(1)}V ${m.vocColdString > inv.maxVdc ? '⚠ OVER' : '✓'}`
  ).join(' | ')
  const vmpMinDetail = calc.mpptResults.map(m =>
    `MPPT#${m.idx + 1}: ${m.ns}s = ${m.vmpString.toFixed(1)}V ${m.vmpString < inv.minVmppt ? '⚠ LOW' : '✓'}`
  ).join(' | ')
  const vmpMaxDetail = calc.mpptResults.map(m =>
    `MPPT#${m.idx + 1}: ${m.ns}s = ${m.vmpColdString.toFixed(1)}V ${m.vmpColdString > inv.maxVmppt ? '⚠ OVER' : '✓'}`
  ).join(' | ')

  const checks: SafetyChecks = {
    vocMax: {
      status: vocFails.length > 0 ? 'fail' : 'pass',
      title: 'Open Circuit Voltage Safety Check',
      formula: `Max Cold Voc across MPPTs = ${maxVocCold.toFixed(1)}V ≤ Inverter Max (${inv.maxVdc}V) — ${vocDetail}`,
      detail: vocFails.length > 0
        ? `CRITICAL: ${vocFails.length} MPPT(s) exceed inverter max voltage at cold temp! This WILL destroy equipment.`
        : 'All MPPTs within Voc limits.',
      margin: vocFails.length > 0
        ? `EXCEEDS LIMIT ON ${vocFails.length} MPPT(s)`
        : `${(inv.maxVdc - maxVocCold).toFixed(1)} V margin (worst MPPT)`,
      isCritical: true
    },
    vmpMin: {
      status: vmpLow.length > 0 ? 'fail' : 'pass',
      title: 'Minimum MPPT Voltage Check',
      formula: `Min Vmp across MPPTs = ${minVmpHot.toFixed(1)}V ≥ Inverter Min (${inv.minVmppt}V) — ${vmpMinDetail}`,
      detail: vmpLow.length > 0
        ? `${vmpLow.length} MPPT(s) below minimum MPPT tracking voltage.`
        : 'All MPPTs within minimum tracking voltage.',
      margin: vmpLow.length > 0
        ? `DEFICIT on ${vmpLow.length} MPPT(s)`
        : `${(minVmpHot - inv.minVmppt).toFixed(1)} V above min`,
      isCritical: false
    },
    vmpMax: {
      status: vmpHigh.length > 0 ? (vocFails.length > 0 ? 'fail' : 'warning') : 'pass',
      title: 'Maximum MPPT Voltage Check',
      formula: `Max Cold Vmp across MPPTs = ${maxVmpCold.toFixed(1)}V ≤ Inverter Max MPPT (${inv.maxVmppt}V) — ${vmpMaxDetail}`,
      detail: vmpHigh.length > 0
        ? (vocFails.length > 0
            ? `${vmpHigh.length} MPPT(s) above maximum MPPT tracking voltage.`
            : `${vmpHigh.length} MPPT(s) cold Vmp exceeds maximum MPPT tracking voltage (cold-weather clipping, Voc still within limit).`)
        : 'All MPPTs within maximum tracking voltage.',
      margin: vmpHigh.length > 0
        ? `OVER on ${vmpHigh.length} MPPT(s)`
        : `${(inv.maxVmppt - maxVmpCold).toFixed(1)} V below max`,
      isCritical: false
    },
    impMax: {
      status: worstMppt.imp > inv.maxI ? 'warning' : 'pass',
      title: 'MPPT Operating Current Check',
      formula: `Worst-case Imp × Np = ${worstMppt.imp.toFixed(2)}A ≤ Inverter Max MPPT Input Current (${inv.maxI}A)`,
      detail: worstMppt.imp > inv.maxI
        ? 'WARNING: String operating current exceeds inverter max input limit.'
        : 'String currents do not exceed maximum operational capacity.',
      margin: worstMppt.imp > inv.maxI
        ? `Over limit by ${(worstMppt.imp - inv.maxI).toFixed(2)} A`
        : `${(inv.maxI - worstMppt.imp).toFixed(2)} A remaining`,
      isCritical: false
    },
    iscMax: {
      status: worstMppt.isc > inv.maxIsc ? 'fail' : 'pass',
      title: 'Inverter Short-Circuit Protection Check',
      formula: `Worst-case Isc × Np = ${worstMppt.isc.toFixed(2)}A ≤ Inverter Max Short-Circuit Current (${inv.maxIsc}A)`,
      detail: worstMppt.isc > inv.maxIsc
        ? 'CRITICAL: Short-circuit current exceeds inverter physical rating.'
        : 'Short-circuit current within inverter protection ratings.',
      margin: worstMppt.isc > inv.maxIsc
        ? `OVER SAFE CURRENT BY ${(worstMppt.isc - inv.maxIsc).toFixed(2)} A`
        : `${(inv.maxIsc - worstMppt.isc).toFixed(2)} A safety buffer`,
      isCritical: true
    },
    dcacRatio: {
      status: calc.dcAcRatio > 1.5 ? 'fail' : calc.dcAcRatio > 1.35 ? 'warning' : calc.dcAcRatio < 1.0 ? 'warning' : 'pass',
      title: 'DC / AC Power Overloading Ratio',
      formula: `Total System PV Power / Inverter AC Power = ${calc.dcAcRatio.toFixed(2)} (Target: 1.0 - 1.35)`,
      detail: calc.dcAcRatio > 1.5 ? 'Critical overloading risk. Inverter may shut down or be damaged.'
        : calc.dcAcRatio > 1.35 ? 'High ratio may cause thermal clipping on peak irradiance days.'
        : calc.dcAcRatio < 1.0 ? 'Inverter underloaded. Consider increasing array size for better yield.'
        : 'Maintains a balanced ratio.',
      margin: `Ratio: ${calc.dcAcRatio.toFixed(2)}`,
      isCritical: false
    },
    stringFusing: {
      status: 'pass',
      title: 'String Overcurrent Fusing Protection',
      formula: `Max strings per MPPT = ${worstMppt.strings} (Fuse required for ≥ 3)`,
      detail: worstMppt.strings >= 3 ? 'String fuses recommended.' : 'No string fuses required.',
      margin: worstMppt.strings >= 3 ? 'String fuses required' : 'No string fuses required',
      isCritical: false
    },
    cableDrop: {
      status: 'pass',
      title: 'DC Cable Voltage Drop Safety Check',
      formula: `Cable Vdrop % = ${cableVdropPct.toFixed(2)}% (Target: ≤ 2.0% for C&I)`,
      detail: 'Keeping voltage drop under 2% minimizes continuous resistive heating losses.',
      margin: `${cableVdropPct.toFixed(2)}% drop`,
      isCritical: false
    }
  }

  // Soft failures / warnings
  if (calc.dcAcRatio > 1.4) {
    checks.dcacRatio.status = 'warning'
    checks.dcacRatio.detail = 'Heavily overloaded DC array — solar clipping expected.'
    if (calc.dcAcRatio > 1.5) {
      checks.dcacRatio.status = 'fail'
      checks.dcacRatio.detail = 'Excessive over-sizing (>150%).'
    }
  } else if (calc.dcAcRatio < 0.8) {
    checks.dcacRatio.status = 'warning'
    checks.dcacRatio.detail = 'Underloaded inverter.'
  }

  if (worstMppt.strings >= 3) {
    checks.stringFusing.status = 'warning'
    checks.stringFusing.detail = 'FUSE REQUIREMENT: Some MPPTs have 3+ strings — inline DC fuses required.'
  }

  if (cableVdropPct > 3.0) {
    checks.cableDrop.status = 'warning'
    if (cableVdropPct > 4.0) checks.cableDrop.status = 'fail'
  } else if (cableVdropPct > 2.0) {
    checks.cableDrop.status = 'warning'
  }

  return checks
}

/**
 * Generate I-V curve data — uses the MPPT with the largest Ns.
 */
export function getIVCurveData(
  mod: ModuleSpec, NsArr: number[], maxNp: number,
  G: number, Tcell: number
): IVCurveData {
  const Ns = Math.max(...NsArr, 1)
  const G_ratio = G / 1000
  const dT = Tcell - 25

  const beta_Vmp = mod.tcPmp - mod.tcIsc
  const Voc_mod = mod.voc * (1 + (mod.tcVoc / 100) * dT)
  const Vmp_mod = mod.vmp * (1 + (beta_Vmp / 100) * dT)
  const Isc_mod = mod.isc * G_ratio * (1 + (mod.tcIsc / 100) * dT)
  const Imp_mod = mod.imp * G_ratio * (1 + (mod.tcIsc / 100) * dT)

  const Voc_str = Voc_mod * Ns
  const Vmp_str = Vmp_mod * Ns
  const Isc_str = Isc_mod * maxNp
  const Imp_str = Imp_mod * maxNp
  const Pmp_str = Vmp_str * Imp_str

  const points: IVPoint[] = []
  const steps = 60
  const ratio_V = Vmp_str / Voc_str
  const ratio_I = Imp_str / Isc_str

  if (ratio_I >= 0.99 || ratio_V >= 0.99 || ratio_I <= 0 || ratio_V <= 0 || isNaN(ratio_I) || isNaN(ratio_V)) {
    for (let i = 0; i <= steps; i++) {
      const V = (Voc_str * i) / steps
      const I = Math.max(0, Isc_str * (1 - Math.pow(V / Voc_str, 5)))
      points.push({ V, I, P: V * I })
    }
    return { points, Voc_str, Isc_str, Vmp_str, Imp_str, Pmp_str }
  }

  const C2 = (ratio_V - 1) / Math.log(1 - ratio_I)
  const C1 = (1 - ratio_I) * Math.exp(-ratio_V / C2)

  for (let i = 0; i <= steps; i++) {
    const V = (Voc_str * i) / steps
    let I = 0
    if (V < Voc_str) {
      const exp_arg = V / (C2 * Voc_str)
      if (exp_arg < 60) {
        I = Isc_str * (1 - C1 * (Math.exp(exp_arg) - 1))
      }
    }
    I = Math.max(0, Math.min(I, Isc_str))
    points.push({ V, I, P: V * I })
  }

  return { points, Voc_str, Isc_str, Vmp_str, Imp_str, Pmp_str }
}

/**
 * Overall system status from safety checks.
 */
export function getOverallStatus(checks: SafetyChecks): { level: 'safe' | 'warning' | 'danger'; title: string; description: string } {
  let hasCriticalFail = false
  let hasRegularFail = false
  let hasWarning = false

  Object.values(checks).forEach(c => {
    if (c.status === 'fail') {
      if (c.isCritical) hasCriticalFail = true
      else hasRegularFail = true
    } else if (c.status === 'warning') {
      hasWarning = true
    }
  })

  if (hasCriticalFail) {
    return { level: 'danger', title: 'CRITICAL DANGER: Violates safety codes!', description: 'High electrical danger. Risk of component destruction or electrical fire.' }
  } else if (hasRegularFail) {
    return { level: 'danger', title: 'ERROR: Non-compliant configuration', description: 'Inefficient layout. Voltage falls outside Inverter functional tracking limits.' }
  } else if (hasWarning) {
    return { level: 'warning', title: 'WARNING: Sub-optimal configuration', description: 'Electrical specs are physically safe but could suffer from thermal clipping or high losses.' }
  }
  return { level: 'safe', title: 'Config Compliant: Safe and Optimized', description: 'All parameters are aligned within safe operational and regulatory boundaries.' }
}
