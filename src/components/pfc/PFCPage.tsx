import { useState, useMemo } from 'react'
import '../../styles/pfc.css'
import { calculatePFC, PFCInput, STANDARD_BANK_SIZES, PF_MULTIPLIER_TABLE } from '../../engine/pfcCalc'

/* ==================== Helpers ==================== */

const nf = (n: number, d = 2): string => n.toFixed(d)

const INITIAL_PF_KEYS = Object.keys(PF_MULTIPLIER_TABLE).map(Number).sort((a, b) => a - b)
const TARGET_PF_KEYS = [0.80, 0.85, 0.90, 0.91, 0.92, 0.93, 0.94, 0.95, 0.96, 0.97, 0.98, 0.99, 1.00]

/* ==================== Default Input ==================== */

const DEFAULT_INPUT: PFCInput = {
  powerKw: 0,
  currentPF: 0,
  targetPF: 0,
  voltage: 0,
  phases: 3,
}

const EXAMPLE_INPUT: PFCInput = {
  powerKw: 100,
  currentPF: 0.75,
  targetPF: 0.95,
  voltage: 400,
  phases: 3,
}

/* ==================== Sub-components ==================== */

function StatusDot({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className={`pfc-dot ${ok ? 'pfc-dot-ok' : 'pfc-dot-warn'}`}>
      {ok ? '✓' : '⚠'} {text}
    </span>
  )
}

/* ==================== Main Component ==================== */

