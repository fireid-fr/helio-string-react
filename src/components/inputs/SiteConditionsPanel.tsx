import { useState } from 'react'
import { useApp } from '../../hooks/useCalculator'
import type { SiteConditions } from '../../engine/types'

export default function SiteConditionsPanel() {
  const { config, updateSite } = useApp()
  const { site } = config
  const [advanced, setAdvanced] = useState(false)

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">🌍</div>
        <h2>Site Conditions</h2>
      </div>
      <div className="card-content">
        <div className="form-row">
          <div className="form-group">
            <label>Temperature Method</label>
            <select value={site.tempMethod} onChange={e => updateSite({ tempMethod: e.target.value as SiteConditions['tempMethod'] })}>
              <option value="stc">STC (25°C)</option>
              <option value="noct">NOCT Model</option>
              <option value="manual">Manual Cell Temp</option>
            </select>
          </div>
          <div className="form-group">
            <label>Min Ambient Temp (°C)</label>
            <div className="input-wrapper">
              <input
                type="number" value={site.tempMin || ''} placeholder="0"
                onChange={e => updateSite({ tempMin: parseFloat(e.target.value) || 0 })}
              />
              <span className="unit">°C</span>
            </div>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Max Ambient Temp (°C)</label>
            <div className="input-wrapper">
              <input
                type="number" value={site.tempMax || ''} placeholder="0"
                onChange={e => updateSite({ tempMax: parseFloat(e.target.value) || 0 })}
              />
              <span className="unit">°C</span>
            </div>
          </div>
          <div className="form-group">
            <label>Irradiance (W/m²)</label>
            <div className="input-wrapper">
              <input
                type="number" value={site.irradiance || ''} placeholder="0"
                onChange={e => updateSite({ irradiance: parseFloat(e.target.value) || 0 })}
                min={0} max={1500}
              />
              <span className="unit">W/m²</span>
            </div>
          </div>
        </div>

        {site.tempMethod === 'noct' && (
          <div className="form-group hidden">
            <label>NOCT Irradiance (W/m²)</label>
            <div className="input-wrapper">
              <input
                type="number" value={800} readOnly
              />
              <span className="unit">W/m²</span>
            </div>
          </div>
        )}

        {site.tempMethod === 'manual' && (
          <div className="form-group">
            <label>Manual Cell Operating Temp (°C)</label>
            <div className="input-wrapper">
              <input
                type="number" value={site.manualCellTemp || ''} placeholder="0"
                onChange={e => updateSite({ manualCellTemp: parseFloat(e.target.value) || 25 })}
              />
              <span className="unit">°C</span>
            </div>
          </div>
        )}

        <div className="accordion-trigger" onClick={() => setAdvanced(!advanced)}>
          <span>☀ Solar Resource Details</span>
          <span className="chevron">{advanced ? '▼' : '▶'}</span>
        </div>
        <div className={`accordion-content ${advanced ? '' : 'collapsed'}`}>
          <div className="form-row" style={{ marginTop: 12 }}>
            <div className="form-group">
              <label>Peak Sun Hours</label>
              <div className="input-wrapper">
                <input type="number" value={4.5} readOnly />
                <span className="unit">h</span>
              </div>
            </div>
            <div className="form-group">
              <label>Albedo (Reflectivity)</label>
              <div className="input-wrapper">
                <input type="number" value={0.2} step="0.05" min="0" max="1" readOnly />
              </div>
            </div>
          </div>
          <div className="help-text" style={{ marginTop: 8 }}>
            These values affect bifacial gain if enabled.
          </div>
        </div>
      </div>
    </section>
  )
}
