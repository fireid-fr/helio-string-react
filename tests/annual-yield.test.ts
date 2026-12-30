import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_ANNUAL_YIELD_INPUT,
  DEFAULT_LOCATIONS,
  calculateAnnualYield,
  calculate25YearProjection,
  calculateLocationComparison,
} from '../src/engine/annualYieldCalc.ts'

test('Annual Yield Year-1 matches Solargis Excel workbook exactly', () => {
  const res = calculateAnnualYield(DEFAULT_ANNUAL_YIELD_INPUT)

  assert.ok(Math.abs(res.ghiDaily - 4.682191781) < 1e-6)
  assert.ok(Math.abs(res.pvoutAnnualP50 - 1468.3728) < 1e-4)
  assert.ok(Math.abs(res.pvoutDailyP50 - 4.022939178) < 1e-6)

  assert.ok(Math.abs(res.uTotalP90 - 0.06891298862) < 1e-7)
  assert.ok(Math.abs(res.sigmaTotal - 0.05375428129) < 1e-7)
  assert.ok(Math.abs(res.uTotalP75 - 0.03628413987) < 1e-7)

  assert.ok(Math.abs(res.scenarios.p50.annualYield - 17326799.04) < 0.5)
  assert.ok(Math.abs(res.scenarios.p75.annualYield - 16698111.04) < 0.5)
  assert.ok(Math.abs(res.scenarios.p90.annualYield - 16132757.54) < 0.5)
})

test('Annual Yield 1-sigma basis scales P90 and P75 properly', () => {
  const res = calculateAnnualYield({
    ...DEFAULT_ANNUAL_YIELD_INPUT,
    uncertaintyBasis: '1sigma',
  })

  // RSS of 3.5%, 5.0%, 3.2% = 6.8913% as 1-sigma
  assert.ok(Math.abs(res.sigmaTotal - 0.06891298862) < 1e-7)
  assert.ok(Math.abs(res.uTotalP90 - 0.06891298862 * 1.282) < 1e-7)
  assert.ok(Math.abs(res.uTotalP75 - 0.06891298862 * 0.675) < 1e-7)
  assert.ok(res.scenarios.p90.annualYield < res.scenarios.p75.annualYield)
  assert.ok(res.scenarios.p75.annualYield < res.scenarios.p50.annualYield)
})

test('25-Year projection matches Solargis Excel totals and degradation', () => {
  const proj = calculate25YearProjection(DEFAULT_ANNUAL_YIELD_INPUT)

  assert.equal(proj.rows.length, 25)
  assert.equal(proj.rows[0].performanceFactor, 1)
  assert.ok(Math.abs(proj.rows[24].performanceFactor - Math.pow(1 - 0.0055, 24)) < 1e-9)
  assert.ok(Math.abs(proj.avgPerformanceFactor - 0.9367) < 0.0002)

  assert.ok(Math.abs(proj.totalP50 - 405750630) < 5)
  assert.ok(Math.abs(proj.totalP75 - 391028317) < 5)
  assert.ok(Math.abs(proj.totalP90 - 377789142) < 5)

  // Statistical 25-yr P90 must be slightly higher (less haircut) than conservative 1-yr sum
  assert.ok(proj.statistical25YrP90 > proj.totalP90)
  assert.ok(proj.statistical25YrP90 < proj.totalP50)
})

test('Location comparison matches Solargis Excel Sheet 2', () => {
  const rows = calculateLocationComparison(DEFAULT_ANNUAL_YIELD_INPUT, DEFAULT_LOCATIONS)

  assert.equal(rows.length, 5)
  // Samosir: GHI 1587.8, linked 11800 kWp
  assert.ok(Math.abs(rows[0].annualYieldP50 - 16098006) < 10)
  assert.ok(Math.abs(rows[0].annualYieldP90 - 14988644) < 10)
  // Surabaya: GHI 1941.0, linked 11800 kWp
  assert.ok(Math.abs(rows[2].annualYieldP50 - 19678945) < 10)
  // Custom 1: 100 kWp, GHI 1650.0
  assert.equal(rows[3].effectiveCapacityKwp, 100)
  assert.ok(Math.abs(rows[3].annualYieldP50 - 141768) < 5)
})
