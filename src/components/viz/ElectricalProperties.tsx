import { CalculationResult } from '../../engine/types'

interface ElectricalPropertiesProps {
  result: CalculationResult
}

export default function ElectricalProperties({ result }: ElectricalPropertiesProps) {
  const lossClass = result.tempLossCoeff < -10 ? 'danger' : result.tempLossCoeff < -5 ? 'warning' : ''
  const plossVal = result.systemCablePloss >= 1000
    ? `${(result.systemCablePloss / 1000).toFixed(2)} kW`
    : `${result.systemCablePloss.toFixed(0)} W`

  return (
    <div className="chart-sidebar">
      <h4>Live Electrical Properties</h4>
      <div className="properties-list">
        <div className="prop-item">
          <span className="prop-label">Max Power (System)</span>
          <strong className="prop-val" style={{ color: 'var(--accent-solar)' }}>{result.systemOperatingPower.toFixed(2)} kW</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Max Power (Single MPPT)</span>
          <strong className="prop-val">{Math.max(...result.mpptResults.map(m => m.powerKw)).toFixed(2)} kW</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Voltage V<sub>mp</sub></span>
          <strong className="prop-val">{result.operatingVmpString.toFixed(1)} V</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Current I<sub>mp</sub></span>
          <strong className="prop-val">{result.operatingImpString.toFixed(2)} A</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Open Circuit V<sub>oc</sub></span>
          <strong className="prop-val">{result.operatingVocString.toFixed(1)} V</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Short Circuit I<sub>sc</sub></span>
          <strong className="prop-val">{result.operatingIscString.toFixed(2)} A</strong>
        </div>
        <div className="prop-item divider" />
        <div className="prop-item">
          <span className="prop-label">Calculated Cell Temp</span>
          <strong className="prop-val">{result.cellTempMax.toFixed(1)} °C</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Efficiency Loss (Temp)</span>
          <strong className={`prop-val ${lossClass}`}>{result.tempLossCoeff.toFixed(1)}%</strong>
        </div>
        <div className="prop-item divider" />
        <div className="prop-item">
          <span className="prop-label">Cable Resistance R<sub>line</sub></span>
          <strong className="prop-val">{result.cableRes.toFixed(3)} Ω</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">DC Cable V<sub>drop</sub></span>
          <strong className="prop-val">{result.cableVdrop.toFixed(1)} V ({result.cableVdropPct.toFixed(2)}%)</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Cable Power Loss (Sys)</span>
          <strong className="prop-val">{plossVal} ({result.cableVdropPct.toFixed(2)}%)</strong>
        </div>
      </div>
    </div>
  )
}
