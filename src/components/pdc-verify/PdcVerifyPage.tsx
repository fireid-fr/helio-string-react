import { useState } from 'react'
import { modulePresets } from '../../presets/modules'
import type { ModuleSpec } from '../../engine/types'
import '../../styles/pdc-verify.css'

const PDC_CONST = { a: 0.206, b: 0.0243, c: -7.27e-6 }

interface MpptInput {
  id: number
  ns: number
  str: number
  pdcTerukur: number
}

function calcEstTc(g: number, ta: number) {
  return PDC_CONST.a + PDC_CONST.b * g + PDC_CONST.c * g * g + ta
}

function calcAdjPdc(designWp: number, tc: number, g: number, gamma: number) {
  const gammaDec = gamma / 100
  return designWp * (1 + gammaDec * (tc - 25)) * (g / 1000)
}

const MODULE_KEYS = Object.keys(modulePresets)
const MAX_MPPT = 20

export default function PdcVerifyPage() {
  const [modKey, setModKey] = useState<string>('trina-620')
  const [irradiance, setIrradiance] = useState(0)
  const [ambientTemp, setAmbientTemp] = useState(0)
  const [mpptList, setMpptList] = useState<MpptInput[]>([])
  const [nextId, setNextId] = useState(1)

  const mod: ModuleSpec = modulePresets[modKey]
  const gamma = mod.tcPmp

  const updateMppt = (id: number, field: keyof MpptInput, value: number) => {
    setMpptList(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r))
  }

  const addMppt = () => {
    if (mpptList.length >= MAX_MPPT) return
    setMpptList(prev => [...prev, { id: nextId, ns: 0, str: 0, pdcTerukur: 0 }])
    setNextId(n => n + 1)
  }

  const removeMppt = (id: number) => {
    setMpptList(prev => prev.filter(r => r.id !== id))
  }

  const resetExample = () => {
    setMpptList([
      { id: 1, ns: 18, str: 4, pdcTerukur: 18192 },
      { id: 2, ns: 18, str: 4, pdcTerukur: 17411 },
      { id: 3, ns: 18, str: 2, pdcTerukur: 8889 },
      { id: 4, ns: 17, str: 1, pdcTerukur: 4686 },
    ])
    setNextId(5)
    setIrradiance(431)
    setAmbientTemp(37)
    setModKey('trina-620')
  }

  const clearAll = () => {
    setMpptList([])
    setNextId(1)
  }

  const tc = calcEstTc(irradiance, ambientTemp)
  const totalDesignWp = mpptList.reduce((s, r) => s + r.ns * r.str * mod.pmp, 0)
  const totalMeasured = mpptList.reduce((s, r) => s + r.pdcTerukur, 0)

  const validRows = mpptList.filter(r => r.pdcTerukur > 0 && r.ns * r.str > 0)
  const avgDiff = validRows.length > 0
    ? validRows.reduce((s, r) => {
        const dWp = r.ns * r.str * mod.pmp
        const adj = calcAdjPdc(dWp, tc, irradiance, gamma)
        return s + ((r.pdcTerukur - adj) / adj)
      }, 0) / validRows.length * 100
    : 0

  return (
    <div className="pdc-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ===== Header ===== */}
      <header className="pdc-header">
        <div className="pdc-header-left">
          <div className="pdc-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div>
            <h1 className="pdc-title">PDC Verification</h1>
            <p className="pdc-subtitle">Verifikasi Performa DC String — Adjusted PDC vs PDC Terukur</p>
          </div>
        </div>
        <div className="pdc-header-badge">PDC Base Formula</div>
      </header>

      {/* ===== Main Layout: Input + Result ===== */}
      <div className="pdc-main-layout">

        {/* ---------- LEFT: Input Panel ---------- */}
        <aside className="pdc-input-panel">
          <h3 className="pdc-panel-title">Input Parameters</h3>

          {/* PV Module */}
          <div className="pdc-input-row">
            <span className="pdc-param-label">PV Module</span>
            <div className="pdc-input-group pdc-input-group-full">
              <select
                className="pdc-select"
                value={modKey}
                onChange={e => setModKey(e.target.value)}
              >
                {MODULE_KEYS.map(k => (
                  <option key={k} value={k}>
                    {modulePresets[k].manufacturer} {modulePresets[k].name} ({modulePresets[k].pmp}W)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Module info row */}
          <div className="pdc-input-row pdc-input-row-info">
            <span className="pdc-param-label">Module</span>
            <div className="pdc-input-group">
              <span className="pdc-info-tag">{mod.pmp}Wp · γ {gamma.toFixed(3)}%/°C · NOCT {mod.noct}°C</span>
            </div>
          </div>

          {/* Irradiance */}
          <div className="pdc-input-row">
            <span className="pdc-param-label">Irradiance</span>
            <div className="pdc-input-group">
              <input
                type="number"
                className="pdc-num-input"
                min={0} max={1400} step={1}
                value={irradiance || ''}
                placeholder="0"
                onChange={e => setIrradiance(Math.max(0, Number(e.target.value)))}
              />
              <span className="pdc-unit-label">W/m²</span>
            </div>
          </div>

          {/* Ambient Temp */}
          <div className="pdc-input-row">
            <span className="pdc-param-label">Ambient Temp</span>
            <div className="pdc-input-group">
              <input
                type="number"
                className="pdc-num-input"
                min={-20} max={60} step={0.1}
                value={ambientTemp || ''}
                placeholder="0"
                onChange={e => setAmbientTemp(Number(e.target.value))}
              />
              <span className="pdc-unit-label">°C</span>
            </div>
          </div>

          {/* Est Cell Temp (derived) */}
          <div className="pdc-input-row pdc-input-row-info">
            <span className="pdc-param-label">Est Tc</span>
            <div className="pdc-input-group">
              <span className="pdc-info-tag">{irradiance > 0 ? `${tc.toFixed(2)}°C` : '—'}</span>
              <span className="pdc-formula-hint">a+bG+cG²+Ta</span>
            </div>
          </div>

          {/* Spacer + Section title */}
          <div className="pdc-mppt-section-title">
            <span>MPPT Strings</span>
            <button className="pdc-btn-sm pdc-btn-add" onClick={addMppt} disabled={mpptList.length >= MAX_MPPT}>
              + Add MPPT
            </button>
          </div>

          {/* MPPT List */}
          <div className="pdc-mppt-list">
            {mpptList.length === 0 && (
              <div className="pdc-mppt-empty">
                Belum ada MPPT. Klik <strong>"+ Add MPPT"</strong> untuk mulai.
              </div>
            )}
            {mpptList.map((m, idx) => (
              <div key={m.id} className="pdc-mppt-card">
                <div className="pdc-mppt-card-header">
                  <span className="pdc-mppt-label">MPPT {idx + 1}</span>
                  <button className="pdc-btn-remove" onClick={() => removeMppt(m.id)} title="Remove">✕</button>
                </div>
                <div className="pdc-mppt-card-inputs">
                  <div className="pdc-mppt-field">
                    <span className="pdc-mppt-field-label">Ns</span>
                    <input
                      type="number"
                      className="pdc-num-input pdc-num-input-sm"
                      value={m.ns || ''}
                      placeholder="0"
                      onChange={e => updateMppt(m.id, 'ns', Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <div className="pdc-mppt-field">
                    <span className="pdc-mppt-field-label">Str</span>
                    <input
                      type="number"
                      className="pdc-num-input pdc-num-input-sm"
                      value={m.str || ''}
                      placeholder="0"
                      onChange={e => updateMppt(m.id, 'str', Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <div className="pdc-mppt-field pdc-mppt-field-wide">
                    <span className="pdc-mppt-field-label">PDC Terukur</span>
                    <div className="pdc-field-input-row">
                      <input
                        type="number"
                        className="pdc-num-input pdc-num-input-sm"
                        min={0}
                        value={m.pdcTerukur || ''}
                        placeholder="0"
                        onChange={e => updateMppt(m.id, 'pdcTerukur', Number(e.target.value))}
                      />
                      <span className="pdc-unit-label">W</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* ---------- RIGHT: Result Panel ---------- */}
        <main className="pdc-result-panel">
          {mpptList.length === 0 ? (
            <div className="pdc-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" opacity="0.3">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              <p>Tambahkan MPPT untuk melihat hasil verifikasi</p>
              <button className="pdc-btn pdc-btn-primary" onClick={addMppt}>+ Add MPPT</button>
            </div>
          ) : (
            <>
              {/* Summary KPI Cards */}
              <div className="pdc-kpi-grid">
                <div className="pdc-kpi-card">
                  <div className="pdc-kpi-label">Total Design Wp</div>
                  <div className="pdc-kpi-value">{totalDesignWp.toLocaleString('en')} <span className="pdc-kpi-unit">Wp</span></div>
                  <div className="pdc-kpi-sub">{mod.pmp}W × {mpptList.reduce((s, r) => s + r.ns * r.str, 0)} modules</div>
                </div>
                <div className="pdc-kpi-card pdc-kpi-primary">
                  <div className="pdc-kpi-label">Total PDC Terukur</div>
                  <div className="pdc-kpi-value">{totalMeasured.toLocaleString('en')} <span className="pdc-kpi-unit">W</span></div>
                  <div className="pdc-kpi-sub">{(totalMeasured / 1000).toFixed(2)} kW</div>
                </div>
                <div className="pdc-kpi-card">
                  <div className="pdc-kpi-label">Avg % Diff</div>
                  {(() => {
                    const cls = Math.abs(avgDiff) > 5 ? 'pdc-diff-bad' : Math.abs(avgDiff) > 2 ? 'pdc-diff-warn' : 'pdc-diff-good'
                    const sign = avgDiff >= 0 ? '+' : ''
                    return <div className={`pdc-kpi-value ${cls}`}>{sign}{avgDiff.toFixed(2)}%</div>
                  })()}
                  <div className="pdc-kpi-sub">{validRows.length} of {mpptList.length} valid</div>
                </div>
                <div className="pdc-kpi-card">
                  <div className="pdc-kpi-label">Active MPPTs</div>
                  <div className="pdc-kpi-value">{mpptList.filter(r => r.ns * r.str > 0).length}<span className="pdc-kpi-unit">/{mpptList.length}</span></div>
                  <div className="pdc-kpi-sub">Est Tc: {irradiance > 0 ? `${tc.toFixed(1)}°C` : '—'}</div>
                </div>
              </div>

              {/* Per-MPPT Results Table */}
              <section className="pdc-results-table-section">
                <h3 className="pdc-results-title">Per-MPPT Results</h3>
                <div className="pdc-table-wrap">
                  <table className="pdc-table">
                    <thead>
                      <tr>
                        <th>MPPT</th>
                        <th>Mod</th>
                        <th>Design Wp</th>
                        <th>Adj PDC</th>
                        <th>PDC Terukur</th>
                        <th>% Diff</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mpptList.map((m, idx) => {
                        const modules = m.ns * m.str
                        const designWp = modules * mod.pmp
                        const adjPdc = calcAdjPdc(designWp, tc, irradiance, gamma)
                        const diff = m.pdcTerukur > 0 && adjPdc > 0
                          ? ((m.pdcTerukur - adjPdc) / adjPdc) * 100
                          : 0
                        const diffStr = diff !== 0
                          ? (diff >= 0 ? '+' : '') + diff.toFixed(2) + '%'
                          : '—'
                        let diffCls = ''
                        if (diff !== 0) {
                          diffCls = Math.abs(diff) > 5 ? 'pdc-diff-bad' : Math.abs(diff) > 2 ? 'pdc-diff-warn' : 'pdc-diff-good'
                        }
                        return (
                          <tr key={m.id}>
                            <td><span className="pdc-td-mppt">MPPT {idx + 1}</span></td>
                            <td className="pdc-td-num">{modules}</td>
                            <td className="pdc-td-num">{designWp.toLocaleString('en')}</td>
                            <td className="pdc-td-num">{adjPdc.toFixed(0)}</td>
                            <td className="pdc-td-num">{m.pdcTerukur > 0 ? m.pdcTerukur.toLocaleString('en') : '—'}</td>
                            <td className={`pdc-td-num ${diffCls}`}>{diffStr}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Formula Note */}
              <div className="pdc-formula-note">
                <strong>Formula:</strong> Tc = {PDC_CONST.a} + {PDC_CONST.b}×G + ({PDC_CONST.c})×G² + Ta &nbsp;·&nbsp;
                PDC<sub>adj</sub> = DesignWp × (1 + γ×(Tc−25)) × G/1000
              </div>
            </>
          )}

          {/* Action buttons in result panel */}
          <div className="pdc-result-actions">
            <button className="pdc-btn pdc-btn-secondary" onClick={resetExample}>↻ Load Example</button>
            <button className="pdc-btn pdc-btn-danger" onClick={clearAll}>✕ Clear All</button>
          </div>
        </main>
      </div>
    </div>
  )
}
