import { useState, useMemo } from 'react'
import '../../styles/stringSizing.css'
import { modulePresets } from '../../presets/modules'
import { inverterPresets } from '../../presets/inverters'
import { ModuleSpec, InverterSpec } from '../../engine/types'
import {
  calculateStringSizing, StringSizingInput, TempMethod
} from '../../engine/stringSizingCalc'

/* ==================== Helpers ==================== */

const nf = (n: number, d = 0): string => n.toFixed(d)

const MODULE_KEYS = Object.keys(modulePresets)
const INVERTER_KEYS = Object.keys(inverterPresets)

/* ==================== Main Component ==================== */

export default function StringSizingPage() {
  // Module & Inverter selection
  const [modKey, setModKey] = useState('jinko-575')
  const [invKey, setInvKey] = useState('huawei-115k')
  const module: ModuleSpec = modulePresets[modKey]
  const inverter: InverterSpec = inverterPresets[invKey]

  // Temperature inputs (Indonesian tropical/highland baseline)
  const [tempMethod, setTempMethod] = useState<TempMethod>('noct')
  const [ambMin, setAmbMin] = useState(15)
  const [ambMax, setAmbMax] = useState(35)
  const [manualHot, setManualHot] = useState(70)
  const [manualCold, setManualCold] = useState(15)

  // Draft states untuk free typing
  const [draftAmbMin, setDraftAmbMin] = useState<string | undefined>(undefined)
  const [draftAmbMax, setDraftAmbMax] = useState<string | undefined>(undefined)
  const [draftManualHot, setDraftManualHot] = useState<string | undefined>(undefined)
  const [draftManualCold, setDraftManualCold] = useState<string | undefined>(undefined)

  // Build input & calculate
  const input: StringSizingInput = useMemo(() => ({
    module,
    inverter,
    tempMethod,
    tempAmbientMin: ambMin,
    tempAmbientMax: ambMax,
    manualTcHot: manualHot,
    manualTcCold: manualCold,
  }), [module, inverter, tempMethod, ambMin, ambMax, manualHot, manualCold])

  const result = useMemo(() => calculateStringSizing(input), [input])

  // Untuk draft state helper
  const setDraft = (setter: (v: string | undefined) => void, setReal: (v: number) => void, min: number, max: number) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setter(raw)
      const num = parseFloat(raw)
      if (raw !== '' && !isNaN(num)) {
        setReal(Math.min(max, Math.max(min, num)))
      }
    }

  return (
    <div className="ss-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ============ Header ============ */}
      <header className="ss-header">
        <div className="ss-header-left">
          <div className="ss-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
              <path d="M6 4h4l-2 3h4l-2 4" />
            </svg>
          </div>
          <div>
            <h1 className="ss-title">String Sizing Quick Check</h1>
            <p className="ss-subtitle">Modul + Inverter + Suhu → Range Ns Valid</p>
          </div>
        </div>
        <div className={`ss-status-badge ss-badge-${result.status}`}>
          {result.status === 'ok' ? '✓ OK' : result.status === 'warning' ? '⚠ Caution' : '✕ Fail'}
        </div>
      </header>

      {/* ============ Main Layout ============ */}
      <div className="ss-main-layout">

        {/* -------- Input Panel -------- */}
        <aside className="ss-input-panel">
          <h3 className="ss-panel-title">Selection</h3>

          {/* Module */}
          <div className="ss-input-row">
            <span className="ss-param-label">Module</span>
            <select
              className="ss-select"
              value={modKey}
              onChange={e => setModKey(e.target.value)}
            >
              {MODULE_KEYS.map(k => (
                <option key={k} value={k}>{modulePresets[k].manufacturer} {modulePresets[k].name}</option>
              ))}
            </select>
          </div>

          {/* Inverter */}
          <div className="ss-input-row">
            <span className="ss-param-label">Inverter</span>
            <select
              className="ss-select"
              value={invKey}
              onChange={e => setInvKey(e.target.value)}
            >
              {INVERTER_KEYS.map(k => (
                <option key={k} value={k}>{inverterPresets[k].manufacturer} {inverterPresets[k].name}</option>
              ))}
            </select>
          </div>

          {/* Divider */}
          <div className="ss-divider" />

          <h3 className="ss-panel-title" style={{ marginTop: 0 }}>Temperature</h3>

          {/* Temp Method Toggle */}
          <div className="ss-input-row">
            <span className="ss-param-label">Method</span>
            <div className="ss-toggle-group">
              <button
                className={`ss-toggle-btn ${tempMethod === 'noct' ? 'active' : ''}`}
                onClick={() => setTempMethod('noct')}
              >NOCT</button>
              <button
                className={`ss-toggle-btn ${tempMethod === 'stc' ? 'active' : ''}`}
                onClick={() => setTempMethod('stc')}
              >STC</button>
              <button
                className={`ss-toggle-btn ${tempMethod === 'manual' ? 'active' : ''}`}
                onClick={() => setTempMethod('manual')}
              >Manual</button>
            </div>
          </div>

          {tempMethod === 'noct' ? (
            <>
              <div className="ss-input-row">
                <span className="ss-param-label">T amb min</span>
                <div className="ss-input-group">
                  <input
                    type="number" className="ss-num-input"
                    min={-50} max={50} step={1}
                    value={draftAmbMin !== undefined ? draftAmbMin : (ambMin || '')}
                    placeholder="0"
                    onChange={setDraft(setDraftAmbMin, setAmbMin, -50, 50)}
                    onBlur={() => setDraftAmbMin(undefined)}
                  />
                  <span className="ss-unit-label">°C</span>
                </div>
              </div>
              <div className="ss-input-row">
                <span className="ss-param-label">T amb max</span>
                <div className="ss-input-group">
                  <input
                    type="number" className="ss-num-input"
                    min={-50} max={70} step={1}
                    value={draftAmbMax !== undefined ? draftAmbMax : (ambMax || '')}
                    placeholder="0"
                    onChange={setDraft(setDraftAmbMax, setAmbMax, -50, 70)}
                    onBlur={() => setDraftAmbMax(undefined)}
                  />
                  <span className="ss-unit-label">°C</span>
                </div>
              </div>
            </>
          ) : tempMethod === 'stc' ? (
            <div className="ss-stc-info">
              <div className="ss-stc-card">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
                <span>Standard Test Conditions (STC)</span>
              </div>
              <div className="ss-stc-details">
                <div className="ss-stc-detail-item">
                  <span className="ss-dim">Cell Temperature</span>
                  <span className="ss-stc-val">25 °C</span>
                </div>
                <div className="ss-stc-detail-item">
                  <span className="ss-dim">Irradiance</span>
                  <span className="ss-stc-val">1000 W/m²</span>
                </div>
                <div className="ss-stc-detail-item">
                  <span className="ss-dim">Module values used</span>
                  <span className="ss-stc-val">STC rated (Vmp, Voc as per datasheet)</span>
                </div>
              </div>
              <p className="ss-stc-note">
                Temperature compensation is skipped. Ns range is calculated directly from module STC ratings.
                Use NOCT or Manual for real-world temperature-adjusted sizing.
              </p>
            </div>
          ) : (
            <>
              <div className="ss-input-row">
                <span className="ss-param-label">T cell hot</span>
                <div className="ss-input-group">
                  <input
                    type="number" className="ss-num-input"
                    min={0} max={100} step={1}
                    value={draftManualHot !== undefined ? draftManualHot : (manualHot || '')}
                    placeholder="0"
                    onChange={setDraft(setDraftManualHot, setManualHot, 0, 100)}
                    onBlur={() => setDraftManualHot(undefined)}
                  />
                  <span className="ss-unit-label">°C</span>
                </div>
              </div>
              <div className="ss-input-row">
                <span className="ss-param-label">T cell cold</span>
                <div className="ss-input-group">
                  <input
                    type="number" className="ss-num-input"
                    min={-50} max={50} step={1}
                    value={draftManualCold !== undefined ? draftManualCold : (manualCold || '')}
                    placeholder="0"
                    onChange={setDraft(setDraftManualCold, setManualCold, -50, 50)}
                    onBlur={() => setDraftManualCold(undefined)}
                  />
                  <span className="ss-unit-label">°C</span>
                </div>
              </div>
            </>
          )}

          {/* Quick module & inverter info */}
          <div className="ss-ref-box">
            <div className="ss-ref-item">
              <span className="ss-ref-lbl">Modul</span>
              <span className="ss-ref-val">{module.pmp}W · Voc {module.voc}V · Vmp {module.vmp}V</span>
            </div>
            <div className="ss-ref-item">
              <span className="ss-ref-lbl">Inverter</span>
              <span className="ss-ref-val">{inverter.acPwr}kW · MPPT {inverter.minVmppt}–{inverter.maxVmppt}V · max {inverter.maxVdc}V</span>
            </div>
          </div>
        </aside>

        {/* -------- Results Panel -------- */}
        <main className="ss-result-panel">

          {/* Summary */}
          <div className={`ss-summary ss-summary-${result.status}`}>
            {result.summary}
          </div>

          {/* KPI Grid */}
          <div className="ss-kpi-grid">
            <div className="ss-kpi-card">
              <div className="ss-kpi-label">Cell Temp Hot</div>
              <div className="ss-kpi-value">{nf(result.cellTempHot)} <span className="ss-kpi-unit">°C</span></div>
              <div className="ss-kpi-sub">{tempMethod === 'noct' ? `NOCT ${module.noct}°C` : 'Manual input'}</div>
            </div>
            <div className="ss-kpi-card">
              <div className="ss-kpi-label">Cell Temp Cold</div>
              <div className="ss-kpi-value">{nf(result.cellTempCold)} <span className="ss-kpi-unit">°C</span></div>
              <div className="ss-kpi-sub">Ambient {tempMethod === 'noct' ? 'min' : 'cold'} temp</div>
            </div>
            <div className="ss-kpi-card ss-kpi-primary">
              <div className="ss-kpi-label">Min Ns</div>
              <div className="ss-kpi-value">{result.minNs}</div>
              <div className="ss-kpi-sub">Vmp_hot ≥ {inverter.minVmppt}V</div>
            </div>
            <div className="ss-kpi-card ss-kpi-primary">
              <div className="ss-kpi-label">Max Ns</div>
              <div className="ss-kpi-value">{result.maxNs}</div>
              <div className="ss-kpi-sub">Voc_cold ≤ {inverter.maxVdc}V</div>
            </div>
          </div>

          {/* Module compensated values */}
          <div className="ss-comp-card">
            <h4>Temperature-Compensated Module Values</h4>
            <div className="ss-comp-grid">
              <div><span className="ss-dim">Voc @ {nf(result.cellTempCold)}°C</span> <strong>{nf(result.vocModCold, 2)}V</strong></div>
              <div><span className="ss-dim">Vmp @ {nf(result.cellTempHot)}°C</span> <strong>{nf(result.vmpModHot, 2)}V</strong></div>
              <div><span className="ss-dim">Vmp @ {nf(result.cellTempCold)}°C</span> <strong>{nf(result.vmpModCold, 2)}V</strong></div>
              <div><span className="ss-dim">NS range</span> <strong>{result.minNs}–{result.maxNs}</strong></div>
            </div>
          </div>

          {/* Ns Options Table */}
          <div className="ss-table-card">
            <h4>String Size (Ns) Options</h4>
            <div className="ss-table-scroll">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>Ns</th>
                    <th>Voc @ cold (≤ Max Vdc)</th>
                    <th>Vmp @ cold (≤ Max MPPT)</th>
                    <th>Vmp @ hot (≥ Min MPPT)</th>
                    <th>String Pmp</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.nsOptions.map(opt => (
                    <tr
                      key={opt.ns}
                      className={`ss-table-row ${opt.ns === result.bestNs ? 'ss-row-best' : ''} ${!opt.ok ? 'ss-row-fail' : ''}`}
                    >
                      <td className="ss-cell-ns">{opt.ns}</td>
                      <td className={opt.okVoc ? 'ss-cell-ok' : 'ss-cell-fail'}>
                        {nf(opt.vocCold, 0)}V
                        {!opt.okVoc && <span className="ss-over-icon">⚠</span>}
                      </td>
                      <td
                        className={opt.okVmpMax ? 'ss-cell-ok' : 'ss-cell-fail'}
                        title={!opt.okVmpMax ? `Vmp cold ${nf(opt.vmpCold, 0)}V > MPPT max ${inverter.maxVmppt}V` : undefined}
                      >
                        {nf(opt.vmpCold, 0)}V
                        {!opt.okVmpMax && <span className="ss-over-icon">⚠</span>}
                      </td>
                      <td className={opt.okVmp ? 'ss-cell-ok' : 'ss-cell-fail'}>
                        {nf(opt.vmpHot, 0)}V
                        {!opt.okVmp && <span className="ss-over-icon">⚠</span>}
                      </td>
                      <td>{(opt.powerW / 1000).toFixed(2)} kW</td>
                      <td>
                        {opt.ok
                          ? <span className="ss-badge-ok">✓</span>
                          : <span className="ss-badge-fail" title={opt.issue}>✕</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          <div className="ss-notes">
            <strong>Notes:</strong>
            <ul>
              <li>Voc @ cold = nilai terendah suhu (tegangan tertinggi) — tidak boleh melebihi <strong>{inverter.maxVdc}V</strong> (inverter max Vdc)</li>
              <li>Vmp @ hot = nilai tertinggi suhu (tegangan terendah) — tidak boleh di bawah <strong>{inverter.minVmppt}V</strong> (MPPT min)</li>
              <li>Baris <span className="ss-badge-ok" style={{padding: '0 6px'}}>✓</span> = valid, <span className="ss-badge-fail" style={{padding: '0 6px'}}>✕</span> = tidak valid</li>
              <li>Rekomendasi Ns = <strong>{result.bestNs}</strong> (tengah range valid, bias atas untuk efisiensi lebih baik)</li>
            </ul>
          </div>

        </main>
      </div>
    </div>
  )
}
