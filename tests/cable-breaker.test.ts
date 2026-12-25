import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateCableBreaker,
  createDefaultCableBreakerInput,
  type CableBreakerPrefill,
} from '../src/engine/cableBreakerCalc'

test('AC 3-phase manual V_LL (400V and 800V) uses I = P / (sqrt(3) * V_LL * cosPhi)', () => {
  const base = createDefaultCableBreakerInput()
  // 100 kW @ 400V L-L, cosPhi 0.95, 3-phase, continuous_pv (1.25x breaker)
  const r400 = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 400,
    powerKw: 100,
    cosPhi: 0.95,
    cableLength: 40,
    breakerLoadType: 'continuous_pv',
  })
  assert.equal(r400.isReady, true)
  assert.ok(Math.abs(r400.designCurrent - 151.93) < 0.1)
  assert.equal(r400.recommendedBreaker, 200) // 151.93 * 1.25 = 189.9A -> 200A
  assert.ok(r400.cableTotalAmpacity >= r400.recommendedBreaker) // Iz >= In coordination
  assert.equal(r400.currentFormulaText, 'I = P / (√3 · V_LL · cosφ)')
  assert.match(r400.protectionDeviceLabel, /400\s*V AC/)
  assert.ok(r400.powerLossW > 0)
  assert.ok(r400.powerLossPct > 0)

  // Same 100 kW with general load breaker (1.0x) -> 160A breaker
  const r400Gen = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 400,
    powerKw: 100,
    cosPhi: 0.95,
    cableLength: 40,
    breakerLoadType: 'general',
  })
  assert.equal(r400Gen.recommendedBreaker, 160)
  assert.equal(r400Gen.breakerFactorUsed, 1.0)

  // Utility string inverter 300 kW @ 800V L-L, cosPhi 0.99
  const r800 = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 800,
    powerKw: 300,
    cosPhi: 0.99,
    cableLength: 60,
  })
  assert.ok(Math.abs(r800.designCurrent - 218.69) < 0.15)
  assert.match(r800.currentFormulaText, /√3/)
})

test('AC 1-phase manual V_LN (230V) uses I = P / (V_LN * cosPhi) and prints 1-phase formula', () => {
  const base = createDefaultCableBreakerInput()
  const r1p = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 1,
    acVoltageV: 230,
    powerKw: 10,
    cosPhi: 0.95,
    cableLength: 25,
  })
  assert.ok(Math.abs(r1p.designCurrent - 45.77) < 0.1)
  assert.doesNotMatch(r1p.currentFormulaText, /√3/)
  assert.equal(r1p.currentFormulaText, 'I = P / (V_LN · cosφ)')
})

test('AC MV custom voltage (11 kV and 20 kV) avoids unrealistic 2A MCB and sizes transformer', () => {
  const base = createDefaultCableBreakerInput()
  const rMv = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'mv',
    phases: 3,
    acVoltageV: 11000,
    powerKw: 50,
    cosPhi: 0.85,
    cableLength: 100,
  })
  assert.ok(Math.abs(rMv.designCurrent - 3.09) < 0.05)
  assert.ok(rMv.recommendedBreaker >= 6.3)
  assert.equal(rMv.recommendedTransformerKVA, 100)
  assert.match(rMv.protectionDeviceLabel, /MV/)

  const rMv20 = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'mv',
    phases: 3,
    acVoltageV: 20000,
    powerKw: 1000,
    cosPhi: 0.95,
    cableLength: 250,
  })
  assert.ok(Math.abs(rMv20.designCurrent - 30.39) < 0.1)
  assert.equal(rMv20.recommendedBreaker, 40) // 30.39 * 1.25 = 37.98 -> 40A MV
  assert.equal(rMv20.recommendedTransformerKVA, 1600) // 1052.6 / 0.8 = 1315.8 -> 1600 kVA
})

