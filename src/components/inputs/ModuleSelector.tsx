import { useApp } from '../../hooks/useCalculator'
import { modulePresets } from '../../presets/modules'

export default function ModuleSelector() {
  const { config, updateModule } = useApp()
  const moduleKeys = Object.keys(modulePresets)

  const selectedId = moduleKeys.find(k => modulePresets[k].name === config.module.name) || 'custom'

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateModule(e.target.value)
  }

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">🔆</div>
        <h2>PV Module</h2>
      </div>
      <div className="card-content">
        <div className="form-group">
          <label>Preset Module</label>
          <select value={selectedId} onChange={handleSelect}>
            <option value="custom">-- Custom Module --</option>
            {moduleKeys.map(k => {
              const m = modulePresets[k]
              return <option key={k} value={k}>{m.manufacturer} {m.name} ({m.pmp}W)</option>
            })}
          </select>
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>Pmax (W)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.pmp || ''} placeholder="0" onChange={e => updateModule({ ...config.module, pmp: parseFloat(e.target.value) || 0 })} />
              <span className="unit">W</span>
            </div>
          </div>
          <div className="form-group">
            <label>V<sub>oc</sub> (V)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.voc || ''} placeholder="0" onChange={e => updateModule({ ...config.module, voc: parseFloat(e.target.value) || 0 })} step="0.01" />
              <span className="unit">V</span>
            </div>
          </div>
          <div className="form-group">
            <label>V<sub>mp</sub> (V)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.vmp || ''} placeholder="0" onChange={e => updateModule({ ...config.module, vmp: parseFloat(e.target.value) || 0 })} step="0.01" />
              <span className="unit">V</span>
            </div>
          </div>
          <div className="form-group">
            <label>I<sub>sc</sub> (A)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.isc || ''} placeholder="0" onChange={e => updateModule({ ...config.module, isc: parseFloat(e.target.value) || 0 })} step="0.01" />
              <span className="unit">A</span>
            </div>
          </div>
          <div className="form-group">
            <label>I<sub>mp</sub> (A)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.imp || ''} placeholder="0" onChange={e => updateModule({ ...config.module, imp: parseFloat(e.target.value) || 0 })} step="0.01" />
              <span className="unit">A</span>
            </div>
          </div>
          <div className="form-group">
            <label>NOCT (°C)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.noct || ''} placeholder="0" onChange={e => updateModule({ ...config.module, noct: parseFloat(e.target.value) || 45 })} />
              <span className="unit">°C</span>
            </div>
          </div>
          <div className="form-group">
            <label><span className="no-uppercase">α</span> I<sub>sc</sub> (%/°C)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.tcIsc || ''} placeholder="0" onChange={e => updateModule({ ...config.module, tcIsc: parseFloat(e.target.value) || 0 })} step="0.001" />
              <span className="unit">%/°C</span>
            </div>
          </div>
          <div className="form-group">
            <label><span className="no-uppercase">β</span> V<sub>oc</sub> (%/°C)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.tcVoc || ''} placeholder="0" onChange={e => updateModule({ ...config.module, tcVoc: parseFloat(e.target.value) || 0 })} step="0.001" />
              <span className="unit">%/°C</span>
            </div>
          </div>
          <div className="form-group">
            <label><span className="no-uppercase">γ</span> P<sub>max</sub> (%/°C)</label>
            <div className="input-wrapper">
              <input type="number" value={config.module.tcPmp || ''} placeholder="0" onChange={e => updateModule({ ...config.module, tcPmp: parseFloat(e.target.value) || 0 })} step="0.001" />
              <span className="unit">%/°C</span>
            </div>
          </div>
        </div>
        <div className="help-text" style={{ marginTop: 8 }}>
          Temp Coefficient Voc: {config.module.tcVoc}%/°C | Module Area: {((config.layout.modHeight * config.layout.modWidth) / 1_000_000).toFixed(2)} m²
        </div>
      </div>
    </section>
  )
}
