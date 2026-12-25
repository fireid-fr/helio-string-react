import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateAll, runSafetyChecks } from '../src/engine/calculations'
import { calculateStringSizing } from '../src/engine/stringSizingCalc'
import { calculatePFC, tanFromPF } from '../src/engine/pfcCalc'
import { getRecommendedTrays } from '../src/engine/cableTrayData'
import { modulePresets } from '../src/presets/modules'
import { inverterPresets } from '../src/presets/inverters'

test('runSafetyChecks fails vocMax when cold Voc (-10C) exceeds maxVdc even if hot Voc (71C) is below maxVdc', () => {
  const mod = modulePresets['jinko-575'] // Voc ~51.1V, tcVoc ~-0.25%/C
  const inv = inverterPresets['huawei-115k'] // maxVdc 1100V, maxVmppt 1000V
  const site = { tempMethod: 'noct' as const, tempMin: -10, tempMax: 40, manualCellTemp: 70, irradiance: 1000, psh: 4.5, albedo: 0.2 }
  const cable = { material: 'copper' as const, size: 6, length: 30 }
  const layout = { orientation: 'portrait' as const, rows: 2, columns: 10, tilt: 10, modGap: 20, rowGap: 20, stringGap: 500, modHeight: 2278, modWidth: 1134, modWeight: 28 }
  // 20 modules in series: hot Voc @ ~71C < 1100V, cold Voc @ -10C = 20 * 51.1 * (1 + (-0.0025)*(-35)) = 1111.4V > 1100V!
  const str = { mpptNs: [18, 20], mpptStrings: [2, 2] }

  const calc = calculateAll(site, mod, inv, cable, layout, str)
  assert.ok(calc.mpptResults[1].vocColdString > 1100)
  assert.ok(calc.mpptResults[1].vocString < 1100) // hot Voc was < 1100V

  const checks = runSafetyChecks(calc, inv, str, site, calc.cableVdropPct)
  assert.equal(checks.vocMax.status, 'fail')
  assert.equal(calc.mpptResults[1].status, 'overvoltage')
})

test('calculateStringSizing populates okVmpMax using vmpCold against inverter.maxVmppt', () => {
  const mod = modulePresets['jinko-575']
  const inv = inverterPresets['huawei-115k'] // maxVmppt 1000V, maxVdc 1100V
  const res = calculateStringSizing({
    module: mod,
    inverter: inv,
    tempMethod: 'noct',
    tempAmbientMin: -10,
    tempAmbientMax: 40,
    manualTcHot: 70,
    manualTcCold: -10,
  })
  const opt23 = res.nsOptions.find(o => o.ns === 23)
  if (opt23) {
    assert.equal(opt23.okVmpMax, opt23.vmpCold <= inv.maxVmppt)
  }
  for (const opt of res.nsOptions) {
    assert.equal(typeof opt.okVmpMax, 'boolean')
  }
})

test('calculatePFC guards zero/NaN/below-0.4 inputs without NaN, handles PF=1.00 unity exactly, and computes 1-phase current reduction', () => {
  const empty = calculatePFC({ powerKw: 0, currentPF: 0, targetPF: 0, voltage: 0, phases: 3 })
  assert.equal(empty.isReady, false)
  assert.equal(Number.isNaN(empty.actualCorrectedPF), false)
  assert.equal(empty.actualCorrectedPF, 0)
  assert.equal(empty.requiredKvar, 0)
  assert.equal(empty.selectedBankKvar, 0)

  const nanInput = calculatePFC({ powerKw: Number.NaN, currentPF: 0.75, targetPF: 0.95, voltage: Number.NaN, phases: 3 })
  assert.equal(nanInput.isReady, false)
  assert.equal(nanInput.actualCorrectedPF, 0)
  assert.equal(nanInput.requiredKvar, 0)
  assert.equal(nanInput.selectedBankKvar, 0)
  assert.equal(nanInput.currentReductionPct, undefined)

  const nanVoltage = calculatePFC({ powerKw: 20, currentPF: 0.75, targetPF: 0.95, voltage: Number.NaN, phases: 3 })
  assert.equal(nanVoltage.isReady, true)
  assert.equal(nanVoltage.currentReductionPct, undefined)

  const lowPf = calculatePFC({ powerKw: 20, currentPF: 0.25, targetPF: 0.95, voltage: 400, phases: 3 })
  assert.equal(lowPf.isReady, false)
  assert.equal(lowPf.actualCorrectedPF, 0)
  assert.equal(lowPf.requiredKvar, 0)
  assert.equal(lowPf.selectedBankKvar, 0)
  assert.equal(lowPf.currentReductionPct, undefined)
  assert.ok(lowPf.messages.length > 0)

  assert.ok(Math.abs(tanFromPF(1.0)) < 1e-9)

  const singlePhase = calculatePFC({ powerKw: 20, currentPF: 0.75, targetPF: 0.95, voltage: 230, phases: 1 })
  assert.equal(singlePhase.isReady, true)
  assert.ok((singlePhase.currentReductionPct ?? 0) > 20)
})

test('getRecommendedTrays prefers standard wide tray (100x50) over narrow deep tray (50x100) of equal area', () => {
  const recs = getRecommendedTrays('perforated', 1600, 40, 8) // minArea = 4000 mm² -> 5000 mm² candidates
  assert.ok(recs.length >= 2)
  assert.equal(recs[0].w, 100)
  assert.equal(recs[0].h, 50)
})

test('getRecommendedTrays ranks wide 100x50 ahead of smaller-area narrow 50x75 when minArea is 3000 mm2', () => {
  const recs = getRecommendedTrays('perforated', 1200, 40, 6.1) // minArea = 3000 mm²
  assert.ok(recs.length >= 2)
  assert.equal(recs[0].w, 100)
  assert.equal(recs[0].h, 50)
  const narrowIdx = recs.findIndex(r => r.w === 50 && r.h === 75)
  assert.ok(narrowIdx > 0)
})
