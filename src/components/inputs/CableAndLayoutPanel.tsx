import { useState } from 'react'
import { useApp } from '../../hooks/useCalculator'
import type { PhysicalLayout } from '../../engine/types'

export default function CableAndLayoutPanel() {
  const { config, updateCable, updateLayout } = useApp()
  const [showCable, setShowCable] = useState(true)
  const [showLayout, setShowLayout] = useState(true)

  const mod = config.module
  const modArea = ((mod.height * mod.width) / 1000000).toFixed(2)

  // Calculate string dimensions based on orientation, rows & columns
  const hMod = config.layout.orientation === 'portrait' ? config.layout.modHeight : config.layout.modWidth
  const wMod = config.layout.orientation === 'portrait' ? config.layout.modWidth : config.layout.modHeight
  const cols = Math.max(1, config.layout.columns)
  const rows = Math.max(1, config.layout.rows)
  const stringWidth = cols * wMod + (cols - 1) * config.layout.modGap
  const stringHeight = rows * hMod + (rows - 1) * config.layout.modGap

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">🔌</div>
        <h2>Cable & Physical</h2>
      </div>
      <div className="card-content">
        {/* Cable */}
        <div className="accordion-trigger active" onClick={() => setShowCable(!showCable)}>
          <span>🔌 DC Cable Sizing</span>
          <span className={`chevron ${showCable ? 'active' : ''}`}>▼</span>
        </div>
        <div className={`accordion-content ${showCable ? '' : 'collapsed'}`}>
          <div className="form-grid" style={{ marginTop: 8 }}>
            <div className="form-group">
              <label>Conductor Material</label>
              <select
                value={config.cable.material}
                onChange={e => updateCable({ material: e.target.value as 'copper' | 'aluminum' })}
              >
                <option value="copper">Copper (Cu)</option>
                <option value="aluminum">Aluminum (Al)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Cable Size (mm²)</label>
              <div className="input-wrapper">
                <input
                  type="number" value={config.cable.size || ''} placeholder="0"
                  onChange={e => updateCable({ size: parseFloat(e.target.value) || 4 })}
                  min={1.5} max={300}
                />
                <span className="unit">mm²</span>
              </div>
            </div>
            <div className="form-group col-span-2">
              <label>Cable Length (m, one-way)</label>
              <div className="input-wrapper">
                <input
                  type="number" value={config.cable.length || ''} placeholder="0"
                  onChange={e => updateCable({ length: parseFloat(e.target.value) || 10 })}
                  min={1} max={500}
                />
                <span className="unit">m</span>
              </div>
            </div>
          </div>
          <div className="help-text">
            Resistance: {config.cable.material === 'copper' ? '0.0178' : '0.0285'} Ω·mm²/m × {config.cable.length}m × 2 / {config.cable.size}mm²
          </div>
        </div>

        {/* Layout */}
        <div className="accordion-trigger active" onClick={() => setShowLayout(!showLayout)}>
          <span>📐 Physical Layout</span>
          <span className={`chevron ${showLayout ? 'active' : ''}`}>▼</span>
        </div>
        <div className={`accordion-content ${showLayout ? '' : 'collapsed'}`}>
          <div className="form-grid" style={{ marginTop: 8 }}>
            <div className="form-group">
              <label>Module Orientation</label>
              <select value={config.layout.orientation} onChange={e => updateLayout({ orientation: e.target.value as PhysicalLayout['orientation'] })}>
                <option value="portrait">Portrait (Vertical)</option>
                <option value="landscape">Landscape (Horizontal)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Rows per String</label>
              <input
                type="number" value={config.layout.rows || ''} placeholder="0"
                onChange={e => updateLayout({ rows: Math.min(parseInt(e.target.value) || 1, Math.max(...config.string.mpptNs)) })}
                min={1} max={Math.max(...config.string.mpptNs)}
              />
            </div>
            <div className="form-group">
              <label>Columns per String</label>
              <input
                type="number" value={config.layout.columns || ''} placeholder="0"
                onChange={e => updateLayout({ columns: Math.max(1, parseInt(e.target.value) || 1) })}
                min={1} max={12}
              />
            </div>
            <div className="form-group">
              <label>Tilt Angle (°)</label>
              <div className="input-wrapper">
                <input type="number" value={config.layout.tilt || ''} placeholder="0" onChange={e => updateLayout({ tilt: parseFloat(e.target.value) || 0 })} min={0} max={90} />
                <span className="unit">°</span>
              </div>
            </div>
          </div>

          {/* Module Datasheet Specs — read-only */}
          <div className="cb-specs-card" style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--border-radius-sm)',
            padding: '10px 12px',
            marginTop: 10, marginBottom: 10,
            fontSize: 12, lineHeight: 1.6,
          }}>
            <div style={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>
              Module Specs — {mod.manufacturer} {mod.name}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px', color: 'var(--text-secondary)' }}>
              <span><strong>Dimensions:</strong> {mod.height} × {mod.width} mm</span>
              <span><strong>Weight:</strong> {mod.weight} kg</span>
              <span><strong>Area:</strong> {modArea} m²</span>
            </div>
          </div>

          {/* Orientation calculation result */}
          <div className="cb-specs-card" style={{
            background: 'rgba(255,185,0,0.04)',
            border: '1px solid rgba(255,185,0,0.15)',
            borderRadius: 'var(--border-radius-sm)',
            padding: '10px 12px',
            marginBottom: 10,
            fontSize: 12, lineHeight: 1.6,
          }}>
            <div style={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--accent-solar)', marginBottom: 4 }}>
              Layout Result — 1 String
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px', color: 'var(--text-secondary)' }}>
              <span><strong>Orientation:</strong> {config.layout.orientation === 'portrait' ? 'Portrait' : 'Landscape'} → Module H={hMod}mm × W={wMod}mm</span>
              <span><strong>Arrangement:</strong> {cols} column{cols > 1 ? 's' : ''} × {rows} row{rows > 1 ? 's' : ''} = {cols * rows} modules</span>
              <span><strong>String Width:</strong> <strong style={{ color: 'var(--text-primary)' }}>{stringWidth.toLocaleString()} mm</strong> ({stringWidth > 1000 ? (stringWidth / 1000).toFixed(2) + ' m' : stringWidth + ' mm'})</span>
              <span><strong>String Height:</strong> <strong style={{ color: 'var(--text-primary)' }}>{stringHeight.toLocaleString()} mm</strong> ({stringHeight > 1000 ? (stringHeight / 1000).toFixed(2) + ' m' : stringHeight + ' mm'})</span>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label>Module Gap (mm)</label>
              <div className="input-wrapper">
                <input type="number" value={config.layout.modGap || ''} placeholder="0" onChange={e => updateLayout({ modGap: parseFloat(e.target.value) || 20 })} min={0} />
                <span className="unit">mm</span>
              </div>
            </div>
            <div className="form-group">
              <label>Row Spacing (mm)</label>
              <div className="input-wrapper">
                <input type="number" value={config.layout.rowGap || ''} placeholder="0" onChange={e => updateLayout({ rowGap: parseFloat(e.target.value) || 20 })} min={0} />
                <span className="unit">mm</span>
              </div>
            </div>
          </div>
          <div className="form-group margin-top">
            <label>String Gap (mm)</label>
            <div className="input-wrapper">
              <input type="number" value={config.layout.stringGap || ''} placeholder="0" onChange={e => updateLayout({ stringGap: parseFloat(e.target.value) || 30 })} min={0} />
              <span className="unit">mm</span>
            </div>
          </div>
          <div className="help-text" style={{ marginTop: 8 }}>
            MPPT config: Ns {Math.min(...config.string.mpptNs)}–{Math.max(...config.string.mpptNs)} · {config.string.mpptStrings.reduce((a,b)=>a+b,0)} strings · {config.string.mpptNs.length} MPPT
          </div>
        </div>
      </div>
    </section>
  )
}
