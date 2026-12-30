import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_ANNUAL_YIELD_INPUT,
  DEFAULT_LOCATIONS,
  SOLARGIS_STANDARD_ASSUMPTIONS,
  calculateAnnualYield,
  calculate25YearProjection,
  calculateLocationComparison,
} from '../src/engine/annualYieldCalc.ts'

test('Annual Yield Year-1 matches Solargis Excel workbook exactly (2-input mode)', () => {
  const res = calculateAnnualYield(DEFAULT_ANNUAL_YIELD_INPUT)

  assert.equal(SOLARGIS_STANDARD_ASSUMPTIONS.prPercent, 85.92)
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

test('Annual Yield guards zero, negative, NaN, and Infinity inputs safely', () => {
  const zero = calculateAnnualYield({ capacityKwp: 0, ghiAnnual: 0 })
  assert.equal(zero.scenarios.p50.annualYield, 0)
  assert.equal(zero.scenarios.p90.annualYield, 0)
  assert.equal(zero.ghiDaily, 0)

  const invalid = calculateAnnualYield({ capacityKwp: -500, ghiAnnual: Number.NaN })
  assert.equal(invalid.scenarios.p50.annualYield, 0)
  assert.equal(invalid.pvoutAnnualP50, 0)

  const inf = calculateAnnualYield({ capacityKwp: Number.POSITIVE_INFINITY, ghiAnnual: 1700 })
  assert.equal(inf.scenarios.p50.annualYield, 0)
  assert.ok(inf.pvoutAnnualP50 > 0)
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

  // Year 25 row exact match
  assert.ok(Math.abs(proj.rows[24].yieldP50 - 15178653.17) < 0.5)
  assert.ok(Math.abs(proj.rows[24].yieldP75 - 14627908.79) < 0.5)
  assert.ok(Math.abs(proj.rows[24].yieldP90 - 14132646.81) < 0.5)

  // Statistical 25-yr P90 must be slightly higher (less haircut) than conservative 1-yr sum
  assert.ok(proj.statistical25YrP90 > proj.totalP90)
  assert.ok(proj.statistical25YrP90 < proj.totalP50)
})

test('Location comparison matches Solargis Excel Sheet 2 all 5 rows', () => {
  const rows = calculateLocationComparison(DEFAULT_ANNUAL_YIELD_INPUT, DEFAULT_LOCATIONS)

  assert.equal(rows.length, 5)
  // Row 1: Samosir (linked 11,800 kWp, GHI 1587.8)
  assert.ok(Math.abs(rows[0].specificYieldP50 - 1364.23776) < 1e-3)
  assert.ok(Math.abs(rows[0].annualYieldP50 - 16098005.57) < 0.5)
  assert.ok(Math.abs(rows[0].annualYieldP75 - 15513903.28) < 0.5)
  assert.ok(Math.abs(rows[0].annualYieldP90 - 14988643.89) < 0.5)

  // Row 2: Lampung Selatan (linked 11,800 kWp, GHI 1711.9)
  assert.ok(Math.abs(rows[1].annualYieldP50 - 17356200.86) < 0.5)
  assert.ok(Math.abs(rows[1].annualYieldP90 - 16160133.19) < 0.5)

  // Row 3: Surabaya (linked 11,800 kWp, GHI 1941.0)
  assert.ok(Math.abs(rows[2].annualYieldP50 - 19678944.96) < 0.5)
  assert.ok(Math.abs(rows[2].annualYieldP90 - 18322810.05) < 0.5)

  // Row 4: Custom 1 (100 kWp, GHI 1650.0)
  assert.equal(rows[3].effectiveCapacityKwp, 100)
  assert.ok(Math.abs(rows[3].annualYieldP50 - 141768) < 0.5)
  assert.ok(Math.abs(rows[3].annualYieldP90 - 131998.3434) < 0.5)

  // Row 5: Custom 2 (100 kWp, GHI 1800.0)
  assert.equal(rows[4].effectiveCapacityKwp, 100)
  assert.ok(Math.abs(rows[4].annualYieldP50 - 154656) < 0.5)
  assert.ok(Math.abs(rows[4].annualYieldP90 - 143998.1928) < 0.5)
})