test('DC PV String mode applies 1.56x Isc, >=4 mm2 auto floor, auto-upsizes long run for Vdrop, and sizes gPV/DC protection', () => {
  const base = createDefaultCableBreakerInput()
  // Single string 13.9A Isc, 700V Vmp, 1500V class, short 25m run -> min 4 mm2 (not 2.5 mm2!) and 25A gPV fuse
  const shortDc = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 700,
    dcVocClass: 1500,
    stringIsc: 13.9,
    stringCount: 1,
    dcSafetyMode: 'pv_156',
    cableLength: 25,
    maxVdropTarget: 2.0,
  })
  assert.equal(shortDc.isReady, true)
  assert.equal(shortDc.currentFormulaText, 'I = N_str × I_sc')
  assert.equal(shortDc.safetyFactorUsed, 1.56)
  assert.ok(shortDc.selectedCableSize >= 4)
  assert.equal(shortDc.recommendedBreaker, 25) // 13.9 * 1.56 = 21.68A -> 25A gPV
  assert.match(shortDc.protectionDeviceLabel, /1500\s*V DC/)

  // Long 180m run at 2.0% max Vdrop target -> auto-upsizes above 4 mm2 so Vdrop <= 2.0%
  const longDc = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 650,
    dcVocClass: 1500,
    stringIsc: 14.2,
    stringCount: 2,
    dcSafetyMode: 'pv_156',
    cableLength: 180,
    maxVdropTarget: 2.0,
  })
  assert.ok(longDc.selectedCableSize > 6)
  assert.ok(longDc.voltageDropPercent <= 2.0)
  assert.equal(longDc.upsizedReason, 'vdrop')
})

test('DC Power input mode uses I = P_dc / V_mp and feeder_125 safety factor', () => {
  const base = createDefaultCableBreakerInput()
  const dcFeeder = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'power',
    dcVoltageV: 1000,
    dcVocClass: 1500,
    powerKw: 150,
    dcSafetyMode: 'feeder_125',
    cableLength: 50,
    maxVdropTarget: 2.0,
  })
  assert.equal(dcFeeder.isReady, true)
  assert.equal(dcFeeder.designCurrent, 150)
  assert.equal(dcFeeder.safetyFactorUsed, 1.25)
  assert.equal(dcFeeder.designCurrentSF, 187.5)
  assert.equal(dcFeeder.recommendedBreaker, 200)
  assert.equal(dcFeeder.currentFormulaText, 'I = P_dc / V_mp')
  assert.match(dcFeeder.protectionDeviceLabel, /DC MCCB 1500V DC/)
})

test('Zero-input guard, NaN/Infinity guard, legacy lvVoltage fallback, and unavailable Aluminium small manual override', () => {
  const base = createDefaultCableBreakerInput()
  const zero = calculateCableBreaker({ ...base, powerKw: 0, cableLength: 0 })
  assert.equal(zero.isReady, false)
  assert.equal(zero.designCurrent, 0)
  assert.equal(zero.recommendedBreaker, 0)
  assert.equal(zero.selectedCableSize, 0)
  assert.equal(zero.overallStatus, 'ok')
  assert.deepEqual(zero.messages, [])

  // Non-finite inputs never leak NaN
  const nanRes = calculateCableBreaker({
    ...base,
    powerKw: Number.NaN,
    acVoltageV: Number.POSITIVE_INFINITY,
    cosPhi: Number.NaN,
    cableLength: 30,
    ambientTemp: Number.NaN,
    maxVdropTarget: Number.NaN,
  })
  assert.equal(nanRes.isReady, false)
  assert.equal(Number.isFinite(nanRes.designCurrent), true)
  assert.equal(Number.isFinite(nanRes.voltageDropPercent), true)
  assert.equal(Number.isFinite(nanRes.powerLossW), true)

  // Legacy input compatibility (no acVoltageV, uses lvVoltage = 220 with 3-phase -> ~381V L-L)
  const legacyRes = calculateCableBreaker({
    voltageOption: 'lv',
    lvVoltage: 220,
    powerKw: 50,
    cosPhi: 0.9,
    phases: 3,
    cableBrand: 'supreme',
    conductor: 'cu',
    cableLength: 30,
    installMethod: 'air',
    ambientTemp: 35,
  })
  assert.equal(legacyRes.isReady, true)
  assert.equal(legacyRes.voltage, Math.round(220 * Math.sqrt(3)))

  // Manual override 4 mm2 with Aluminium (alAir === 0) flags overload without NaN/Infinity
  const badAl = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 400,
    powerKw: 15,
    cosPhi: 0.9,
    cableLength: 30,
    conductor: 'al',
    cableSizeOverride: 4,
  })
  assert.equal(badAl.overallStatus, 'overload')
  assert.equal(badAl.upsizedReason, 'manual')
  assert.equal(Number.isFinite(badAl.voltageDropPercent), true)
  assert.equal(Number.isFinite(badAl.powerLossW), true)
  assert.ok(badAl.availableCableSizes.includes(16))

  // Type check for exported CableBreakerPrefill
  const prefill: CableBreakerPrefill = {
    seq: 1,
    sourceLabel: 'String Sizing',
    patch: { systemMode: 'dc', stringIsc: 13.9 },
  }
  assert.equal(prefill.seq, 1)
})