export default function PFCPage() {
  const [input, setInput] = useState<PFCInput>(DEFAULT_INPUT)
  const [showTable, setShowTable] = useState(false)

  // Draft states — sama seperti MPPT Ns/Str: undefined = no draft, '' = user kosongkan field
  const [draftPower, setDraftPower] = useState<string | undefined>(undefined)
  const [draftPF1, setDraftPF1] = useState<string | undefined>(undefined)
  const [draftPF2, setDraftPF2] = useState<string | undefined>(undefined)
  const [draftVoltage, setDraftVoltage] = useState<string | undefined>(undefined)

  const result = useMemo(() => calculatePFC(input), [input])

  const set = <K extends keyof PFCInput>(key: K, value: PFCInput[K]) => {
    setInput(prev => ({ ...prev, [key]: value }))
  }

  const clearDrafts = () => {
    setDraftPower(undefined)
    setDraftPF1(undefined)
    setDraftPF2(undefined)
    setDraftVoltage(undefined)
  }

  const handleLoadExample = () => {
    clearDrafts()
    setInput(EXAMPLE_INPUT)
  }

  const handleClear = () => {
    clearDrafts()
    setInput(DEFAULT_INPUT)
  }

  // Validation
  const pfValid = input.targetPF > input.currentPF
  const showPfError = (input.currentPF > 0 || input.targetPF > 0) && !pfValid
  const pfMessage = !pfValid ? 'Target PF harus lebih besar dari Current PF' : ''
  const isOvercorrected = result.isReady && result.actualCorrectedPF > 0.99

  return (
    <div className="pfc-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ============ Header ============ */}
      <header className="pfc-header">
        <div className="pfc-header-left">
          <div className="pfc-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          </div>
          <div>
            <h1 className="pfc-title">Power Factor Correction</h1>
            <p className="pfc-subtitle">Capacitor Bank Sizing · IEEE 1036 · IEC 60871-1</p>
          </div>
        </div>
        <div className="pfc-header-actions">
          <button
            type="button"
            className="pfc-action-btn pfc-action-example"
            onClick={handleLoadExample}
            title="Load 100 kW, PF 0.75 → 0.95, 400 V, 3~ example"
          >
            ↻ Load Example
          </button>
          <button
            type="button"
            className="pfc-action-btn"
            onClick={handleClear}
            title="Clear all inputs"
          >
            ✕ Clear
          </button>
          <div className="pfc-header-badge">
            PFC Calculator v1
          </div>
        </div>
      </header>

      {/* ============ Main Layout ============ */}
      <div className="pfc-main-layout">

        {/* -------- LEFT: Input Panel (MPPT-style) -------- */}
        <aside className="pfc-input-panel">
          <h3 className="pfc-panel-title">Input Parameters</h3>

          {/* Load Power — draft state */}
          <div className="pfc-input-row">
            <span className="pfc-param-label">Power</span>
            <div className="pfc-input-group">
              <input
                type="number"
                className="pfc-num-input"
                min={0.1} max={100000} step={1}
                value={draftPower !== undefined ? draftPower : (input.powerKw || '')}
                placeholder="0"
                onChange={e => {
                  const raw = e.target.value
                  setDraftPower(raw)
                  const num = parseFloat(raw)
                  if (raw !== '' && !isNaN(num)) {
                    set('powerKw', Math.max(0.1, num))
                  }
                }}
                onBlur={() => setDraftPower(undefined)}
              />
              <span className="pfc-unit-label">kW</span>
            </div>
          </div>

          {/* Current PF — draft state */}
          <div className="pfc-input-row">
            <span className="pfc-param-label">PF₁</span>
            <div className="pfc-input-group">
              <input
                type="number"
                className="pfc-num-input"
                min={0.40} max={0.99} step={0.01}
                value={draftPF1 !== undefined ? draftPF1 : (input.currentPF || '')}
                placeholder="0"
                onChange={e => {
                  const raw = e.target.value
                  setDraftPF1(raw)
                  const num = parseFloat(raw)
                  if (raw !== '' && !isNaN(num)) {
                    const v = Math.min(0.99, Math.max(0.40, num))
                    set('currentPF', v)
                    if (v >= input.targetPF) {
                      set('targetPF', Math.min(1.0, v + 0.05))
                    }
                  }
                }}
                onBlur={() => setDraftPF1(undefined)}
              />
              <span className="pfc-unit-label">cur</span>
            </div>
          </div>

          {/* Target PF — draft state */}
          <div className="pfc-input-row">
            <span className="pfc-param-label">PF₂</span>
            <div className="pfc-input-group">
              <input
                type="number"
                className="pfc-num-input"
                min={0.80} max={1.00} step={0.01}
                value={draftPF2 !== undefined ? draftPF2 : (input.targetPF || '')}
                placeholder="0"
                onChange={e => {
                  const raw = e.target.value
                  setDraftPF2(raw)
                  const num = parseFloat(raw)
                  if (raw !== '' && !isNaN(num)) {
                    const v = Math.min(1.00, Math.max(0.80, num))
                    if (v > input.currentPF) {
                      set('targetPF', v)
                    }
                  }
                }}
                onBlur={() => setDraftPF2(undefined)}
              />
              <span className="pfc-unit-label">tgt</span>
            </div>
          </div>
          {showPfError && <div className="pfc-err-text">{pfMessage}</div>}

          {/* System Voltage — draft state */}
          <div className="pfc-input-row">
            <span className="pfc-param-label">Voltage</span>
            <div className="pfc-input-group">
              <input
                type="number"
                className="pfc-num-input"
                min={100} max={50000} step={10}
                value={draftVoltage !== undefined ? draftVoltage : (input.voltage || '')}
                placeholder="0"
                onChange={e => {
                  const raw = e.target.value
                  setDraftVoltage(raw)
                  const num = parseFloat(raw)
                  if (raw !== '' && !isNaN(num)) {
                    set('voltage', Math.max(100, num))
                  }
                }}
                onBlur={() => setDraftVoltage(undefined)}
              />
              <span className="pfc-unit-label">V</span>
            </div>
          </div>

          {/* Phases */}
          <div className="pfc-input-row">
            <span className="pfc-param-label">Phases</span>
            <div className="pfc-phase-toggle">
              <button
                className={`pfc-phase-btn ${input.phases === 3 ? 'active' : ''}`}
                onClick={() => set('phases', 3)}
              >3~</button>
              <button
                className={`pfc-phase-btn ${input.phases === 1 ? 'active' : ''}`}
                onClick={() => set('phases', 1)}
              >1~</button>
            </div>
          </div>

          {/* Quick reference: standard bank sizes */}
          <div className="pfc-ref-banks">
            <span className="pfc-ref-label">Standard bank sizes (kVAR):</span>
            <span className="pfc-ref-sizes">{STANDARD_BANK_SIZES.join(' · ')}</span>
          </div>
        </aside>

        {/* -------- RIGHT: Results Panel -------- */}
        <main className="pfc-result-panel">
          {/* Summary Cards */}
          <div className="pfc-kpi-grid">
            <div className="pfc-kpi-card">
              <div className="pfc-kpi-label">Multiplier (k)</div>
              <div className="pfc-kpi-value">{result.isReady ? nf(result.multiplier, 4) : '—'}</div>
              <div className="pfc-kpi-sub">tan(φ₁) − tan(φ₂)</div>
            </div>
            <div className="pfc-kpi-card pfc-kpi-primary">
              <div className="pfc-kpi-label">Required Capacitor Bank</div>
              <div className="pfc-kpi-value">
                {result.isReady ? <>{nf(result.requiredKvar, 1)} <span className="pfc-kpi-unit">kVAR</span></> : '—'}
              </div>
              <div className="pfc-kpi-sub">
                {result.isReady
                  ? `${result.requiredKvar.toFixed(0)} kVAR × cos φ ${input.currentPF.toFixed(2)} → ${input.targetPF.toFixed(2)}`
                  : 'Enter Power, PF₁ & PF₂'}
              </div>
            </div>
            <div className="pfc-kpi-card pfc-kpi-selected">
              <div className="pfc-kpi-label">Selected Standard Bank</div>
              <div className="pfc-kpi-value">
                {result.isReady ? <>{result.selectedBankKvar} <span className="pfc-kpi-unit">kVAR</span></> : '—'}
              </div>
              <div className="pfc-kpi-sub">
                {!result.isReady
                  ? '—'
                  : result.selectedBankKvar >= result.requiredKvar
                    ? `✓ Covers requirement (${nf(result.selectedBankKvar - result.requiredKvar, 1)} kVAR margin)`
                    : '⚠ Below requirement'}
              </div>
            </div>
            <div className="pfc-kpi-card pfc-kpi-card-status">
              <div className="pfc-kpi-label">Corrected PF</div>
              <div
                className="pfc-kpi-value"
                style={{ color: !result.isReady ? 'var(--text-primary)' : isOvercorrected ? 'var(--warning)' : 'var(--success)' }}
              >
                {result.isReady ? result.actualCorrectedPF.toFixed(3) : '—'}
              </div>
              <div className="pfc-kpi-sub">
                {result.isReady ? (
                  <StatusDot
                    ok={result.actualCorrectedPF >= 0.90 && result.actualCorrectedPF <= 0.99}
                    text={result.actualCorrectedPF >= 0.99 ? 'Overcorrection risk' : 'Target achieved'}
                  />
                ) : (
                  <span className="pfc-dim">Awaiting valid inputs</span>
                )}
              </div>
            </div>
          </div>

          {/* System Metrics */}
          <div className="pfc-metrics">
            <div className="pfc-metric">
              <span className="pfc-metric-label">Before Correction</span>
              <div className="pfc-metric-grid">
                <div><span className="pfc-dim">S₁</span> {result.isReady ? `${nf(result.apparentPowerBefore, 1)} kVA` : '—'}</div>
                <div><span className="pfc-dim">Q₁</span> {result.isReady ? `${nf(result.reactivePowerBefore, 1)} kVAR` : '—'}</div>
                <div><span className="pfc-dim">cos φ₁</span> {result.isReady ? input.currentPF.toFixed(2) : '—'}</div>
              </div>
            </div>
            <div className="pfc-metric-arrow">→</div>
            <div className="pfc-metric">
              <span className="pfc-metric-label">After Correction</span>
              <div className="pfc-metric-grid">
                <div><span className="pfc-dim">S₂</span> {result.isReady ? `${nf(result.apparentPowerAfter, 1)} kVA` : '—'}</div>
                <div><span className="pfc-dim">Q₂</span> {result.isReady ? `${nf(result.reactivePowerAfter, 1)} kVAR` : '—'}</div>
                <div><span className="pfc-dim">cos φ₂</span> {result.isReady ? result.actualCorrectedPF.toFixed(3) : '—'}</div>
              </div>
            </div>
            {result.isReady && result.currentReductionPct !== undefined && (
              <div className="pfc-metric-saving">
                <span className="pfc-saving-value">↓ {nf(result.currentReductionPct, 1)}%</span>
                <span className="pfc-saving-label">Current reduction</span>
              </div>
            )}
          </div>

          {/* Messages */}
          {result.messages.length > 0 && (
            <div className="pfc-msgs">
              {result.messages.map((msg, i) => (
                <div key={i} className="pfc-msg">{msg}</div>
              ))}
            </div>
          )}

          {/* Detail Calculation Table */}
          <div className="pfc-detail-section">
            <button
              className="pfc-collapse-toggle"
              onClick={() => setShowTable(!showTable)}
            >
              {showTable ? '▼' : '▶'} Detail Perhitungan & Reference Table
            </button>

            {showTable && (
              <>
                <table className="pfc-detail-table">
                  <thead>
                    <tr><th colSpan={3}>Calculation Steps</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Real Power (P)</td><td>{nf(input.powerKw, 2)} kW</td><td className="st-ok">User input</td></tr>
                    <tr><td>Current PF (cos φ₁)</td><td>{input.currentPF.toFixed(2)}</td><td className="st-ok">φ₁ = {nf(Math.acos(input.currentPF) * 180 / Math.PI, 2)}°</td></tr>
                    <tr><td>Target PF (cos φ₂)</td><td>{input.targetPF.toFixed(2)}</td><td className="st-ok">φ₂ = {nf(Math.acos(input.targetPF) * 180 / Math.PI, 2)}°</td></tr>
                    <tr><td>tan φ₁ = tan(acos PF₁)</td><td>{nf(tanFromPF(input.currentPF), 4)}</td><td className="st-ok">tan({nf(Math.acos(input.currentPF) * 180 / Math.PI, 2)}°)</td></tr>
                    <tr><td>tan φ₂ = tan(acos PF₂)</td><td>{nf(tanFromPF(input.targetPF), 4)}</td><td className="st-ok">tan({nf(Math.acos(input.targetPF) * 180 / Math.PI, 2)}°)</td></tr>
                    <tr><td>k = tan φ₁ − tan φ₂</td><td><strong>{nf(result.multiplier, 4)}</strong></td><td className="st-ok">Formula</td></tr>
                    <tr><td>Required kVAR = P × k</td><td><strong>{nf(result.requiredKvar, 2)} kVAR</strong></td><td className="st-ok">Analytical</td></tr>
                    <tr><td>Selected Standard Bank</td><td><strong>{result.selectedBankKvar} kVAR</strong></td><td className="st-ok">IEC 60871</td></tr>
                    <tr><td>Reactive Power Before (Q₁)</td><td>{nf(result.reactivePowerBefore, 2)} kVAR</td><td className="st-ok">Q = P × tan φ₁</td></tr>
                    <tr><td>Reactive Power After (Q₂ = Q₁ − bank)</td><td>{nf(result.reactivePowerAfter, 2)} kVAR</td><td className="st-ok">{nf(result.reactivePowerBefore, 2)} − {result.selectedBankKvar}</td></tr>
                    <tr><td>Apparent Power Before (S₁)</td><td>{nf(result.apparentPowerBefore, 2)} kVA</td><td className="st-ok">S = √(P² + Q₁²)</td></tr>
                    <tr><td>Apparent Power After (S₂)</td><td>{nf(result.apparentPowerAfter, 2)} kVA</td><td className="st-ok">S = √(P² + Q₂²)</td></tr>
                    <tr><td>Actual Corrected PF</td><td><strong>{result.actualCorrectedPF.toFixed(4)}</strong></td><td className={isOvercorrected ? 'st-warning' : 'st-ok'}>
                      cos φ₂ = P / S₂
                    </td></tr>
                    {result.currentReductionPct !== undefined && (
                      <tr>
                        <td>Current Reduction</td>
                        <td><strong>↓ {nf(result.currentReductionPct, 1)}%</strong></td>
                        <td className="st-ok">I₂ = P / (√3·V·cos φ₂)</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Classic Multiplier Table */}
                <div className="pfc-table-ref">
                  <h4>Multiplier Reference Table — kW to kVAR</h4>
                  <p className="pfc-table-note">Multiplier k untuk menghitung kVAR = P (kW) × k. Sel yang di-highlight adalah nilai untuk input saat ini.</p>
                  <div className="pfc-table-scroll">
                    <table className="pfc-mult-table">
                      <thead>
                        <tr>
                          <th>PF₁ \ PF₂</th>
                          {TARGET_PF_KEYS.map(t => (
                            <th key={t}>{t.toFixed(2)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {INITIAL_PF_KEYS.map(ipf => (
                          <tr key={ipf}>
                            <td className="pfc-mult-rowlabel">{ipf.toFixed(2)}</td>
                            {TARGET_PF_KEYS.map(tpf => {
                              const row = PF_MULTIPLIER_TABLE[ipf]
                              const val = row?.[tpf]
                              const isActive = Math.abs(ipf - input.currentPF) < 0.03 &&
                                Math.abs(tpf - input.targetPF) < 0.03
                              return (
                                <td
                                  key={tpf}
                                  className={`pfc-mult-cell ${isActive ? 'pfc-mult-active' : ''} ${val === undefined ? 'pfc-mult-na' : ''}`}
                                >
                                  {val !== undefined ? val.toFixed(3) : '—'}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* References */}
          <div className="pfc-refs">
            <div className="pfc-ref-item">
              <strong>Standard bank sizes (kVAR):</strong>
              <span>{STANDARD_BANK_SIZES.join(' · ')}</span>
            </div>
            <div className="pfc-ref-item">
              <strong>References:</strong>
              <span>IEEE 1036-2010 · IEC 60871-1 · Eaton PFC Guide · CalcPanel · PUIL 2011</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

// Needed in template but not imported yet
function tanFromPF(pf: number): number {
  return Math.tan(Math.acos(Math.max(0.01, Math.min(0.9999, pf))))
}
