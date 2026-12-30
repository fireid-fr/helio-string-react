/**
 * Annual PV Yield Calculator (P50, P75, P90) — Solargis GHI Methodology
 *
 * Pure calculation engine for:
 *  1. Year-1 P50 / P75 / P90 Specific & Annual Yield with RSS uncertainty
 *  2. 25-Year degraded yield projection (compound annual degradation)
 *  3. Multi-location yield comparison
 */

export const Z_SCORE_P90 = 1.282
export const Z_SCORE_P75 = 0.675
export const DAYS_PER_YEAR = 365

export type UncertaintyBasis = 'p90' | '1sigma'

export interface AnnualYieldInput {
  /** Installed DC capacity in kWp */
  capacityKwp: number
  /** Annual Global Horizontal Irradiation (Solargis) in kWh/m2/year */
  ghiAnnual: number
  /** System Performance Ratio in percent (e.g. 85.92 means 85.92%) */
  prPercent: number
  /** Annual module degradation rate in percent (e.g. 0.55 means 0.55%/yr) */
  degradationPct: number
  /** Satellite GHI uncertainty in percent (e.g. 3.5) */
  uGhiPct: number
  /** PV simulation uncertainty in percent (e.g. 5.0) */
  uSimPct: number
  /** 1-year Inter-Annual Variability in percent (e.g. 3.2) */
  uIavPct: number
  /**
   * Whether uGhiPct, uSimPct, uIavPct are entered at P90 level (Excel default)
   * or at 1-sigma (68% confidence, standard bankability report format).
   */
  uncertaintyBasis: UncertaintyBasis
}

export interface ScenarioResult {
  id: 'P50' | 'P75' | 'P90'
  probabilityPct: number
  /** Reduction factor (haircut) as a fraction (e.g. 0.068913 = 6.89%) */
  reductionFactor: number
  /** Specific yield in kWh/kWp/year */
  specificYield: number
  /** Annual yield in kWh/year */
  annualYield: number
  /** Average daily yield in kWh/day */
  dailyYield: number
  /** Engineering / commercial use case */
  usageNote: string
}

export interface AnnualYieldResult {
  /** Daily average GHI in kWh/m2/day */
  ghiDaily: number
  /** Annual P50 specific yield (PVOUT) in kWh/kWp/year */
  pvoutAnnualP50: number
  /** Daily P50 specific yield (PVOUT) in kWh/kWp/day */
  pvoutDailyP50: number
  /** Combined P90 uncertainty as fraction */
  uTotalP90: number
  /** Combined standard deviation (1-sigma) as fraction */
  sigmaTotal: number
  /** Combined P75 uncertainty as fraction */
  uTotalP75: number
  /** Scenarios for Year 1 */
  scenarios: {
    p50: ScenarioResult
    p75: ScenarioResult
    p90: ScenarioResult
  }
}

export interface ProjectionYearRow {
  year: number
  /** Compound degradation performance factor (Year 1 = 1.0) */
  performanceFactor: number
  yieldP50: number
  yieldP75: number
  yieldP90: number
  cumulativeP50: number
}

export interface Projection25YearResult {
  rows: ProjectionYearRow[]
  avgPerformanceFactor: number
  totalP50: number
  /** Conservative sum of 1-yr P75 across 25 years (matches Excel SUM) */
  totalP75: number
  /** Conservative sum of 1-yr P90 across 25 years (matches Excel SUM) */
  totalP90: number
  /**
   * Statistical 25-year cumulative P75 & P90 where IAV scales by 1/sqrt(25)
   * for multi-year bankability reference.
   */
  statistical25YrP75: number
  statistical25YrP90: number
  uTotalP90MultiYr: number
  uTotalP75MultiYr: number
}

export interface LocationEntry {
  id: string
  name: string
  coordinates: string
  /** If true, uses main calculator capacityKwp */
  linkToMainCapacity: boolean
  capacityKwp: number
  ghiAnnual: number
}

