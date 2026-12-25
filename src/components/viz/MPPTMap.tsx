import { CalculationResult, InverterSpec, StringConfig } from '../../engine/types'

interface MPPTMapProps {
  result: CalculationResult
  inverter: InverterSpec
  str: StringConfig
}

export default function MPPTMap({ result, inverter, str }: MPPTMapProps) {
  const channels = []

  for (let i = 0; i < inverter.mppts; i++) {
    const isActive = i < str.mpptStrings.length
    if (isActive) {
      const np = str.mpptStrings[i]
      const mr = result.mpptResults[i]
      const currentA = mr?.imp ?? result.operatingImpString
      const powerKw = mr?.powerKw ?? (result.operatingVmpString * currentA / 1000)
      const isOver = mr?.status === 'overcurrent' || mr?.status === 'overvoltage'

      channels.push(
        <div key={i} className={`mppt-channel-card active ${isOver ? 'danger-channel' : ''}`}>
          <div className="mppt-card-header">
            <span className="mppt-card-title">MPPT Inputs #{i + 1}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 8, fontWeight: 'bold', color: isOver ? 'var(--danger)' : 'var(--text-muted)' }}>
                {mr?.status === 'overvoltage' ? 'OVER VOLTAGE' : isOver ? 'OVER CURRENT' : 'ACTIVE'}
              </span>
              <span className={`mppt-status-dot ${isOver ? 'over' : ''}`} />
            </div>
          </div>
          <div className="mppt-card-body">
            <div className="mppt-card-metric">
              <span className="metric-label">Power (DC)</span>
              <span className="metric-val" style={{ color: 'var(--accent-solar)' }}>{powerKw.toFixed(2)} kW</span>
            </div>
            <div className="mppt-card-metric">
              <span className="metric-label">Voltage V<sub>mp</sub></span>
              <span className="metric-val">{mr ? mr.vmpString.toFixed(0) : result.operatingVmpString.toFixed(0)} V</span>
            </div>
            <div className="mppt-card-metric">
              <span className="metric-label">Current I<sub>mp</sub></span>
              <span className="metric-val">{currentA.toFixed(2)} A</span>
            </div>
            <div className="mppt-card-metric">
              <span className="metric-label">Strings Connected</span>
              <span className="metric-val">{np} string{np > 1 ? 's' : ''}</span>
            </div>
            {np > 1 && mr && (
              <div className="mppt-card-metric">
                <span className="metric-label">I/input</span>
                <span className="metric-val" style={{ color: (mr.imp / np) > inverter.maxInputA ? 'var(--danger)' : undefined }}>
                  {(mr.imp / np).toFixed(1)} A
                  <span style={{ fontSize: 9, fontWeight: 400, marginLeft: 2, color: 'var(--text-muted)' }}>
                    (≤{inverter.maxInputA}A)
                  </span>
                </span>
              </div>
            )}
          </div>
          <div className="mppt-card-footer">
            <div className="mppt-string-icons">
              {Array.from({ length: np }, (_, si) => (
                <span key={si} className={`mppt-string-icon ${isOver ? 'over' : ''}`} title="String Channel" />
              ))}
            </div>
            <span>{np * mr.ns} modules total · {mr.ns}s</span>
          </div>
        </div>
      )
    } else {
      channels.push(
        <div key={i} className="mppt-channel-card empty">
          <div className="mppt-card-header">
            <span className="mppt-card-title">MPPT Inputs #{i + 1}</span>
            <span className="mppt-status-dot empty" />
          </div>
          <div className="mppt-card-body" style={{ padding: '10px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
            Channel Unused / Empty
          </div>
          <div className="mppt-card-footer" style={{ borderTop: 'none', color: 'var(--text-muted)' }}>
            No strings connected
          </div>
        </div>
      )
    }
  }

  return (
    <>
      <div className="schematic-section-header">
        <h3>Overall Inverter MPPT Map</h3>
        <p className="section-desc">Showing per-MPPT string assignment, current, and power distribution</p>
      </div>
      <div className="mppt-map-grid">
        {channels}
      </div>
    </>
  )
}
