import { useState, useMemo } from 'react'
import '../../styles/cable-breaker.css'
import {
  CableBreakerInput, VoltageOption, PhaseCount,
  ConductorType, InstallMethod, calculateCableBreaker,
} from '../../engine/cableBreakerCalc'
import { cableBrands } from '../../engine/cableBreakerData'

/* ==================== Types ==================== */

interface ToggleOpt<T extends string> {
  id: T
  label: string
}

/* ==================== Helpers ==================== */

const VOLTAGE_OPTIONS: ToggleOpt<VoltageOption>[] = [
  { id: 'lv', label: 'LV 220–230 V' },
  { id: 'mv', label: 'MV 20 kV' },
]
const PHASE_OPTIONS: ToggleOpt<string>[] = [
  { id: '3', label: '3~' },
  { id: '1', label: '1~' },
]
const CONDUCTOR_OPTIONS: ToggleOpt<ConductorType>[] = [
  { id: 'cu', label: 'Tembaga (Cu)' },
  { id: 'al', label: 'Aluminium (Al)' },
]
const INSTALL_OPTIONS: { id: InstallMethod; label: string }[] = [
  { id: 'air',     label: 'Free Air / Ladder' },
  { id: 'tray',    label: 'Cable Tray' },
  { id: 'conduit', label: 'In Conduit / Pipe' },
  { id: 'buried',  label: 'Direct Buried' },
]

const nf = (n: number, d = 1): string => n.toFixed(d)

function stClass(s: string): string {
  if (s === 'overload') return 'st-overload'
  if (s === 'warning')  return 'st-warning'
  return 'st-ok'
}

function isVDropOK(pct: number): boolean {
  return pct <= 5
}

/* ==================== Sub-components ==================== */

function InputRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="cb-input-row">
      <label className="cb-input-label">{label}</label>
      <div className="cb-input-control">{children}</div>
    </div>
  )
}