export interface LocationComparisonRow extends LocationEntry {
  effectiveCapacityKwp: number
  specificYieldP50: number
  specificYieldP75: number
  specificYieldP90: number
  annualYieldP50: number
  annualYieldP75: number
  annualYieldP90: number
}

export const DEFAULT_ANNUAL_YIELD_INPUT: AnnualYieldInput = {
  capacityKwp: 11800,
  ghiAnnual: 1709.0,
  prPercent: 85.92,
  degradationPct: 0.55,
  uGhiPct: 3.5,
  uSimPct: 5.0,
  uIavPct: 3.2,
  uncertaintyBasis: 'p90',
}

export const DEFAULT_LOCATIONS: LocationEntry[] = [
  {
    id: 'samosir',
    name: 'Titik 1: Kab. Samosir, Sumut',
    coordinates: '2.69318, 98.71961',
    linkToMainCapacity: true,
    capacityKwp: 11800,
    ghiAnnual: 1587.8,
  },
  {
    id: 'lampung-selatan',
    name: 'Titik 2: Lampung Selatan, Lampung',
    coordinates: '-5.68475, 105.64496',
    linkToMainCapacity: true,
    capacityKwp: 11800,
    ghiAnnual: 1711.9,
  },
  {
    id: 'surabaya',
    name: 'Referensi: Kota Surabaya, Jatim',
    coordinates: '-7.25750, 112.75210',
    linkToMainCapacity: true,
    capacityKwp: 11800,
    ghiAnnual: 1941.0,
  },
  {
    id: 'custom-1',
    name: 'Lokasi Kustom 1',
    coordinates: '-',
    linkToMainCapacity: false,
    capacityKwp: 100,
    ghiAnnual: 1650.0,
  },
  {
    id: 'custom-2',
    name: 'Lokasi Kustom 2',
    coordinates: '-',
    linkToMainCapacity: false,
    capacityKwp: 100,
    ghiAnnual: 1800.0,
  },
]

function clampNonNegative(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0
}

export function calculateAnnualYield(input: AnnualYieldInput): AnnualYieldResult {
  const capacity = clampNonNegative(input.capacityKwp)
  const ghiAnnual = clampNonNegative(input.ghiAnnual)
  const pr = clampNonNegative(input.prPercent) / 100
  const uGhi = clampNonNegative(input.uGhiPct) / 100
  const uSim = clampNonNegative(input.uSimPct) / 100
  const uIav = clampNonNegative(input.uIavPct) / 100

  const ghiDaily = ghiAnnual / DAYS_PER_YEAR
  const pvoutAnnualP50 = ghiAnnual * pr
  const pvoutDailyP50 = pvoutAnnualP50 / DAYS_PER_YEAR

  const rss = Math.sqrt(uGhi * uGhi + uSim * uSim + uIav * uIav)

  let uTotalP90: number
  let sigmaTotal: number
  let uTotalP75: number

  if (input.uncertaintyBasis === '1sigma') {
    sigmaTotal = rss
    uTotalP90 = Math.min(0.99, sigmaTotal * Z_SCORE_P90)
    uTotalP75 = Math.min(0.99, sigmaTotal * Z_SCORE_P75)
  } else {
    // Excel default: uGhi, uSim, uIav are already expressed at P90
    uTotalP90 = Math.min(0.99, rss)
    sigmaTotal = uTotalP90 / Z_SCORE_P90
    uTotalP75 = Math.min(0.99, sigmaTotal * Z_SCORE_P75)
  }

  const makeScenario = (
    id: 'P50' | 'P75' | 'P90',
    probabilityPct: number,
    reductionFactor: number,
    usageNote: string,
  ): ScenarioResult => {
    const specificYield = pvoutAnnualP50 * (1 - reductionFactor)
    const annualYield = capacity * specificYield
    return {
      id,
      probabilityPct,
      reductionFactor,
      specificYield,
      annualYield,
      dailyYield: annualYield / DAYS_PER_YEAR,
      usageNote,
    }
  }

  return {
    ghiDaily,
    pvoutAnnualP50,
    pvoutDailyP50,
    uTotalP90,
    sigmaTotal,
    uTotalP75,
    scenarios: {
      p50: makeScenario('P50', 50, 0, 'Baseline / Proyeksi Rata-rata'),
      p75: makeScenario('P75', 75, uTotalP75, 'Evaluasi Risiko Moderat / Investor'),
      p90: makeScenario('P90', 90, uTotalP90, 'Standar Perbankan (Bankability)'),
    },
  }
}

