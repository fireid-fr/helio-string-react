import { CalculationResult } from '../../engine/types'

interface PhysicalSpecsProps {
  result: CalculationResult
}

export default function PhysicalSpecs({ result }: PhysicalSpecsProps) {
  return (
    <div className="chart-sidebar">
      <h4>Physical Specifications</h4>
      <div className="properties-list">
        <div className="prop-item">
          <span className="prop-label">Single Module Size</span>
          <strong className="prop-val">{result.totalModules > 0 ? '2.28 x 1.13 m' : '-'}</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Single Module Area</span>
          <strong className="prop-val">{result.totalArea > 0 ? `${(result.totalArea / result.totalModules).toFixed(2)} m²` : '-'}</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Single Module Weight</span>
          <strong className="prop-val">{result.totalWeight > 0 ? `${(result.totalWeight / result.totalModules).toFixed(1)} kg` : '-'}</strong>
        </div>
        <div className="prop-item divider" />
        <div className="prop-item">
          <span className="prop-label">String Width</span>
          <strong className="prop-val" style={{ color: 'var(--accent-solar)' }}>{result.wString.toFixed(2)} m</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">String Height</span>
          <strong className="prop-val" style={{ color: 'var(--accent-solar)' }}>{result.hString.toFixed(2)} m</strong>
        </div>
        <div className="prop-item divider" />
        <div className="prop-item">
          <span className="prop-label">Total System Modules</span>
          <strong className="prop-val">{result.totalModules}</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Total Array Width</span>
          <strong className="prop-val" style={{ color: 'var(--accent-cyan)' }}>{result.wArray.toFixed(2)} m</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Total Array Height</span>
          <strong className="prop-val" style={{ color: 'var(--accent-cyan)' }}>{result.hArray.toFixed(2)} m</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Total PV Area</span>
          <strong className="prop-val">{result.totalArea.toFixed(1)} m²</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Ground Projected Area</span>
          <strong className="prop-val">{result.groundArea.toFixed(1)} m²</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Total Structural Weight</span>
          <strong className="prop-val">{result.totalWeight.toFixed(0)} kg</strong>
        </div>
        <div className="prop-item">
          <span className="prop-label">Wind Exposure Area</span>
          <strong className="prop-val">{result.windArea.toFixed(1)} m²</strong>
        </div>
      </div>
    </div>
  )
}