test('DC > 32A combiner uses DC MCCB label while <= 32A uses gPV String Fuse / DC MCB and emits Np <= 2 optional fusing note', () => {
  const base = createDefaultCableBreakerInput()

  // 1 x 13.9 A -> 25 A <= 32 A -> gPV DC String Fuse / DC MCB 1500V DC + optional fusing note
  const singleStr = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 700,
    dcVocClass: 1500,
    stringIsc: 13.9,
    stringCount: 1,
    dcSafetyMode: 'pv_156',
    cableLength: 25,
  })
  assert.equal(singleStr.recommendedBreaker, 25)
  assert.equal(singleStr.protectionDeviceLabel, 'gPV DC String Fuse / DC MCB 1500V DC')
  assert.ok(singleStr.messages.some(m => m.includes('optional for ≤ 2 parallel strings')))

  // 4 x 14 A -> 56 * 1.56 = 87.36 -> 100 A > 32 A -> DC MCCB 1500V DC (and no <= 2 strings note)
  const combiner = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 750,
    dcVocClass: 1500,
    stringIsc: 14,
    stringCount: 4,
    dcSafetyMode: 'pv_156',
    cableLength: 50,
  })
  assert.equal(combiner.recommendedBreaker, 100)
  assert.equal(combiner.protectionDeviceLabel, 'DC MCCB 1500V DC')
  assert.ok(!combiner.messages.some(m => m.includes('optional for ≤ 2 parallel strings')))
})

test('Voltage-class mismatch warnings and max-rating saturation / MV CT relay notes', () => {
  const base = createDefaultCableBreakerInput()

  // DC voltage 1200V exceeds 1000V DC protection class -> overload
  const dcOverClass = calculateCableBreaker({
    ...base,
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 1200,
    dcVocClass: 1000,
    stringIsc: 13.9,
    stringCount: 1,
    cableLength: 30,
  })
  assert.equal(dcOverClass.overallStatus, 'overload')
  assert.ok(dcOverClass.messages.some(m => m.includes('exceeds selected 1000 V DC protection class')))

  // LV AC 1200V > 1000V -> warning
  const lvHighV = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 1200,
    powerKw: 100,
    cableLength: 40,
  })
  assert.equal(lvHighV.overallStatus, 'warning')
  assert.ok(lvHighV.messages.some(m => m.includes('exceeds standard 0.6/1 kV LV cable rating')))

  // MV 12000 kW @ 20 kV -> transformer > 10000 kVA saturation warning
  const mvTrafoSat = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'mv',
    phases: 3,
    acVoltageV: 20000,
    powerKw: 12000,
    cosPhi: 0.95,
    cableLength: 100,
  })
  assert.equal(mvTrafoSat.recommendedTransformerKVA, 10000)
  assert.ok(mvTrafoSat.transformerRequiredKVA > 10000)
  assert.equal(mvTrafoSat.overallStatus, 'warning')
  assert.ok(mvTrafoSat.messages.some(m => m.includes('exceeds max standard single unit (10000 kVA)')))

  // MV auto mode where recommendedBreaker (160 A) > cableTotalAmpacity (150 A) emits CT/relay note instead of "operating near limit"
  const mvCtNote = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'mv',
    phases: 3,
    acVoltageV: 20000,
    powerKw: 3500,
    cosPhi: 0.95,
    cableLength: 50,
    installMethod: 'air',
    ambientTemp: 30,
  })
  assert.ok(mvCtNote.recommendedBreaker > mvCtNote.cableTotalAmpacity)
  assert.ok(mvCtNote.messages.some(m => m.includes('configure VCB CT/protection relay trip')))
  assert.ok(!mvCtNote.messages.some(m => m.includes('operating near limit')))

  // Breaker saturation: 6000 kW @ 400 V -> breakerReq > 6300 A -> overload
  const breakerSat = calculateCableBreaker({
    ...base,
    systemMode: 'ac',
    voltageOption: 'lv',
    phases: 3,
    acVoltageV: 400,
    powerKw: 6000,
    cosPhi: 0.95,
    cableLength: 20,
  })
  assert.equal(breakerSat.overallStatus, 'overload')
  assert.ok(breakerSat.messages.some(m => m.includes('exceeds max standard device table (6300 A)')))
})