export function calculate25YearProjection(
  input: AnnualYieldInput,
  years = 25,
): Projection25YearResult {
  const base = calculateAnnualYield(input)
  const deg = Math.min(0.5, clampNonNegative(input.degradationPct) / 100)

  const rows: ProjectionYearRow[] = []
  let cumulativeP50 = 0
  let totalP75 = 0
  let totalP90 = 0
  let sumFactor = 0

  for (let year = 1; year <= years; year++) {
    const performanceFactor = Math.pow(1 - deg, year - 1)
    const yieldP50 = base.scenarios.p50.annualYield * performanceFactor
    const yieldP75 = base.scenarios.p75.annualYield * performanceFactor
    const yieldP90 = base.scenarios.p90.annualYield * performanceFactor
    cumulativeP50 += yieldP50
    totalP75 += yieldP75
    totalP90 += yieldP90
    sumFactor += performanceFactor

    rows.push({
      year,
      performanceFactor,
      yieldP50,
      yieldP75,
      yieldP90,
      cumulativeP50,
    })
  }

  // Statistical N-year cumulative uncertainty (IAV reduces by 1/sqrt(N))
  const uGhi = clampNonNegative(input.uGhiPct) / 100
  const uSim = clampNonNegative(input.uSimPct) / 100
  const uIav = clampNonNegative(input.uIavPct) / 100
  const rssMulti = Math.sqrt(uGhi * uGhi + uSim * uSim + (uIav * uIav) / Math.max(1, years))

  const uTotalP90MultiYr =
    input.uncertaintyBasis === '1sigma'
      ? Math.min(0.99, rssMulti * Z_SCORE_P90)
      : Math.min(0.99, rssMulti)
  const uTotalP75MultiYr =
    input.uncertaintyBasis === '1sigma'
      ? Math.min(0.99, rssMulti * Z_SCORE_P75)
      : Math.min(0.99, (rssMulti / Z_SCORE_P90) * Z_SCORE_P75)

  return {
    rows,
    avgPerformanceFactor: years > 0 ? sumFactor / years : 0,
    totalP50: cumulativeP50,
    totalP75,
    totalP90,
    statistical25YrP75: cumulativeP50 * (1 - uTotalP75MultiYr),
    statistical25YrP90: cumulativeP50 * (1 - uTotalP90MultiYr),
    uTotalP90MultiYr,
    uTotalP75MultiYr,
  }
}

export function calculateLocationComparison(
  input: AnnualYieldInput,
  locations: LocationEntry[],
): LocationComparisonRow[] {
  const base = calculateAnnualYield(input)
  const pr = clampNonNegative(input.prPercent) / 100

  return locations.map(loc => {
    const effectiveCapacityKwp = loc.linkToMainCapacity
      ? clampNonNegative(input.capacityKwp)
      : clampNonNegative(loc.capacityKwp)
    const ghi = clampNonNegative(loc.ghiAnnual)

    const specificYieldP50 = ghi * pr
    const specificYieldP75 = specificYieldP50 * (1 - base.uTotalP75)
    const specificYieldP90 = specificYieldP50 * (1 - base.uTotalP90)

    return {
      ...loc,
      effectiveCapacityKwp,
      specificYieldP50,
      specificYieldP75,
      specificYieldP90,
      annualYieldP50: effectiveCapacityKwp * specificYieldP50,
      annualYieldP75: effectiveCapacityKwp * specificYieldP75,
      annualYieldP90: effectiveCapacityKwp * specificYieldP90,
    }
  })
}
