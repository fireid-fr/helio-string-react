import { useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  DEFAULT_ANNUAL_YIELD_INPUT,
  DEFAULT_LOCATIONS,
  SOLARGIS_UNCERTAINTY_CONSTANTS,
  Z_SCORE_P75,
  Z_SCORE_P90,
  calculateAnnualYield,
  calculate25YearProjection,
  calculateLocationComparison,
  type AnnualYieldInput,
  type LocationEntry,
} from '../../engine/annualYieldCalc'
import '../../styles/annual-yield.css'

type YieldTab = 'calculator' | 'projection' | 'locations'
type LocationChartMetric = 'annual' | 'specific'

const fmtInt = (n: number) =>
  Math.round(n).toLocaleString('en-US')

const fmtDec1 = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const fmtDec2 = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtPct2 = (frac: number) =>
  `${(frac * 100).toFixed(2)}%`

const fmtEnergyCompact = (kwh: number) => {
  if (kwh >= 1e6) return `${(kwh / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} GWh`
  if (kwh >= 1e3) return `${(kwh / 1e3).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MWh`
  return `${fmtInt(kwh)} kWh`
}

const fmtAxisTick = (val: number) => {
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`
  if (val >= 1e4) return `${(val / 1e3).toFixed(0)}k`
  if (val >= 1e3) return `${(val / 1e3).toFixed(2)}k`
  return `${Math.round(val)}`
}

export default function AnnualYieldPage() {
  const [input, setInput] = useState<AnnualYieldInput>(DEFAULT_ANNUAL_YIELD_INPUT)
  const [drafts, setDrafts] = useState<Record<keyof AnnualYieldInput, string>>({
    capacityKwp: String(DEFAULT_ANNUAL_YIELD_INPUT.capacityKwp),
    ghiAnnual: String(DEFAULT_ANNUAL_YIELD_INPUT.ghiAnnual),
    prPercent: String(DEFAULT_ANNUAL_YIELD_INPUT.prPercent),
    degradationPct: String(DEFAULT_ANNUAL_YIELD_INPUT.degradationPct),
  })
  const [locations, setLocations] = useState<LocationEntry[]>(DEFAULT_LOCATIONS)
  const [locDrafts, setLocDrafts] = useState<Record<string, string>>({})
  const [activeTab, setActiveTab] = useState<YieldTab>('calculator')
  const [locChartMetric, setLocChartMetric] = useState<LocationChartMetric>('annual')
  const [showNotes, setShowNotes] = useState(false)

  const year1 = useMemo(() => calculateAnnualYield(input), [input])
  const projection = useMemo(() => calculate25YearProjection(input), [input])
  const locationRows = useMemo(
    () => calculateLocationComparison(input, locations),
    [input, locations],
  )

  const handleFieldChange = (
    field: keyof AnnualYieldInput,
    raw: string,
    max = Number.POSITIVE_INFINITY,
  ) => {
    setDrafts(prev => ({ ...prev, [field]: raw }))
    if (raw.trim() === '') {
      setInput(prev => ({ ...prev, [field]: 0 }))
      return
    }
    const parsed = parseFloat(raw)
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(0, parsed))
      setInput(prev => ({ ...prev, [field]: clamped }))
    }
  }

  const handleFieldBlur = (field: keyof AnnualYieldInput) => {
    setDrafts(prev => ({ ...prev, [field]: String(input[field]) }))
  }

  const setFieldDirect = (field: keyof AnnualYieldInput, value: number) => {
    setInput(prev => ({ ...prev, [field]: value }))
    setDrafts(prev => ({ ...prev, [field]: String(value) }))
  }

  const applyPreset = (patch: Partial<AnnualYieldInput>) => {
    const next = { ...input, ...patch }
    setInput(next)
    setDrafts({
      capacityKwp: String(next.capacityKwp),
      ghiAnnual: String(next.ghiAnnual),
      prPercent: String(next.prPercent),
      degradationPct: String(next.degradationPct),
    })
  }

  const updateLocation = (id: string, patch: Partial<LocationEntry>) => {
    setLocations(prev => prev.map(l => (l.id === id ? { ...l, ...patch } : l)))
  }

  const handleLocNumChange = (
    id: string,
    field: 'capacityKwp' | 'ghiAnnual',
    raw: string,
  ) => {
    const key = `${id}:${field}`
    setLocDrafts(prev => ({ ...prev, [key]: raw }))
    if (raw.trim() === '') {
      updateLocation(id, { [field]: 0 })
      return
    }
    const parsed = parseFloat(raw)
    if (Number.isFinite(parsed)) {
      updateLocation(id, { [field]: Math.max(0, parsed) })
    }
  }

  const clearLocDraft = (id: string, field: 'capacityKwp' | 'ghiAnnual') => {
    const key = `${id}:${field}`
    setLocDrafts(prev => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const addLocation = () => {
    const nextIdx = locations.length + 1
    setLocations(prev => [
      ...prev,
      {
        id: `loc-${Date.now()}`,
        name: `Lokasi Kustom ${nextIdx}`,
        coordinates: '-',
        linkToMainCapacity: false,
        capacityKwp: 100,
        ghiAnnual: 1700,
      },
    ])
  }

  const removeLocation = (id: string) => {
    setLocations(prev => prev.filter(l => l.id !== id))
  }

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new()

    // Sheet 1: Kalkulator PV (numeric cells for clean downstream Excel use)
    const s1Rows = [
      ['KALKULATOR ANNUAL YIELD PV (P50, P75, P90) — BERBASIS GHI SOLARGIS'],
      [],
      ['INPUT UTAMA', 'Nilai', 'Satuan', '', 'PARAMETER & KETIDAKPASTIAN', 'Nilai', 'Catatan'],
      ['Kapasitas Terpasang', input.capacityKwp, 'kWp', '', 'Performance Ratio (PR)', input.prPercent / 100, 'Dapat disesuaikan (std tropis 80%)'],
      ['GHI Tahunan Solargis', input.ghiAnnual, 'kWh/m²/thn', '', 'Degradasi Tahunan', input.degradationPct / 100, 'Untuk proyeksi 25 tahun'],
      ['GHI Harian Rata-rata', Number(year1.ghiDaily.toFixed(4)), 'kWh/m²/hari', '', 'U_GHI (P90, terkunci)', SOLARGIS_UNCERTAINTY_CONSTANTS.uGhiPct / 100, 'Standar Solargis 3.5%'],
      ['PVOUT Tahunan (P50)', Number(year1.pvoutAnnualP50.toFixed(4)), 'kWh/kWp/thn', '', 'U_sim (P90, terkunci)', SOLARGIS_UNCERTAINTY_CONSTANTS.uSimPct / 100, 'Standar Solargis 5.0%'],
      ['PVOUT Harian (P50)', Number(year1.pvoutDailyP50.toFixed(4)), 'kWh/kWp/hari', '', 'U_IAV (P90, terkunci)', SOLARGIS_UNCERTAINTY_CONSTANTS.uIavPct / 100, 'Standar Solargis 3.2%'],
      ['', '', '', '', 'Total U_P90 (RSS)', Number(year1.uTotalP90.toFixed(6)), 'Metode RSS'],
      ['', '', '', '', 'Standar Deviasi (σ)', Number(year1.sigmaTotal.toFixed(6)), `Z_90 = ${Z_SCORE_P90}`],
      ['', '', '', '', 'Total U_P75', Number(year1.uTotalP75.toFixed(6)), `Z_75 = ${Z_SCORE_P75}`],
      [],
      ['Skenario', 'Probabilitas', 'Faktor Pengurang', 'Specific Yield (kWh/kWp/thn)', 'Annual Yield (kWh/thn)', 'Rata-rata Harian (kWh/hari)', 'Fungsi Penggunaan'],
      ...[year1.scenarios.p50, year1.scenarios.p75, year1.scenarios.p90].map(s => [
        s.id,
        s.probabilityPct / 100,
        Number(s.reductionFactor.toFixed(6)),
        Number(s.specificYield.toFixed(2)),
        Number(s.annualYield.toFixed(2)),
        Number(s.dailyYield.toFixed(2)),
        s.usageNote,
      ]),
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s1Rows), 'Kalkulator PV')

    // Sheet 2: Perbandingan Lokasi
    const s2Rows = [
      ['PERBANDINGAN ANNUAL YIELD ANTAR LOKASI (INPUT: kWp & GHI TAHUNAN)'],
      [],
      ['Lokasi / Proyek', 'Koordinat', 'Kapasitas (kWp)', 'GHI Tahunan (kWh/m²/thn)', 'Spec. Yield P50', 'Spec. Yield P75', 'Spec. Yield P90', 'Annual Yield P50 (kWh)', 'Annual Yield P75 (kWh)', 'Annual Yield P90 (kWh)'],
      ...locationRows.map(r => [
        r.name,
        r.coordinates,
        r.effectiveCapacityKwp,
        r.ghiAnnual,
        Number(r.specificYieldP50.toFixed(2)),
        Number(r.specificYieldP75.toFixed(2)),
        Number(r.specificYieldP90.toFixed(2)),
        Number(r.annualYieldP50.toFixed(2)),
        Number(r.annualYieldP75.toFixed(2)),
        Number(r.annualYieldP90.toFixed(2)),
      ]),
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s2Rows), 'Perbandingan Lokasi')

    // Sheet 3: Proyeksi 25 Tahun
    const s3Rows = [
      ['PROYEKSI ANNUAL YIELD 25 TAHUN (TERMASUK DEGRADASI MODUL)'],
      [],
      ['Tahun ke-', 'Faktor Kinerja', 'Annual Yield P50 (kWh)', 'Annual Yield P75 (kWh)', 'Annual Yield P90 (kWh)', 'Kumulatif P50 (kWh)'],
      ...projection.rows.map(r => [
        r.year,
        Number(r.performanceFactor.toFixed(6)),
        Number(r.yieldP50.toFixed(2)),
        Number(r.yieldP75.toFixed(2)),
        Number(r.yieldP90.toFixed(2)),
        Number(r.cumulativeP50.toFixed(2)),
      ]),
      [
        'TOTAL 25 THN',
        Number(projection.avgPerformanceFactor.toFixed(6)),
        Number(projection.totalP50.toFixed(2)),
        Number(projection.totalP75.toFixed(2)),
        Number(projection.totalP90.toFixed(2)),
        Number(projection.totalP50.toFixed(2)),
      ],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s3Rows), 'Proyeksi 25 Tahun')

    XLSX.writeFile(wb, `helio-annual-yield-solargis-${Date.now()}.xlsx`)
  }

  // SVG chart helpers for Year-1 Bar Chart
  const scenarioList = [year1.scenarios.p50, year1.scenarios.p75, year1.scenarios.p90]
  const hasYield = year1.scenarios.p50.annualYield > 0
  const maxYear1 = Math.max(year1.scenarios.p50.annualYield, 1)

  // SVG chart helpers for 25-Year Line Chart
  const chartW = 760
  const chartH = 260
  const padL = 74
  const padR = 24
  const padT = 20
  const padB = 36
  const plotW = chartW - padL - padR
  const plotH = chartH - padT - padB

  const rawMaxProj = projection.rows[0]?.yieldP50 ?? 0
  const rawMinProj = projection.rows[projection.rows.length - 1]?.yieldP90 ?? 0
  const maxProjY = rawMaxProj * 1.05
  const minProjY = Math.max(0, Math.min(rawMinProj, rawMaxProj * 0.7) * 0.94)
  const projSpan = Math.max(maxProjY - minProjY, 1)

  const xForYear = (yr: number) => padL + ((yr - 1) / 24) * plotW
  const yForVal = (val: number) => padT + plotH - ((val - minProjY) / projSpan) * plotH

  const linePath = (getter: (r: typeof projection.rows[number]) => number) =>
    projection.rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xForYear(r.year).toFixed(1)} ${yForVal(getter(r)).toFixed(1)}`)
      .join(' ')

  const maxLocVal = Math.max(
    ...locationRows.map(r => (locChartMetric === 'annual' ? r.annualYieldP50 : r.specificYieldP50)),
    1,
  )

  return (
    <div className="ay-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ===== Header ===== */}
      <header className="ay-header">
        <div className="ay-header-left">
          <div className="ay-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="26" height="26">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2" /><path d="M12 20v2" />
              <path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" />
              <path d="M2 12h2" /><path d="M20 12h2" />
              <path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
            </svg>
          </div>
          <div>
            <h1 className="ay-title">Annual PV Yield Estimator</h1>
            <p className="ay-subtitle">Estimasi P50, P75, P90 berbasis GHI Solargis — input kWp, GHI, PR &amp; Degradasi (Ketidakpastian Terkunci)</p>
          </div>
        </div>
        <div className="ay-header-actions">
          <div className="ay-presets">
            <button className="ay-chip-btn" onClick={() => applyPreset(DEFAULT_ANNUAL_YIELD_INPUT)}>Default Excel</button>
            <button className="ay-chip-btn" onClick={() => applyPreset({ capacityKwp: 11800, ghiAnnual: 1587.8 })}>Samosir</button>
            <button className="ay-chip-btn" onClick={() => applyPreset({ capacityKwp: 11800, ghiAnnual: 1941.0 })}>Surabaya</button>
            <button className="ay-chip-btn" onClick={() => applyPreset({ capacityKwp: 500, ghiAnnual: 1750.0, prPercent: 80.0 })}>C&amp;I 500 kWp</button>
          </div>
          <button className="ay-export-btn" onClick={handleExportExcel}>
            📊 Export Excel (.xlsx)
          </button>
        </div>
      </header>

      {/* ===== Main Layout ===== */}
      <div className="ay-main-layout">
        {/* ---------- LEFT SIDEBAR: INPUTS (kWp, GHI, PR, DEGRADASI) + LOCKED UNCERTAINTY ---------- */}
        <aside className="ay-sidebar">
          <div className="ay-card ay-input-card">
            <div className="ay-heading-row">
              <h3 className="ay-section-heading">1. Input Estimasi</h3>
              <span className="ay-only-badge">kWp · GHI · PR · Deg</span>
            </div>

            <div className="ay-field">
              <label htmlFor="ay-kwp-input">Kapasitas Terpasang (DC)</label>
              <div className="ay-input-wrap">
                <input
                  id="ay-kwp-input"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="cth. 11800"
                  value={drafts.capacityKwp}
                  onChange={e => handleFieldChange('capacityKwp', e.target.value)}
                  onBlur={() => handleFieldBlur('capacityKwp')}
                />
                <span className="ay-unit">kWp</span>
              </div>
            </div>

            <div className="ay-field">
              <label htmlFor="ay-ghi-input">GHI Tahunan Solargis</label>
              <div className="ay-input-wrap">
                <input
                  id="ay-ghi-input"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="cth. 1709"
                  value={drafts.ghiAnnual}
                  onChange={e => handleFieldChange('ghiAnnual', e.target.value)}
                  onBlur={() => handleFieldBlur('ghiAnnual')}
                />
                <span className="ay-unit">kWh/m²/thn</span>
              </div>
            </div>

            <div className="ay-field">
              <label htmlFor="ay-pr-input">
                Performance Ratio (PR)
                <span className="ay-quick-links">
                  <button type="button" onClick={() => setFieldDirect('prPercent', 80)}>80%</button>
                  <button type="button" onClick={() => setFieldDirect('prPercent', 85.92)}>85.92%</button>
                </span>
              </label>
              <div className="ay-input-wrap">
                <input
                  id="ay-pr-input"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  placeholder="cth. 80"
                  value={drafts.prPercent}
                  onChange={e => handleFieldChange('prPercent', e.target.value, 100)}
                  onBlur={() => handleFieldBlur('prPercent')}
                />
                <span className="ay-unit">%</span>
              </div>
            </div>

            <div className="ay-field">
              <label htmlFor="ay-deg-input">
                Degradasi Modul Tahunan
                <span className="ay-quick-links">
                  <button type="button" onClick={() => setFieldDirect('degradationPct', 0.4)}>0.40%</button>
                  <button type="button" onClick={() => setFieldDirect('degradationPct', 0.55)}>0.55%</button>
                </span>
              </label>
              <div className="ay-input-wrap">
                <input
                  id="ay-deg-input"
                  type="number"
                  step="0.05"
                  min="0"
                  max="50"
                  placeholder="cth. 0.55"
                  value={drafts.degradationPct}
                  onChange={e => handleFieldChange('degradationPct', e.target.value, 50)}
                  onBlur={() => handleFieldBlur('degradationPct')}
                />
                <span className="ay-unit">%/thn</span>
              </div>
            </div>

            <div className="ay-auto-box">
              <div className="ay-auto-title">Info Konversi Otomatis</div>
              <div className="ay-auto-row">
                <span>GHI Harian Rata-rata</span>
                <strong>{fmtDec2(year1.ghiDaily)} kWh/m²/hari</strong>
              </div>
              <div className="ay-auto-row">
                <span>Estimasi PVOUT Tahunan (P50)</span>
                <strong>{fmtDec1(year1.pvoutAnnualP50)} kWh/kWp/thn</strong>
              </div>
              <div className="ay-auto-row">
                <span>Estimasi PVOUT Harian (P50)</span>
                <strong>{fmtDec2(year1.pvoutDailyP50)} kWh/kWp/hari</strong>
              </div>
            </div>
          </div>

          <div className="ay-card ay-locked-card">
            <div className="ay-heading-row">
              <h3 className="ay-section-heading">2. Ketidakpastian Solargis</h3>
              <span className="ay-lock-badge">🔒 Terkunci</span>
            </div>
            <p className="ay-locked-desc">
              Parameter ketidakpastian P90/P75 diset tetap sesuai standar Solargis untuk menjaga konsistensi estimasi.
            </p>

            <div className="ay-const-list">
              <div className="ay-const-row">
                <div>
                  <span className="ay-const-label">U_GHI (Satelit, P90)</span>
                  <span className="ay-const-sub">Standar Solargis</span>
                </div>
                <strong>{SOLARGIS_UNCERTAINTY_CONSTANTS.uGhiPct.toFixed(2)}%</strong>
              </div>
              <div className="ay-const-row">
                <div>
                  <span className="ay-const-label">U_sim (Simulasi PV, P90)</span>
                  <span className="ay-const-sub">Standar Solargis</span>
                </div>
                <strong>{SOLARGIS_UNCERTAINTY_CONSTANTS.uSimPct.toFixed(2)}%</strong>
              </div>
              <div className="ay-const-row">
                <div>
                  <span className="ay-const-label">U_IAV (Cuaca 1-Thn, P90)</span>
                  <span className="ay-const-sub">Standar Solargis</span>
                </div>
                <strong>{SOLARGIS_UNCERTAINTY_CONSTANTS.uIavPct.toFixed(2)}%</strong>
              </div>
            </div>

            <div className="ay-rss-box">
              <div className="ay-auto-row">
                <span>Total U_P90 (Metode RSS)</span>
                <strong className="ay-val-amber">{fmtPct2(year1.uTotalP90)}</strong>
              </div>
              <div className="ay-auto-row">
                <span>Standar Deviasi (σ, Z={Z_SCORE_P90})</span>
                <strong>{fmtPct2(year1.sigmaTotal)}</strong>
              </div>
              <div className="ay-auto-row">
                <span>Total U_P75 (Z={Z_SCORE_P75})</span>
                <strong className="ay-val-cyan">{fmtPct2(year1.uTotalP75)}</strong>
              </div>
            </div>
          </div>
        </aside>

        {/* ---------- RIGHT DASHBOARD ---------- */}
        <main className="ay-dashboard">
          {/* Tabs */}
          <div className="ay-tabs">
            <button
              className={`ay-tab ${activeTab === 'calculator' ? 'active' : ''}`}
              onClick={() => setActiveTab('calculator')}
            >
              ☀️ Kalkulator PV (Tahun ke-1)
            </button>
            <button
              className={`ay-tab ${activeTab === 'projection' ? 'active' : ''}`}
              onClick={() => setActiveTab('projection')}
            >
              📈 Proyeksi 25 Tahun
            </button>
            <button
              className={`ay-tab ${activeTab === 'locations' ? 'active' : ''}`}
              onClick={() => setActiveTab('locations')}
            >
              🗺️ Perbandingan Lokasi ({locations.length})
            </button>
          </div>

          {/* ===== TAB 1: YEAR 1 CALCULATOR ===== */}
          {activeTab === 'calculator' && (
            <div className="ay-tab-content">
              {/* 3 Scenario KPI Cards */}
              <div className="ay-kpi-grid">
                <div className="ay-kpi-card ay-kpi-p50">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p50">P50 · Baseline</span>
                    <span className="ay-kpi-prob">Prob. 50% · Haircut 0.00%</span>
                  </div>
                  <div className="ay-kpi-value">{fmtInt(year1.scenarios.p50.annualYield)} <span>kWh/thn</span></div>
                  <div className="ay-kpi-sub">{fmtEnergyCompact(year1.scenarios.p50.annualYield)}/thn</div>
                  <div className="ay-kpi-meta">
                    <div><span>Specific Yield</span><strong>{fmtDec1(year1.scenarios.p50.specificYield)} kWh/kWp</strong></div>
                    <div><span>Rata-rata Harian</span><strong>{fmtDec1(year1.scenarios.p50.dailyYield)} kWh/hari</strong></div>
                  </div>
                </div>

                <div className="ay-kpi-card ay-kpi-p75">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p75">P75 · Investor</span>
                    <span className="ay-kpi-prob">Prob. 75% · −{fmtPct2(year1.scenarios.p75.reductionFactor)}</span>
                  </div>
                  <div className="ay-kpi-value">{fmtInt(year1.scenarios.p75.annualYield)} <span>kWh/thn</span></div>
                  <div className="ay-kpi-sub">{fmtEnergyCompact(year1.scenarios.p75.annualYield)}/thn</div>
                  <div className="ay-kpi-meta">
                    <div><span>Specific Yield</span><strong>{fmtDec1(year1.scenarios.p75.specificYield)} kWh/kWp</strong></div>
                    <div><span>Rata-rata Harian</span><strong>{fmtDec1(year1.scenarios.p75.dailyYield)} kWh/hari</strong></div>
                  </div>
                </div>

                <div className="ay-kpi-card ay-kpi-p90">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p90">P90 · Bankability</span>
                    <span className="ay-kpi-prob">Prob. 90% · −{fmtPct2(year1.scenarios.p90.reductionFactor)}</span>
                  </div>
                  <div className="ay-kpi-value">{fmtInt(year1.scenarios.p90.annualYield)} <span>kWh/thn</span></div>
                  <div className="ay-kpi-sub">{fmtEnergyCompact(year1.scenarios.p90.annualYield)}/thn</div>
                  <div className="ay-kpi-meta">
                    <div><span>Specific Yield</span><strong>{fmtDec1(year1.scenarios.p90.specificYield)} kWh/kWp</strong></div>
                    <div><span>Rata-rata Harian</span><strong>{fmtDec1(year1.scenarios.p90.dailyYield)} kWh/hari</strong></div>
                  </div>
                </div>
              </div>

              {/* Bar Chart */}
              <div className="ay-card">
                <h3 className="ay-card-title">Estimasi Annual Yield Tahun ke-1 (kWh/tahun)</h3>
                <div className="ay-bar-chart">
                  {scenarioList.map(s => {
                    const pct = hasYield ? (s.annualYield / maxYear1) * 100 : 0
                    const cls = s.id === 'P50' ? 'bar-p50' : s.id === 'P75' ? 'bar-p75' : 'bar-p90'
                    return (
                      <div key={s.id} className="ay-bar-row">
                        <div className="ay-bar-label">
                          <strong>{s.id}</strong>
                          <span>{s.usageNote}</span>
                        </div>
                        <div className="ay-bar-track">
                          <div className={`ay-bar-fill ${cls}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="ay-bar-val">
                          <strong>{fmtInt(s.annualYield)}</strong>
                          <span>kWh/thn</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Detailed Table */}
              <div className="ay-card">
                <h3 className="ay-card-title">Ringkasan Skenario Tahun ke-1</h3>
                <div className="ay-table-wrap">
                  <table className="ay-table">
                    <thead>
                      <tr>
                        <th>Skenario</th>
                        <th>Probabilitas</th>
                        <th>Faktor Pengurang</th>
                        <th className="num">Specific Yield (kWh/kWp/thn)</th>
                        <th className="num">Annual Yield (kWh/thn)</th>
                        <th className="num">Rata-rata Harian (kWh/hari)</th>
                        <th>Fungsi Penggunaan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scenarioList.map(s => (
                        <tr key={s.id}>
                          <td><span className={`ay-badge ay-badge-${s.id.toLowerCase()}`}>{s.id}</span></td>
                          <td>{s.probabilityPct}%</td>
                          <td>{fmtPct2(s.reductionFactor)}</td>
                          <td className="num">{fmtDec1(s.specificYield)}</td>
                          <td className="num"><strong>{fmtInt(s.annualYield)}</strong></td>
                          <td className="num">{fmtDec1(s.dailyYield)}</td>
                          <td className="muted">{s.usageNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Engineering Methodology Note */}
              <div className="ay-card ay-notes-card">
                <button className="ay-notes-toggle" onClick={() => setShowNotes(v => !v)}>
                  <span>📘 Catatan Asumsi Estimasi &amp; Metodologi Solargis</span>
                  <span>{showNotes ? '▲ Sembunyikan' : '▼ Lihat Detail'}</span>
                </button>
                {showNotes && (
                  <div className="ay-notes-body">
                    <ul>
                      <li><strong>Input Fleksibel:</strong> Pengguna mengatur Kapasitas DC (kWp), GHI Tahunan Solargis, Performance Ratio (PR), dan laju degradasi tahunan. Parameter ketidakpastian RSS dikunci sesuai standar Solargis di workbook <code>Kalkulator_Annual_kWh_PV_Solargis-v2.xlsx</code>.</li>
                      <li><strong>Catatan PR &amp; GHI vs POA:</strong> Default PR <code>85.92%</code> mengikuti sel <code>G6</code> Excel v2 (PR efektif terhadap GHI); untuk estimasi konservatif PV tropis terhadap POA, klik pintasan <code>80%</code>.</li>
                      <li><strong>Ketidakpastian RSS (P90/P75):</strong> <code>U_P90 = √(3.5² + 5.0² + 3.2²) = 6.89%</code>, <code>σ = U_P90 / 1.282 = 5.38%</code>, dan <code>U_P75 = σ × 0.675 = 3.63%</code>.</li>
                      <li><strong>Proyeksi 25 Tahun:</strong> Degradasi majemuk <code>(1 − d)^(t−1)</code>. Total 25 tahun P90 menjumlahkan P90 1-tahunan (konservatif); referensi P90 statistik multi-tahun (<code>U_IAV / √25</code>) juga ditampilkan di tab Proyeksi 25 Tahun.</li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== TAB 2: 25-YEAR PROJECTION ===== */}
          {activeTab === 'projection' && (
            <div className="ay-tab-content">
              <div className="ay-kpi-grid">
                <div className="ay-kpi-card ay-kpi-p50">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p50">Total 25 Thn · P50</span>
                    <span className="ay-kpi-prob">Avg Faktor: {fmtPct2(projection.avgPerformanceFactor)}</span>
                  </div>
                  <div className="ay-kpi-value">{fmtEnergyCompact(projection.totalP50)}</div>
                  <div className="ay-kpi-sub">{fmtInt(projection.totalP50)} kWh</div>
                </div>

                <div className="ay-kpi-card ay-kpi-p75">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p75">Total 25 Thn · P75</span>
                    <span className="ay-kpi-prob">Konservatif (Sum 1-Thn)</span>
                  </div>
                  <div className="ay-kpi-value">{fmtEnergyCompact(projection.totalP75)}</div>
                  <div className="ay-kpi-sub">
                    Statistik 25-thn (IAV/√25): {fmtEnergyCompact(projection.statistical25YrP75)}
                  </div>
                </div>

                <div className="ay-kpi-card ay-kpi-p90">
                  <div className="ay-kpi-top">
                    <span className="ay-badge ay-badge-p90">Total 25 Thn · P90</span>
                    <span className="ay-kpi-prob">Retensi Thn-25: {fmtPct2(projection.rows[24]?.performanceFactor ?? 0)}</span>
                  </div>
                  <div className="ay-kpi-value">{fmtEnergyCompact(projection.totalP90)}</div>
                  <div className="ay-kpi-sub">
                    Statistik 25-thn (U={fmtPct2(projection.uTotalP90MultiYr)}): {fmtEnergyCompact(projection.statistical25YrP90)}
                  </div>
                </div>
              </div>

              {/* SVG Line Chart */}
              <div className="ay-card">
                <div className="ay-chart-header">
                  <h3 className="ay-card-title">Kurva Proyeksi Annual Yield 25 Tahun (kWh/tahun)</h3>
                  <div className="ay-legend">
                    <span><i className="dot dot-p50" /> P50</span>
                    <span><i className="dot dot-p75" /> P75</span>
                    <span><i className="dot dot-p90" /> P90</span>
                  </div>
                </div>
                {hasYield ? (
                  <div className="ay-svg-wrap">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="ay-line-svg">
                      {[0, 0.25, 0.5, 0.75, 1].map(frac => {
                        const val = minProjY + frac * projSpan
                        const y = yForVal(val)
                        return (
                          <g key={frac}>
                            <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="rgba(255,255,255,0.07)" />
                            <text x={padL - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="10">
                              {fmtAxisTick(val)}
                            </text>
                          </g>
                        )
                      })}
                      {[1, 5, 10, 15, 20, 25].map(yr => (
                        <text key={yr} x={xForYear(yr)} y={chartH - 10} textAnchor="middle" fill="#94a3b8" fontSize="10">
                          Thn {yr}
                        </text>
                      ))}
                      <path d={linePath(r => r.yieldP50)} fill="none" stroke="#10b981" strokeWidth="2.5" />
                      <path d={linePath(r => r.yieldP75)} fill="none" stroke="#06b6d4" strokeWidth="2.2" />
                      <path d={linePath(r => r.yieldP90)} fill="none" stroke="#f59e0b" strokeWidth="2.2" />
                    </svg>
                  </div>
                ) : (
                  <div className="ay-empty-chart">
                    Masukkan Kapasitas (kWp), GHI Tahunan, dan PR lebih dari 0 untuk menampilkan kurva proyeksi 25 tahun.
                  </div>
                )}
              </div>

              {/* 25-Year Table */}
              <div className="ay-card">
                <h3 className="ay-card-title">Tabel Proyeksi Tahunan (Degradasi {input.degradationPct}%/tahun)</h3>
                <div className="ay-table-wrap ay-table-scroll">
                  <table className="ay-table">
                    <thead>
                      <tr>
                        <th>Tahun ke-</th>
                        <th className="num">Faktor Kinerja</th>
                        <th className="num">Annual Yield P50 (kWh)</th>
                        <th className="num">Annual Yield P75 (kWh)</th>
                        <th className="num">Annual Yield P90 (kWh)</th>
                        <th className="num">Kumulatif P50 (kWh)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projection.rows.map(r => (
                        <tr key={r.year}>
                          <td><strong>{r.year}</strong></td>
                          <td className="num">{fmtPct2(r.performanceFactor)}</td>
                          <td className="num">{fmtInt(r.yieldP50)}</td>
                          <td className="num">{fmtInt(r.yieldP75)}</td>
                          <td className="num">{fmtInt(r.yieldP90)}</td>
                          <td className="num muted">{fmtInt(r.cumulativeP50)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="ay-total-row">
                        <td>TOTAL 25 THN</td>
                        <td className="num">{fmtPct2(projection.avgPerformanceFactor)}</td>
                        <td className="num">{fmtInt(projection.totalP50)}</td>
                        <td className="num">{fmtInt(projection.totalP75)}</td>
                        <td className="num">{fmtInt(projection.totalP90)}</td>
                        <td className="num">{fmtInt(projection.totalP50)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===== TAB 3: LOCATION COMPARISON ===== */}
          {activeTab === 'locations' && (
            <div className="ay-tab-content">
              <div className="ay-card">
                <div className="ay-chart-header">
                  <div>
                    <h3 className="ay-card-title">Perbandingan Annual Yield Antar Lokasi</h3>
                    <p className="ay-card-desc">
                      PR ({input.prPercent}%) serta ketidakpastian P75 ({fmtPct2(year1.uTotalP75)}) / P90 ({fmtPct2(year1.uTotalP90)}) terhubung otomatis ke panel utama.
                    </p>
                  </div>
                  <button className="ay-add-btn" onClick={addLocation}>+ Tambah Lokasi</button>
                </div>

                <div className="ay-table-wrap">
                  <table className="ay-table ay-loc-table">
                    <thead>
                      <tr>
                        <th>Lokasi / Proyek</th>
                        <th className="num">Link kWp</th>
                        <th className="num">Kapasitas (kWp)</th>
                        <th className="num">GHI (kWh/m²/thn)</th>
                        <th className="num">Spec. P50</th>
                        <th className="num">Spec. P75</th>
                        <th className="num">Spec. P90</th>
                        <th className="num">Annual P50 (kWh)</th>
                        <th className="num">Annual P75 (kWh)</th>
                        <th className="num">Annual P90 (kWh)</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {locationRows.map(row => (
                        <tr key={row.id}>
                          <td>
                            <input
                              className="ay-cell-input ay-cell-name"
                              value={row.name}
                              onChange={e => updateLocation(row.id, { name: e.target.value })}
                            />
                            {row.coordinates !== '-' && (
                              <div className="ay-coord-sub">{row.coordinates}</div>
                            )}
                          </td>
                          <td className="num">
                            <input
                              type="checkbox"
                              checked={row.linkToMainCapacity}
                              title="Ikuti kapasitas utama"
                              onChange={e => updateLocation(row.id, { linkToMainCapacity: e.target.checked })}
                            />
                          </td>
                          <td className="num">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="ay-cell-input ay-cell-num"
                              disabled={row.linkToMainCapacity}
                              value={
                                row.linkToMainCapacity
                                  ? row.effectiveCapacityKwp
                                  : (locDrafts[`${row.id}:capacityKwp`] ?? String(row.capacityKwp))
                              }
                              onChange={e => handleLocNumChange(row.id, 'capacityKwp', e.target.value)}
                              onBlur={() => clearLocDraft(row.id, 'capacityKwp')}
                            />
                          </td>
                          <td className="num">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="ay-cell-input ay-cell-num"
                              value={locDrafts[`${row.id}:ghiAnnual`] ?? String(row.ghiAnnual)}
                              onChange={e => handleLocNumChange(row.id, 'ghiAnnual', e.target.value)}
                              onBlur={() => clearLocDraft(row.id, 'ghiAnnual')}
                            />
                          </td>
                          <td className="num">{fmtDec1(row.specificYieldP50)}</td>
                          <td className="num muted">{fmtDec1(row.specificYieldP75)}</td>
                          <td className="num muted">{fmtDec1(row.specificYieldP90)}</td>
                          <td className="num"><strong>{fmtInt(row.annualYieldP50)}</strong></td>
                          <td className="num">{fmtInt(row.annualYieldP75)}</td>
                          <td className="num ay-val-amber">{fmtInt(row.annualYieldP90)}</td>
                          <td>
                            {locations.length > 1 && (
                              <button
                                className="ay-del-btn"
                                title="Hapus lokasi"
                                onClick={() => removeLocation(row.id)}
                              >
                                ✕
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Grouped Horizontal Bars */}
              <div className="ay-card">
                <div className="ay-chart-header">
                  <div>
                    <h3 className="ay-card-title">
                      Visualisasi Perbandingan ({locChartMetric === 'annual' ? 'Annual Yield — kWh/thn' : 'Specific Yield — kWh/kWp/thn'})
                    </h3>
                  </div>
                  <div className="ay-chart-controls">
                    <div className="ay-segmented ay-segmented-sm">
                      <button
                        className={locChartMetric === 'annual' ? 'active' : ''}
                        onClick={() => setLocChartMetric('annual')}
                      >
                        Annual (kWh)
                      </button>
                      <button
                        className={locChartMetric === 'specific' ? 'active' : ''}
                        onClick={() => setLocChartMetric('specific')}
                      >
                        Specific (kWh/kWp)
                      </button>
                    </div>
                    <div className="ay-legend">
                      <span><i className="dot dot-p50" /> P50</span>
                      <span><i className="dot dot-p75" /> P75</span>
                      <span><i className="dot dot-p90" /> P90</span>
                    </div>
                  </div>
                </div>
                <div className="ay-loc-bars">
                  {locationRows.map(row => {
                    const v50 = locChartMetric === 'annual' ? row.annualYieldP50 : row.specificYieldP50
                    const v75 = locChartMetric === 'annual' ? row.annualYieldP75 : row.specificYieldP75
                    const v90 = locChartMetric === 'annual' ? row.annualYieldP90 : row.specificYieldP90
                    const unitLabel = locChartMetric === 'annual' ? 'kWh' : 'kWh/kWp'
                    const fmtVal = locChartMetric === 'annual' ? fmtInt : fmtDec1
                    return (
                      <div key={row.id} className="ay-loc-bar-group">
                        <div className="ay-loc-bar-header">
                          <strong>{row.name}</strong>
                          <span>{fmtInt(row.effectiveCapacityKwp)} kWp · GHI {fmtDec1(row.ghiAnnual)} · P50 {fmtEnergyCompact(row.annualYieldP50)}</span>
                        </div>
                        <div className="ay-loc-bar-stack">
                          <div className="ay-mini-bar-row">
                            <span className="ay-mini-tag">P50</span>
                            <div className="ay-bar-track sm">
                              <div className="ay-bar-fill bar-p50" style={{ width: `${(v50 / maxLocVal) * 100}%` }} />
                            </div>
                            <span className="ay-mini-val">{fmtVal(v50)} {unitLabel}</span>
                          </div>
                          <div className="ay-mini-bar-row">
                            <span className="ay-mini-tag">P75</span>
                            <div className="ay-bar-track sm">
                              <div className="ay-bar-fill bar-p75" style={{ width: `${(v75 / maxLocVal) * 100}%` }} />
                            </div>
                            <span className="ay-mini-val">{fmtVal(v75)} {unitLabel}</span>
                          </div>
                          <div className="ay-mini-bar-row">
                            <span className="ay-mini-tag">P90</span>
                            <div className="ay-bar-track sm">
                              <div className="ay-bar-fill bar-p90" style={{ width: `${(v90 / maxLocVal) * 100}%` }} />
                            </div>
                            <span className="ay-mini-val">{fmtVal(v90)} {unitLabel}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