function ToggleGroup<T extends string>({ options, value, onChange }: {
  options: ToggleOpt<T>[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="cb-toggle-group">
      {options.map(o => (
        <button
          key={o.id}
          className={`cb-toggle-btn ${value === o.id ? 'active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ==================== Default Input ==================== */

const DEFAULT_INPUT: CableBreakerInput = {
  voltageOption: 'lv',
  lvVoltage: 220,
  powerKw: 0,
  cosPhi: 0.85,
  phases: 3,
  cableBrand: 'supreme',
  conductor: 'cu',
  cableLength: 0,
  installMethod: 'air',
  ambientTemp: 35,
}

/* ==================== Main Component ==================== */

export default function CableBreakerPage() {
  const [input, setInput] = useState<CableBreakerInput>(DEFAULT_INPUT)
  const [showDetails, setShowDetails] = useState(false)

  const result = useMemo(() => calculateCableBreaker(input), [input])

  const isMv = input.voltageOption === 'mv'

  const set = <K extends keyof CableBreakerInput>(key: K, value: CableBreakerInput[K]) => {
    setInput(prev => ({ ...prev, [key]: value }))
  }

  const currentBrand = cableBrands.find((b: typeof cableBrands[number]) => b.id === input.cableBrand)

  // Cable recommendation label
  const cableLabel = `${result.selectedCableSize} mm²`
  const cableRec = result.recommendedParallel > 1
    ? `${result.recommendedParallel}× ${cableLabel} / phase`
    : `1× ${cableLabel}`

  return (
    <div className="cb-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ============ Header ============ */}
      <header className="cb-header">
        <div className="cb-header-left">
          <div className="cb-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div>
            <h1 className="cb-title">Cable & Breaker Sizing</h1>
            <p className="cb-subtitle">PUIL 2011 · IEC 60364 · Safety Factor 1.25</p>
          </div>
        </div>
        <div className="cb-header-badge">
          {currentBrand?.name ?? '—'}
        </div>
      </header>

      {/* ============ Main Layout ============ */}
      <div className="cb-main-layout">

        {/* -------- LEFT: Input Panel -------- */}
        <aside className="cb-input-panel">
          <h3 className="cb-panel-title">Input Parameters</h3>

          {/* Voltage Option */}
          <InputRow label="System Voltage">
            <ToggleGroup<VoltageOption>
              options={VOLTAGE_OPTIONS}
              value={input.voltageOption}
              onChange={v => set('voltageOption', v)}
            />
            {input.voltageOption === 'lv' && (
              <div className="cb-lv-slider-row">
                <input
                  type="range" min={220} max={230} step={1}
                  value={input.lvVoltage}
                  onChange={e => set('lvVoltage', parseInt(e.target.value))}
                  className="cb-range"
                />
                <span className="cb-range-value">{input.lvVoltage} V</span>
              </div>
            )}
          </InputRow>

          <InputRow label="Load Power">
            <div className="cb-inline-group">
              <input
                type="number" min={0.1} max={100000} step={0.1}
                value={input.powerKw || ''}
                placeholder="0"
                onChange={e => set('powerKw', Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                className="cb-input cb-input-sm"
              />
              <span className="cb-unit">kW</span>
            </div>
          </InputRow>

          <InputRow label="Power Factor (cos φ)">
            <input
              type="range" min={0.6} max={1.0} step={0.01}
              value={input.cosPhi}
              onChange={e => set('cosPhi', parseFloat(e.target.value))}
              className="cb-range"
            />
            <span className="cb-range-value">{input.cosPhi.toFixed(2)}</span>
          </InputRow>

          <InputRow label="Phases">
            <ToggleGroup<string>
              options={PHASE_OPTIONS}
              value={String(input.phases)}
              onChange={v => set('phases', parseInt(v) as PhaseCount)}
            />
          </InputRow>

          <hr className="cb-divider" />

          <InputRow label="Cable Brand">
            <div className="cb-brand-selector">
              {cableBrands.map((b: typeof cableBrands[number]) => (
                <button
                  key={b.id}
                  className={`cb-brand-btn ${input.cableBrand === b.id ? 'active' : ''}`}
                  onClick={() => set('cableBrand', b.id)}
                  title={b.desc}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </InputRow>

          <InputRow label="Conductor">
            <ToggleGroup<ConductorType>
              options={CONDUCTOR_OPTIONS}
              value={input.conductor}
              onChange={v => set('conductor', v)}
            />
          </InputRow>

          <InputRow label="Length (one-way)">
            <div className="cb-inline-group">
              <input
                type="number" min={1} max={5000} step={1}
                value={input.cableLength || ''}
                placeholder="0"
                onChange={e => set('cableLength', Math.max(1, parseFloat(e.target.value) || 1))}
                className="cb-input cb-input-sm"
              />
              <span className="cb-unit">m</span>
            </div>
          </InputRow>

          <InputRow label="Instalasi">
            <select
              value={input.installMethod}
              onChange={e => set('installMethod', e.target.value as InstallMethod)}
              className="cb-select"
            >
              {INSTALL_OPTIONS.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </InputRow>

          <InputRow label="Ambient Temp">
            <input
              type="range" min={20} max={55} step={1}
              value={input.ambientTemp}
              onChange={e => set('ambientTemp', parseInt(e.target.value))}
              className="cb-range"
            />
            <span className="cb-range-value">{input.ambientTemp}°C</span>
          </InputRow>
        </aside>

        {/* -------- RIGHT: Results Panel -------- */}
        <main className="cb-result-panel">
          {/* Summary Cards */}
          <div className="cb-summary-grid">
            <div className={`cb-summary-card cb-card-${stClass(result.overallStatus)}`}>
              <div className="cb-card-label">Design Current (I<sub>n</sub>)</div>
              <div className="cb-card-value">{nf(result.designCurrent, 1)} <span className="cb-card-unit">A</span></div>
              <div className="cb-card-sub">w/ SF 1.25 → {nf(result.designCurrentSF, 1)} A</div>
            </div>
            <div className={`cb-summary-card cb-card-${stClass(result.overallStatus)}`}>
              <div className="cb-card-label">Recommended Cable</div>
              <div className="cb-card-value">{cableRec}</div>
              <div className="cb-card-sub">KHA {nf(result.cableTotalAmpacity, 1)} A · {result.cableBrandLabel} · {result.conductorLabel}</div>
            </div>
            <div className={`cb-summary-card cb-card-${isVDropOK(result.voltageDropPercent) ? 'ok' : 'warning'}`}>
              <div className="cb-card-label">Voltage Drop</div>
              <div className="cb-card-value">{nf(result.voltageDropPercent, 2)} <span className="cb-card-unit">%</span></div>
              <div className="cb-card-sub">{nf(result.voltageDrop, 2)} V</div>
            </div>
            <div className="cb-summary-card cb-card-ok">
              <div className="cb-card-label">Recommended Breaker</div>
              <div className="cb-card-value">{result.recommendedBreaker} <span className="cb-card-unit">A</span></div>
              <div className="cb-card-sub">{nf(result.breakerMargin, 0)}% margin over I<sub>n</sub></div>
            </div>
          </div>

          {/* Transformer Card (MV only) */}
          {isMv && (
            <div className="cb-summary-card cb-card-ok" style={{ marginBottom: 8 }}>
              <div className="cb-card-label">Recommended Transformer (Trafo)</div>
              <div className="cb-card-value" style={{ marginBottom: 2 }}>
                {result.recommendedTransformerKVA} <span className="cb-card-unit">kVA</span>
              </div>
              <div className="cb-card-sub" style={{ fontSize: 12, marginBottom: 2 }}>
                Load {nf(result.apparentPowerKVA, 1)} kVA ÷ 80% loading = {nf(result.transformerRequiredKVA, 1)} kVA
              </div>
              <div className="cb-card-sub">20 kV · 3-phase · Distribusi PLN · SPLN No.50/1997</div>
            </div>
          )}

          {/* System Info */}
          <div className="cb-sysinfo">
            <span>{result.voltageLabel}</span>
            <span className="cb-sysinfo-dot">·</span>
            <span>{result.phases}-phase</span>
            <span className="cb-sysinfo-dot">·</span>
            <span>{result.cableType}</span>
            <span className="cb-sysinfo-dot">·</span>
            <span>
              {input.installMethod === 'buried' ? 'Buried'
                : input.installMethod === 'tray' ? 'Tray'
                : input.installMethod === 'conduit' ? 'Conduit' : 'Free Air'}
            </span>
            {isMv && (
              <><span className="cb-sysinfo-dot">·</span><span>Trafo {result.recommendedTransformerKVA} kVA</span></>
            )}
          </div>

          {/* Detail Table */}
          <div className="cb-detail-section">
            <button
              className="cb-detail-toggle"
              onClick={() => setShowDetails(!showDetails)}
            >
              {showDetails ? '▼' : '▶'} Detail Perhitungan
            </button>

            {showDetails && (
              <table className="cb-detail-table">
                <tbody>
                  <tr><td>System Voltage</td><td>{result.voltageLabel}</td><td className="st-ok">—</td></tr>
                  <tr><td>Load Power</td><td>{nf(result.powerKw, 2)} kW</td><td className="st-ok">—</td></tr>
                  <tr><td>Power Factor (cos φ)</td><td>{result.cosPhi.toFixed(2)}</td><td className="st-ok">—</td></tr>
                  <tr><td>Design Current (I<sub>n</sub>)</td><td>{nf(result.designCurrent, 2)} A</td><td className="st-ok">I = P / (√3·V·cosφ)</td></tr>
                  <tr><td>Safety Factor (×1.25)</td><td>{nf(result.designCurrentSF, 2)} A</td><td className="st-ok">PUIL 2011 §5.5</td></tr>
                  <tr>
                    <td>Recommended Cable</td>
                    <td>{cableRec} · {result.cableBrandLabel}</td>
                    <td className={stClass(result.overallStatus)}>
                      {result.cableCurrentRatingPerCore > 0
                        ? `KHA ${result.cableCurrentRatingPerCore} A/core → ${nf(result.cableDeratedAmpacity, 1)} A × ${String(result.recommendedParallel)} = ${nf(result.cableTotalAmpacity, 1)} A`
                        : 'Cable too small'}
                    </td>
                  </tr>
                  <tr>
                    <td>Derating Factors</td>
                    <td>Temp: {input.ambientTemp}°C · Install: {input.installMethod}</td>
                    <td className="st-ok">IEC 60364-5-52</td>
                  </tr>
                  <tr>
                    <td>Ampacity Utilization</td>
                    <td>{nf(result.ampacityUtilization, 1)}%</td>
                    <td className={result.ampacityUtilization > 100 ? 'st-overload' : result.ampacityUtilization > 85 ? 'st-warning' : 'st-ok'}>
                      {result.ampacityUtilization > 100 ? 'OVERLOAD' : result.ampacityUtilization > 85 ? 'Marginal' : 'OK'}
                    </td>
                  </tr>
                  <tr>
                    <td>Voltage Drop</td>
                    <td>{nf(result.voltageDrop, 2)} V ({nf(result.voltageDropPercent, 2)}%)</td>
                    <td className={result.voltageDropPercent > 5 ? 'st-overload' : result.voltageDropPercent > 3 ? 'st-warning' : 'st-ok'}>
                      {result.voltageDropPercent > 5 ? 'EXCEEDS 5%' : result.voltageDropPercent > 3 ? '> 3%' : '≤ 3%'}
                    </td>
                  </tr>
                  <tr>
                    <td>Recommended Breaker</td>
                    <td>{result.recommendedBreaker} A</td>
                    <td className="st-ok">
                      {result.recommendedBreaker > result.cableTotalAmpacity
                        ? '⚠ Exceeds cable capacity!'
                        : `Margin: ${nf(result.breakerMargin, 0)}%`}
                    </td>
                  </tr>
                  {isMv && (
                    <>
                      <tr>
                        <td>Apparent Power</td>
                        <td>{nf(result.apparentPowerKVA, 1)} kVA</td>
                        <td className="st-ok">S = P / cosφ</td>
                      </tr>
                      <tr>
                        <td>Transformer Required</td>
                        <td>{nf(result.transformerRequiredKVA, 1)} kVA (load ÷ 80%)</td>
                        <td className="st-ok">SPLN No.50/1997</td>
                      </tr>
                      <tr>
                        <td>Recommended Trafo</td>
                        <td><strong>{result.recommendedTransformerKVA} kVA</strong> · 20 kV · 3-phase</td>
                        <td className="st-ok">IEC 60076 / SPLN</td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td>Cable Thermal (I²t)</td>
                    <td>{result.cableThermalCapacity.toExponential(2)} A²s</td>
                    <td className="st-ok">Adiabatic (IEC 60949)</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {/* Messages */}
          <div className="cb-messages">
            <h4 className="cb-msg-heading">System Notes</h4>
            {result.messages.length === 0 ? (
              <p className="cb-msg-empty">✓ Semua parameter dalam batas aman.</p>
            ) : (
              <ul className="cb-msg-list">
                {result.messages.map((msg: string, i: number) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Quick Reference */}
          <div className="cb-ref">
            <div className="cb-ref-item">
              <strong>Cable Standard Sizes (mm²):</strong>
              <span>1.5 · 2.5 · 4 · 6 · 10 · 16 · 25 · 35 · 50 · 70 · 95 · 120 · 150 · 185 · 240 · 300 · 400</span>
            </div>
            <div className="cb-ref-item">
              <strong>References:</strong>
              <span>PUIL 2011 §5.5, IEC 60364-5-52, IEC 60502, SPLN 42-10, IEC 60947-2</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
