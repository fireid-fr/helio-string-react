import { useEffect } from 'react'
import { useApp } from '../../hooks/useCalculator'
import { getOverallStatus } from '../../engine/calculations'

export default function StatusBar() {
  const { checks, result, config } = useApp()
  
  useEffect(() => { /* recalculation happens in App */ }, [checks, result])
  
  if (!checks || !result) return null
  
  const status = getOverallStatus(checks)
  const totalModules = config.string.mpptNs.reduce((sum, ns, i) => sum + ns * config.string.mpptStrings[i], 0)
  const activeMppts = config.string.mpptNs.length
  
  return (
    <div className={`status-bar ${status.level}`}>
      <div className="status-icon-wrapper">
        <svg viewBox="0 0 24 24" className="status-svg" fill="none" stroke="currentColor" strokeWidth="3">
          <path className="success-path" strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          <path className="warning-path" strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <div className="status-details">
        <h3>{status.title}</h3>
        <p>{status.description}</p>
      </div>
      <div className="status-pwr-badge">
        <span className="badge-label">Total DC Power</span>
        <span className="badge-val">{result.systemOperatingPower.toFixed(2)} kW</span>
        <span style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 2, fontWeight: 500 }}>
          {totalModules} Modules ({activeMppts} MPPT{activeMppts > 1 ? 's' : ''})
        </span>
      </div>
    </div>
  )
}
