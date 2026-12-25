// HelioString — String Sizing Quick Calculator Engine
// Quick check: module + inverter + temperature → valid Ns range

import { ModuleSpec, InverterSpec } from './types'

/* ================ Types ================ */

export type TempMethod = 'noct' | 'manual' | 'stc'

export interface StringSizingInput {
  module: ModuleSpec
  inverter: InverterSpec
  tempMethod: TempMethod
  tempAmbientMin: number   // °C, used when tempMethod='noct'
  tempAmbientMax: number   // °C, used when tempMethod='noct'
  manualTcHot: number      // °C, used when tempMethod='manual'
  manualTcCold: number     // °C, used when tempMethod='manual'
}

export interface NsOption {
  ns: number
  vocCold: number
  vmpHot: number
  vmpCold: number
  powerW: number
  okVoc: boolean    // Voc_cold ≤ inverter.maxVdc
  okVmp: boolean    // Vmp_hot ≥ inverter.minVmppt
  okVmpMax: boolean // Vmp_cold ≤ inverter.maxVmppt
  ok: boolean
  issue?: string
}

export interface StringSizingResult {
  // Cell temperatures
  cellTempHot: number
  cellTempCold: number

  // Module-level compensated values
  vocModCold: number
  vmpModHot: number
  vmpModCold: number

  // Bounds
  maxNs: number
  minNs: number

  // Detailed Ns options (range of reasonable values)
  nsOptions: NsOption[]

  // Best Ns recommendation
  bestNs: number

  // Summary strings
  summary: string
  status: 'ok' | 'warning' | 'fail'
}

/* ================ Calculation ================ */

export function calcCellTempHot(ambientMax: number, noct: number): number {
  // Standard NOCT formula: Tcell = Tamb + (NOCT - 20) / 800 × G
  // G = 1000 W/m² for worst-case
  return ambientMax + (noct - 20) * 1000 / 800
}

export function calcCellTempCold(ambientMin: number): number {
  // At night/early morning, cell temp ≈ ambient temp
  return ambientMin
}

export function calcVocAtTemp(vocSTC: number, tcVoc: number, dt: number): number {
  return vocSTC * (1 + (tcVoc / 100) * dt)
}

export function calcVmpAtTemp(vmpSTC: number, tcPmp: number, tcIsc: number, dt: number): number {
  // tcVmp ≈ tcPmp - tcIsc (module-level approximation)
  const tcVmp = tcPmp - tcIsc
  return vmpSTC * (1 + (tcVmp / 100) * dt)
}

export function calculateStringSizing(input: StringSizingInput): StringSizingResult {
  const { module: mod, inverter: inv, tempMethod } = input

  // --- Cell temperatures ---
  let cellTempHot: number
  let cellTempCold: number

  if (tempMethod === 'manual') {
    cellTempHot = input.manualTcHot
    cellTempCold = input.manualTcCold
  } else if (tempMethod === 'stc') {
    cellTempHot = 25
    cellTempCold = 25
  } else {
    // NOCT method
    cellTempHot = calcCellTempHot(input.tempAmbientMax, mod.noct)
    cellTempCold = calcCellTempCold(input.tempAmbientMin)
  }

  // --- Module-level compensated values ---
  const dT_hot = cellTempHot - 25
  const dT_cold = cellTempCold - 25

  const vocModCold = calcVocAtTemp(mod.voc, mod.tcVoc, dT_cold)
  const vmpModHot = calcVmpAtTemp(mod.vmp, mod.tcPmp, mod.tcIsc, dT_hot)
  const vmpModCold = calcVmpAtTemp(mod.vmp, mod.tcPmp, mod.tcIsc, dT_cold)

  // --- Ns bounds ---
  // Max Ns: Voc_cold must not exceed inverter maxVdc
  const maxNsRaw = Math.floor(inv.maxVdc / vocModCold)
  const maxNs = Math.max(1, maxNsRaw)

  // Min Ns: Vmp_hot must be ≥ inverter minVmppt
  const minNsRaw = Math.ceil(inv.minVmppt / vmpModHot)
  const minNs = Math.max(1, minNsRaw)

  // --- Generate Ns options ---
  const rangeStart = Math.max(1, minNs - 4)
  const rangeEnd = Math.min(60, maxNs + 4)
  const nsOptions: NsOption[] = []

  for (let ns = rangeStart; ns <= rangeEnd; ns++) {
    const vocCold = calcVocAtTemp(mod.voc, mod.tcVoc, dT_cold) * ns
    const vmpHot = calcVmpAtTemp(mod.vmp, mod.tcPmp, mod.tcIsc, dT_hot) * ns
    const vmpCold = calcVmpAtTemp(mod.vmp, mod.tcPmp, mod.tcIsc, dT_cold) * ns
    const powerW = vmpHot * mod.imp * 1  // single string, STC-like imp

    const okVoc = vocCold <= inv.maxVdc
    const okVmp = vmpHot >= inv.minVmppt
    const okVmpMax = vmpCold <= inv.maxVmppt

    let issue: string | undefined
    if (!okVoc) issue = `Voc ${vocCold.toFixed(0)}V > inverter max ${inv.maxVdc}V`
    else if (!okVmp) issue = `Vmp ${vmpHot.toFixed(0)}V < MPPT min ${inv.minVmppt}V`
    else if (!okVmpMax) issue = `Vmp cold ${vmpCold.toFixed(0)}V > MPPT max ${inv.maxVmppt}V (clipping dingin)`

    nsOptions.push({ ns, vocCold, vmpHot, vmpCold, powerW, okVoc, okVmp, okVmpMax, ok: okVoc && okVmp, issue })
  }

  // --- Best Ns ---
  // Pick the Ns closest to the middle of the valid range, bias slightly towards higher Ns for better efficiency
  const valid = nsOptions.filter(n => n.ok)
  const bestNs = valid.length > 0
    ? valid[Math.floor(valid.length * 0.55)].ns
    : Math.max(1, Math.round((minNs + maxNs) / 2))

  // --- Status & summary ---
  let status: 'ok' | 'warning' | 'fail'
  let summary: string

  if (maxNs < 1) {
    status = 'fail'
    summary = `❌ Tidak ada Ns yang valid — Voc modul terlalu tinggi untuk inverter ${inv.name}.`
  } else if (minNs > maxNs) {
    status = 'fail'
    summary = `❌ Tidak ada Ns yang valid — range Ns [${minNs}–${maxNs}] kosong. Coba modul dengan Vmp lebih tinggi atau inverter dengan MPPT window lebih lebar.`
  } else if (minNs === maxNs) {
    status = 'warning'
    summary = `⚠ Range sangat sempit: hanya Ns = ${minNs} yang valid.`
  } else if (maxNs - minNs <= 2) {
    status = 'warning'
    summary = `⚠ Range sempit: Ns ${minNs}–${maxNs}. Disarankan Ns = ${bestNs}.`
  } else {
    status = 'ok'
    summary = `✅ Range optimal: Ns ${minNs}–${maxNs}. Disarankan Ns = ${bestNs}.`
  }

  return {
    cellTempHot,
    cellTempCold,
    vocModCold,
    vmpModHot,
    vmpModCold,
    maxNs,
    minNs,
    nsOptions,
    bestNs,
    summary,
    status,
  }
}
