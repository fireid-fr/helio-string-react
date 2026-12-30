import { useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  DEFAULT_ANNUAL_YIELD_INPUT,
  DEFAULT_LOCATIONS,
  calculateAnnualYield,
  calculate25YearProjection,
  calculateLocationComparison,
  type AnnualYieldInput,
  type LocationEntry,
  type UncertaintyBasis,
} from '../../engine/annualYieldCalc'
import '../../styles/annual-yield.css'

type YieldTab = 'calculator' | 'projection' | 'locations'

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

export default function AnnualYieldPage() {
  const [input, setInput] = useState<AnnualYieldInput>(DEFAULT_ANNUAL_YIELD_INPUT)
  const [locations, setLocations] = useState<LocationEntry[]>(DEFAULT_LOCATIONS)
  const [activeTab, setActiveTab] = useState<YieldTab>('calculator')
  const [showNotes, setShowNotes] = useState(false)

  const year1 = useMemo(() => calculateAnnualYield(input), [input])
  const projection = useMemo(() => calculate25YearProjection(input, 25), [input])
  const locationRows = useMemo(
    () => calculateLocationComparison(input, locations),
    [input, locations],
  )

  const updateNum = (field: keyof AnnualYieldInput, raw: string) => {
    const val = parseFloat(raw)
    setInput(prev => ({ ...prev, [field]: Number.isFinite(val) ? val : 0 }))
  }

  const setBasis = (basis: UncertaintyBasis) => {
    setInput(prev => ({ ...prev, uncertaintyBasis: basis }))
  }

  const applyPreset = (preset: 'excel' | 'tropical-80' | 'commercial' | 'utility') => {
    if (preset === 'excel') {
      setInput(DEFAULT_ANNUAL_YIELD_INPUT)
    } else if (preset === 'tropical-80') {
      setInput(prev => ({ ...prev, prPercent: 80.0 }))
    } else if (preset === 'commercial') {
      setInput({
        ...DEFAULT_ANNUAL_YIELD_INPUT,
        capacityKwp: 500,
        ghiAnnual: 1750,
        prPercent: 80.0,
      })
    } else if (preset === 'utility') {
      setInput({
        ...DEFAULT_ANNUAL_YIELD_INPUT,
        capacityKwp: 10000,
        ghiAnnual: 1850,
        prPercent: 82.0,
      })
    }
  }

  const updateLocation = (
    id: string,
    patch: Partial<LocationEntry>,
  ) => {
    setLocations(prev => prev.map(l => (l.id === id ? { ...l, ...patch } : l)))
  }

  const addLocation = () => {
    const nextIdx = locations.length + 1
    setLocations(prev => [
      ...prev,
      {
        id: `loc-${Date.now()}`,
        name: `Lokasi Baru ${nextIdx}`,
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

    // Sheet 1: Kalkulator PV
    const s1Rows = [
      ['KALKULATOR ANNUAL YIELD PV (P50, P75, P90) — BERBASIS GHI SOLARGIS'],
      [],
      ['INPUT UTAMA', 'Nilai', 'Satuan', '', 'ASUMSI & KETIDAKPASTIAN', 'Nilai', 'Catatan'],
      ['Kapasitas Terpasang', input.capacityKwp, 'kWp', '', 'Performance Ratio (PR)', `${input.prPercent}%`, 'Efektif terhadap GHI'],
      ['GHI Tahunan Solargis', input.ghiAnnual, 'kWh/m²/thn', '', 'Degradasi Tahunan', `${input.degradationPct}%`, 'Proyeksi 25 tahun'],
      ['GHI Harian Rata-rata', Number(year1.ghiDaily.toFixed(2)), 'kWh/m²/hari', '', `U_GHI (${input.uncertaintyBasis.toUpperCase()})`, `${input.uGhiPct}%`, 'Ketidakpastian satelit'],
      ['PVOUT Tahunan (P50)', Number(year1.pvoutAnnualP50.toFixed(1)), 'kWh/kWp/thn', '', `U_sim (${input.uncertaintyBasis.toUpperCase()})`, `${input.uSimPct}%`, 'Ketidakpastian simulasi'],
      ['PVOUT Harian (P50)', Number(year1.pvoutDailyP50.toFixed(2)), 'kWh/kWp/hari', '', `U_IAV (${input.uncertaintyBasis.toUpperCase()})`, `${input.uIavPct}%`, 'Variabilitas cuaca 1-thn'],
      ['', '', '', '', 'Total U_P90', fmtPct2(year1.uTotalP90), 'Metode RSS'],
      ['', '', '', '', 'Standar Deviasi (σ)', fmtPct2(year1.sigmaTotal), 'Z_90 = 1.282'],
      ['', '', '', '', 'Total U_P75', fmtPct2(year1.uTotalP75), 'Z_75 = 0.675'],
      [],
      ['Skenario', 'Probabilitas', 'Faktor Pengurang', 'Specific Yield (kWh/kWp/thn)', 'Annual Yield (kWh/thn)', 'Rata-rata Harian (kWh/hari)', 'Fungsi Penggunaan'],
      ...[year1.scenarios.p50, year1.scenarios.p75, year1.scenarios.p90].map(s => [
        s.id,
        `${s.probabilityPct}%`,
        fmtPct2(s.reductionFactor),
        Number(s.specificYield.toFixed(1)),
        Math.round(s.annualYield),
        Number(s.dailyYield.toFixed(1)),
        s.usageNote,
      ]),
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s1Rows), 'Kalkulator PV')

    // Sheet 2: Perbandingan Lokasi
    const s2Rows = [
      ['PERBANDINGAN ANNUAL YIELD ANTAR LOKASI'],
      [],
      ['Lokasi / Proyek', 'Koordinat', 'Kapasitas (kWp)', 'GHI Tahunan (kWh/m²/thn)', 'Spec. Yield P50', 'Spec. Yield P75', 'Spec. Yield P90', 'Annual Yield P50 (kWh)', 'Annual Yield P75 (kWh)', 'Annual Yield P90 (kWh)'],
      ...locationRows.map(r => [
        r.name,
        r.coordinates,
        r.effectiveCapacityKwp,
        r.ghiAnnual,
        Number(r.specificYieldP50.toFixed(1)),
        Number(r.specificYieldP75.toFixed(1)),
        Number(r.specificYieldP90.toFixed(1)),
        Math.round(r.annualYieldP50),
        Math.round(r.annualYieldP75),
        Math.round(r.annualYieldP90),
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
        fmtPct2(r.performanceFactor),
        Math.round(r.yieldP50),
        Math.round(r.yieldP75),
        Math.round(r.yieldP90),
        Math.round(r.cumulativeP50),
      ]),
      [
        'TOTAL 25 THN',
        fmtPct2(projection.avgPerformanceFactor),
        Math.round(projection.totalP50),
        Math.round(projection.totalP75),
        Math.round(projection.totalP90),
        Math.round(projection.totalP50),
      ],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s3Rows), 'Proyeksi 25 Tahun')

    XLSX.writeFile(wb, `helio-annual-yield-solargis-${Date.now()}.xlsx`)
  }

  // SVG chart helpers for Year-1 Bar Chart
  const scenarioList = [year1.scenarios.p50, year1.scenarios.p75, year1.scenarios.p90]
  const maxYear1 = Math.max(year1.scenarios.p50.annualYield, 1)

  // SVG chart helpers for 25-Year Line Chart
  const chartW = 760
  const chartH = 260
  const padL = 72
  const padR = 24
  const padT = 20
  const padB = 36
  const plotW = chartW - padL - padR
  const plotH = chartH - padT - padB

  const maxProjY = Math.max(projection.rows[0]?.yieldP50 ?? 1, 1) * 1.05
  const minProjY = Math.min(projection.rows[projection.rows.length - 1]?.yieldP90 ?? 0, maxProjY * 0.7) * 0.94
  const projSpan = Math.max(maxProjY - minProjY, 1)

  const xForYear = (yr: number) => padL + ((yr - 1) / 24) * plotW
  const yForVal = (val: number) => padT + plotH - ((val - minProjY) / projSpan) * plotH

  const linePath = (getter: (r: typeof projection.rows[number]) => number) =>
    projection.rows
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xForYear(r.year).toFixed(1)} ${yForVal(getter(r)).toFixed(1)}`)
      .join(' ')

  const maxLocYield = Math.max(...locationRows.map(r => r.annualYieldP50), 1)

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
            <h1 className="ay-title">Annual PV Yield Calculator</h1>
            <p className="ay-subtitle">Estimasi P50, P75, P90 — Berbasis GHI Solargis & Proyeksi Degradasi 25 Tahun</p>
          </div>
        </div>
        <div className="ay-header-actions">
          <div className="ay-presets">
            <button className="ay-chip-btn" onClick={() => applyPreset('excel')}>Reset Default (11.8 MWp)</button>
            <button className="ay-chip-btn" onClick={() => applyPreset('tropical-80')}>PR Tropis 80%</button>
            <button className="ay-chip-btn" onClick={() => applyPreset('commercial')}>C&I 500 kWp</button>
          </div>
          <button className="ay-export-btn" onClick={handleExportExcel}>
            📊 Export Excel (.xlsx)
          </button>
        </div>
      </header>

      {/* ===== Main Layout ===== */}
      <div className="ay-main-layout">
        {/* ---------- LEFT SIDEBAR: INPUTS ---------- */}
        <aside className="ay-sidebar">
          <div className="ay-card">
            <h3 className="ay-section-heading">1. Input Utama</h3>
            <div className="ay-field">
              <label>Kapasitas Terpasang (DC)</label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={input.capacityKwp}
                  onChange={e => updateNum('capacityKwp', e.target.value)}
                />
                <span className="ay-unit">kWp</span>
              </div>
            </div>
            <div className="ay-field">
              <label>GHI Tahunan Solargis</label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={input.ghiAnnual}
                  onChange={e => updateNum('ghiAnnual', e.target.value)}
                />
                <span className="ay-unit">kWh/m²/thn</span>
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

          <div className="ay-card">
            <h3 className="ay-section-heading">2. Asumsi & Ketidakpastian</h3>

            <div className="ay-field">
              <label>
                Performance Ratio (PR)
                <span className="ay-hint">Tropis std: 80%</span>
              </label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="100"
                  value={input.prPercent}
                  onChange={e => updateNum('prPercent', e.target.value)}
                />
                <span className="ay-unit">%</span>
              </div>
            </div>

            <div className="ay-field">
              <label>
                Degradasi Modul Tahunan
                <span className="ay-hint">Proyeksi 25 thn</span>
              </label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="5"
                  value={input.degradationPct}
                  onChange={e => updateNum('degradationPct', e.target.value)}
                />
                <span className="ay-unit">%/thn</span>
              </div>
            </div>

            <div className="ay-basis-toggle">
              <span className="ay-basis-label">Basis Input Ketidakpastian</span>
              <div className="ay-segmented">
                <button
                  className={input.uncertaintyBasis === 'p90' ? 'active' : ''}
                  onClick={() => setBasis('p90')}
                  title="Sesuai Excel Solargis v2: input U_GHI, U_sim, U_IAV sudah pada level P90"
                >
                  P90 (Excel)
                </button>
                <button
                  className={input.uncertaintyBasis === '1sigma' ? 'active' : ''}
                  onClick={() => setBasis('1sigma')}
                  title="Standar laporan bankability: input U_GHI, U_sim, U_IAV adalah 1-sigma (68%)"
                >
                  1-Sigma (σ)
                </button>
              </div>
            </div>

            <div className="ay-field">
              <label>U_GHI (Satelit Solargis)</label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="30"
                  value={input.uGhiPct}
                  onChange={e => updateNum('uGhiPct', e.target.value)}
                />
                <span className="ay-unit">%</span>
              </div>
            </div>

            <div className="ay-field">
              <label>U_sim (Simulasi PV)</label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="30"
                  value={input.uSimPct}
                  onChange={e => updateNum('uSimPct', e.target.value)}
                />
                <span className="ay-unit">%</span>
              </div>
            </div>

            <div className="ay-field">
              <label>U_IAV (Variabilitas Cuaca 1-Thn)</label>
              <div className="ay-input-wrap">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="30"
                  value={input.uIavPct}
                  onChange={e => updateNum('uIavPct', e.target.value)}
                />
                <span className="ay-unit">%</span>
              </div>
            </div>

            <div className="ay-rss-box">
              <div className="ay-auto-row">
                <span>Total U_P90 (RSS)</span>
                <strong className="ay-val-amber">{fmtPct2(year1.uTotalP90)}</strong>
              </div>
              <div className="ay-auto-row">
                <span>Standar Deviasi (σ)</span>
                <strong>{fmtPct2(year1.sigmaTotal)}</strong>
              </div>
              <div className="ay-auto-row">
                <span>Total U_P75 (Z = 0.675)</span>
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
                    const pct = (s.annualYield / maxYear1) * 100
                    const cls = s.id === 'P50' ? 'bar-p50' : s.id === 'P75' ? 'bar-p75' : 'bar-p90'
                    return (
                      <div key={s.id} className="ay-bar-row">
                        <div className="ay-bar-label">
                          <strong>{s.id}</strong>
                          <span>{s.usageNote}</span>
                        </div>
                        <div className="ay-bar-track">
                          <div className={`ay-bar-fill ${cls}`} style={{ width: `${Math.max(pct, 2)}%` }} />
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
                  <span>📘 Catatan Metodologi & Validasi Formula (Solargis / IEC 61724-1)</span>
                  <span>{showNotes ? '▲ Sembunyikan' : '▼ Lihat Detail'}</span>
                </button>
                {showNotes && (
                  <div className="ay-notes-body">
                    <ul>
                      <li><strong>Basis GHI vs POA (GTI):</strong> Rumus <code>PVOUT = GHI × PR</code> akurat untuk estimasi awal di wilayah ekuator (tilt kecil 5°–10° di mana GTI/GHI ≈ 1.00–1.03) atau ketika PR adalah <em>effective PR terhadap GHI</em>. Untuk desain detail, gunakan GTI (POA) dari PVsyst/Solargis.</li>
                      <li><strong>Basis Ketidakpastian (P90 vs 1-Sigma):</strong> Mode default <strong>P90 (Excel)</strong> mengasumsikan U_GHI, U_sim, dan U_IAV sudah pada level P90 sehingga <code>U_P90 = √(U_GHI² + U_sim² + U_IAV²)</code>, <code>σ = U_P90 / 1.282</code>, dan <code>U_P75 = σ × 0.675</code>. Jika angka dari laporan Solargis berupa <strong>1-sigma (68%)</strong>, aktifkan mode <em>1-Sigma (σ)</em> di panel kiri.</li>
                      <li><strong>Proyeksi 25 Tahun:</strong> Menggunakan degradasi majemuk <code>(1 − d)^(t−1)</code>. Total 25 tahun P90 default menjumlahkan P90 1-tahunan (konservatif); tab Proyeksi 25 Tahun juga menampilkan referensi P90 statistik multi-tahun dengan <code>U_IAV / √25</code>.</li>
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
                <div className="ay-svg-wrap">
                  <svg viewBox={`0 0 ${chartW} ${chartH}`} className="ay-line-svg">
                    {[0, 0.25, 0.5, 0.75, 1].map(frac => {
                      const val = minProjY + frac * projSpan
                      const y = yForVal(val)
                      return (
                        <g key={frac}>
                          <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="rgba(255,255,255,0.07)" />
                          <text x={padL - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="10">
                            {val >= 1e6 ? `${(val / 1e6).toFixed(1)}M` : `${Math.round(val / 1e3)}k`}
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
                      PR ({input.prPercent}%) dan ketidakpastian P75 ({fmtPct2(year1.uTotalP75)}) / P90 ({fmtPct2(year1.uTotalP90)}) terhubung otomatis ke panel utama.
                    </p>
                  </div>
                  <button className="ay-add-btn" onClick={addLocation}>+ Tambah Lokasi</button>
                </div>

                <div className="ay-table-wrap">
                  <table className="ay-table ay-loc-table">
                    <thead>
                      <tr>
                        <th>Lokasi / Proyek</th>
                        <th>Koordinat</th>
                        <th className="num">Link kWp</th>
                        <th className="num">Kapasitas (kWp)</th>
                        <th className="num">GHI (kWh/m²/thn)</th>
                        <th className="num">Spec. P50</th>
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
                          </td>
                          <td>
                            <input
                              className="ay-cell-input ay-cell-coord"
                              value={row.coordinates}
                              onChange={e => updateLocation(row.id, { coordinates: e.target.value })}
                            />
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
                              className="ay-cell-input ay-cell-num"
                              disabled={row.linkToMainCapacity}
                              value={row.effectiveCapacityKwp}
                              onChange={e => updateLocation(row.id, { capacityKwp: parseFloat(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="num">
                            <input
                              type="number"
                              step="0.1"
                              className="ay-cell-input ay-cell-num"
                              value={row.ghiAnnual}
                              onChange={e => updateLocation(row.id, { ghiAnnual: parseFloat(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="num">{fmtDec1(row.specificYieldP50)}</td>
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
                  <h3 className="ay-card-title">Visualisasi Perbandingan Annual Yield (P50 / P75 / P90)</h3>
                  <div className="ay-legend">
                    <span><i className="dot dot-p50" /> P50</span>
                    <span><i className="dot dot-p75" /> P75</span>
                    <span><i className="dot dot-p90" /> P90</span>
                  </div>
                </div>
                <div className="ay-loc-bars">
                  {locationRows.map(row => (
                    <div key={row.id} className="ay-loc-bar-group">
                      <div className="ay-loc-bar-header">
                        <strong>{row.name}</strong>
                        <span>{fmtInt(row.effectiveCapacityKwp)} kWp · GHI {fmtDec1(row.ghiAnnual)} · P50 {fmtEnergyCompact(row.annualYieldP50)}</span>
                      </div>
                      <div className="ay-loc-bar-stack">
                        <div className="ay-mini-bar-row">
                          <span className="ay-mini-tag">P50</span>
                          <div className="ay-bar-track sm">
                            <div className="ay-bar-fill bar-p50" style={{ width: `${(row.annualYieldP50 / maxLocYield) * 100}%` }} />
                          </div>
                          <span className="ay-mini-val">{fmtInt(row.annualYieldP50)} kWh</span>
                        </div>
                        <div className="ay-mini-bar-row">
                          <span className="ay-mini-tag">P75</span>
                          <div className="ay-bar-track sm">
                            <div className="ay-bar-fill bar-p75" style={{ width: `${(row.annualYieldP75 / maxLocYield) * 100}%` }} />
                          </div>
                          <span className="ay-mini-val">{fmtInt(row.annualYieldP75)} kWh</span>
                        </div>
                        <div className="ay-mini-bar-row">
                          <span className="ay-mini-tag">P90</span>
                          <div className="ay-bar-track sm">
                            <div className="ay-bar-fill bar-p90" style={{ width: `${(row.annualYieldP90 / maxLocYield) * 100}%` }} />
                          </div>
                          <span className="ay-mini-val">{fmtInt(row.annualYieldP90)} kWh</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
