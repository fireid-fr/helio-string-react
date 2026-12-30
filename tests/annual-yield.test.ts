import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_ANNUAL_YIELD_INPUT,
  DEFAULT_LOCATIONS,
  SOLARGIS_UNCERTAINTY_CONSTANTS,
  calculateAnnualYield,
  calculate25YearProjection,
  calculateLocationComparison,
} from '../src/engine/annualYieldCalc.ts'

test('Annual Yield Year-1 matches Solargis Excel workbook exactly', () => {
  const res = calculateAnnualYield(DEFAULT_ANNUAL_YIELD_INPUT)

  assert.equal(SOLARGIS_UNCERTAINTY_CONSTANTS.uGhiPct, 3.5)
  assert.ok(Math.abs(res.ghiDaily - 4.682191781) < 1e-6)
  assert.ok(Math.abs(res.pvoutAnnualP50 - 1468.3728) < 1e-4)
  assert.ok(Math.abs(res.pvoutDailyP50 - 4.022939178) < 1e-6)

  assert.ok(Math.abs(res.uTotalP90 - 0.06891298862) < 1e-7)
  assert.ok(Math.abs(res.sigmaTotal - 0.05375428129) < 1e-7)
  assert.ok(Math.abs(res.uTotalP75 - 0.03628413987) < 1e-7)

  assert.ok(Math.abs(res.scenarios.p50.annualYield - 17326799.04) < 0.05)
  assert.ok(Math.abs(res.scenarios.p75.annualYield - 16698111.04) < 0.05)
  assert.ok(Math.abs(res.scenarios.p90.annualYield - 16132757.54) < 0.05)

  assert.ok(Math.abs(res.scenarios.p50.dailyYield - 47470.6823) < 0.01)
  assert.ok(Math.abs(res.scenarios.p75.dailyYield - 45748.24942) < 0.01)
  assert.ok(Math.abs(res.scenarios.p90.dailyYield - 44199.33571) < 0.01)
})

test('Custom PR and annual degradation propagate cleanly across Year-1, 25-year, and locations', () => {
  const customInput = {
    capacityKwp: 1000,
    ghiAnnual: 1800,
    prPercent: 80.0,
    degradationPct: 0.4,
  }
  const res = calculateAnnualYield(customInput)
  assert.ok(Math.abs(res.pvoutAnnualP50 - 1440) < 1e-6)
  assert.ok(Math.abs(res.scenarios.p50.annualYield - 1440000) < 1e-3)

  const proj = calculate25YearProjection(customInput)
  assert.ok(Math.abs(proj.rows[24].performanceFactor - Math.pow(1 - 0.004, 24)) < 1e-9)

  const locs = calculateLocationComparison(customInput, DEFAULT_LOCATIONS)
  assert.ok(Math.abs(locs[0].specificYieldP50 - 1587.8 * 0.8) < 1e-6)
})

test('Annual Yield guards zero, negative, over-range, NaN, and Infinity inputs safely', () => {
  const zero = calculateAnnualYield({
    capacityKwp: 0,
    ghiAnnual: 0,
    prPercent: 80,
    degradationPct: 0.55,
  })
  assert.equal(zero.scenarios.p50.annualYield, 0)
  assert.equal(zero.scenarios.p90.annualYield, 0)
  assert.equal(zero.ghiDaily, 0)

  const invalid = calculateAnnualYield({
    capacityKwp: -500,
    ghiAnnual: Number.NaN,
    prPercent: 150,
    degradationPct: -2,
  })
  assert.equal(invalid.scenarios.p50.annualYield, 0)
  assert.equal(invalid.pvoutAnnualP50, 0)

  // PR > 100 clamps to 100%
  const overPr = calculateAnnualYield({
    capacityKwp: 100,
    ghiAnnual: 1000,
    prPercent: 150,
    degradationPct: 0,
  })
  assert.equal(overPr.pvoutAnnualP50, 1000)
  assert.equal(overPr.scenarios.p50.annualYield, 100000)

  const projZeroDeg = calculate25YearProjection(overPr ? {
    capacityKwp: 100,
    ghiAnnual: 1000,
    prPercent: 80,
    degradationPct: 0,
  } : DEFAULT_ANNUAL_YIELD_INPUT)
  assert.equal(projZeroDeg.rows[24].performanceFactor, 1)
  assert.equal(projZeroDeg.avgPerformanceFactor, 1)
})

test('25-Year projection matches Solargis Excel totals and degradation', () => {
  const proj = calculate25YearProjection(DEFAULT_ANNUAL_YIELD_INPUT)

  assert.equal(proj.rows.length, 25)
  assert.equal(proj.rows[0].performanceFactor, 1)
  assert.ok(Math.abs(proj.rows[24].performanceFactor - Math.pow(1 - 0.0055, 24)) < 1e-9)
  assert.ok(Math.abs(proj.avgPerformanceFactor - 0.9367007238) < 1e-7)

  assert.ok(Math.abs(proj.totalP50 - 405750630.1) < 0.5)
  assert.ok(Math.abs(proj.totalP75 - 391028317.4) < 0.5)
  assert.ok(Math.abs(proj.totalP90 - 377789141.5) < 0.5)

  assert.ok(Math.abs(proj.rows[24].yieldP50 - 15178653.17) < 0.5)
  assert.ok(Math.abs(proj.rows[24].yieldP75 - 14627908.79) < 0.5)
  assert.ok(Math.abs(proj.rows[24].yieldP90 - 14132646.81) < 0.5)

  assert.ok(proj.statistical25YrP90 > proj.totalP90)
  assert.ok(proj.statistical25YrP90 < proj.totalP50)
})

test('Location comparison matches Solargis Excel Sheet 2 all 5 rows', () => {
  const rows = calculateLocationComparison(DEFAULT_ANNUAL_YIELD_INPUT, DEFAULT_LOCATIONS)

  assert.equal(rows.length, 5)
  assert.ok(Math.abs(rows[0].specificYieldP50 - 1364.23776) < 1e-3)
  assert.ok(Math.abs(rows[0].annualYieldP50 - 16098005.57) < 0.5)
  assert.ok(Math.abs(rows[0].annualYieldP75 - 15513903.28) < 0.5)
  assert.ok(Math.abs(rows[0].annualYieldP90 - 14988643.89) < 0.5)

  assert.ok(Math.abs(rows[1].annualYieldP50 - 17356200.86) < 0.5)
  assert.ok(Math.abs(rows[1].annualYieldP90 - 16160133.19) < 0.5)

  assert.ok(Math.abs(rows[2].annualYieldP50 - 19678944.96) < 0.5)
  assert.ok(Math.abs(rows[2].annualYieldP90 - 18322810.05) < 0.5)

  assert.equal(rows[3].effectiveCapacityKwp, 100)
  assert.ok(Math.abs(rows[3].annualYieldP50 - 141768) < 0.5)
  assert.ok(Math.abs(rows[3].annualYieldP90 - 131998.3434) < 0.5)

  assert.equal(rows[4].effectiveCapacityKwp, 100)
  assert.ok(Math.abs(rows[4].annualYieldP50 - 154656) < 0.5)
  assert.ok(Math.abs(rows[4].annualYieldP90 - 143998.1928) < 0.5)
})
