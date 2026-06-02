import { useApp } from '../../hooks/useCalculator'
import { inverterPresets } from '../../presets/inverters'

export default function InverterSelector() {
  const { config, updateInverter } = useApp()
  const inverterKeys = Object.keys(inverterPresets)

  const selectedId = inverterKeys.find(k => inverterPresets[k].name === config.inverter.name) || 'custom'

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">⚡</div>
        <h2>Inverter</h2>
      </div>
      <div className="card-content">
        <div className="form-group">
          <label>Preset Inverter</label>
          <select value={selectedId} onChange={e => updateInverter(e.target.value)}>
            <option value="custom">-- Custom Inverter --</option>
            {inverterKeys.map(k => {
              const inv = inverterPresets[k]
              return <option key={k} value={k}>{inv.manufacturer} {inv.name} ({(inv.acPwr * 1000).toFixed(0)}W)</option>
            })}
          </select>
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>Max DC Voltage (V)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.maxVdc || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, maxVdc: parseFloat(e.target.value) || 0 })} />
              <span className="unit">V</span>
            </div>
          </div>
          <div className="form-group">
            <label>Min MPPT V (V)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.minVmppt || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, minVmppt: parseFloat(e.target.value) || 0 })} />
              <span className="unit">V</span>
            </div>
          </div>
          <div className="form-group">
            <label>Max MPPT V (V)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.maxVmppt || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, maxVmppt: parseFloat(e.target.value) || 0 })} />
              <span className="unit">V</span>
            </div>
          </div>
          <div className="form-group">
            <label>Max Input I /MPPT (A)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.maxI || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, maxI: parseFloat(e.target.value) || 0 })} step="0.1" />
              <span className="unit">A</span>
            </div>
          </div>
          <div className="form-group">
            <label>Max SC I /MPPT (A)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.maxIsc || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, maxIsc: parseFloat(e.target.value) || 0 })} step="0.1" />
              <span className="unit">A</span>
            </div>
          </div>
          <div className="form-group">
            <label>Max I /Input (A)</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.maxInputA || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, maxInputA: parseFloat(e.target.value) || 0 })} step="0.1" />
              <span className="unit">A</span>
            </div>
          </div>
          <div className="form-group">
            <label>MPPT Trackers</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.mppts || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, mppts: parseInt(e.target.value) || 1 })} min={1} />
              <span className="unit">MPPT</span>
            </div>
          </div>
          <div className="form-group">
            <label>Inputs /MPPT</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.inputsPerMppt || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, inputsPerMppt: parseInt(e.target.value) || 1 })} min={1} />
              <span className="unit">in</span>
            </div>
          </div>
          <div className="form-group col-span-2">
            <label>AC Power Rating</label>
            <div className="input-wrapper">
              <input type="number" value={config.inverter.acPwr || ''} placeholder="0"
                onChange={e => updateInverter({ ...config.inverter, acPwr: parseFloat(e.target.value) || 0 })} step="0.01" />
              <span className="unit">kW</span>
            </div>
          </div>
        </div>
        <div className="help-text" style={{ marginTop: 8 }}>
          MPPT window: {config.inverter.minVmppt}V–{config.inverter.maxVmppt}V | {config.inverter.mppts} MPPT × {config.inverter.inputsPerMppt} inputs | {config.inverter.maxI}A/MPPT · {config.inverter.maxInputA}A/input
        </div>
      </div>
    </section>
  )
}
