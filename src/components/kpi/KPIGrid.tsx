import { CalculationResult, InverterSpec } from '../../engine/types'

interface KPIGridProps {
  result: CalculationResult
  inverter: InverterSpec
}

export default function KPIGrid({ result, inverter }: KPIGridProps) {
  const vocRatio = (result.vocColdString / inverter.maxVdc) * 100
  const currRatio = (result.stringImpSTC / inverter.maxI) * 100
  const dcacFillPct = (result.dcAcRatio / 1.6) * 100

  const vocClass = vocRatio > 100 ? 'danger' : vocRatio > 90 ? 'warning' : ''
  const currClass = currRatio > 100 ? 'danger' : currRatio > 85 ? 'warning' : ''

  let vmpClass = ''
  let vmpText = 'OK'
  if (result.vmpHotString < inverter.minVmppt) { vmpClass = 'danger'; vmpText = 'UNDER' }
  else if (result.vmpColdString > inverter.maxVmppt) { vmpClass = 'danger'; vmpText = 'OVER' }
  const vmpFillPercent = result.vmpHotString >= inverter.minVmppt
    ? Math.max(10, Math.min(100, ((result.vmpHotString - inverter.minVmppt) / (inverter.maxVmppt - inverter.minVmppt)) * 100))
    : 100

  let dcacClass = ''
  if (result.dcAcRatio > 1.5 || result.dcAcRatio < 0.6) dcacClass = 'danger'
  else if (result.dcAcRatio > 1.35 || result.dcAcRatio < 0.8) dcacClass = 'warning'

  return (
    <section className="kpi-grid">
      {/* KPI 1: Voc Cold */}
      <div className="kpi-card">
        <div className="kpi-header">
          <span>Voc at Min Temp</span>
          <span className="kpi-limit">Limit: <span>{inverter.maxVdc}V</span></span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{result.vocColdString.toFixed(1)} V</span>
          <span className={`kpi-percent ${vocClass}`}>{vocRatio.toFixed(1)}%</span>
        </div>
        <div className="progress-bar-bg">
          <div className={`progress-bar-fill ${vocClass}`} style={{ width: `${Math.min(100, vocRatio)}%` }} />
        </div>
      </div>

      {/* KPI 2: Vmp Hot */}
      <div className="kpi-card">
        <div className="kpi-header">
          <span>Vmp at Cell Temp ({result.cellTempMax.toFixed(0)}°C)</span>
          <span className="kpi-limit">Min: <span>{inverter.minVmppt}V</span></span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{result.vmpHotString.toFixed(1)} V</span>
          <span className={`kpi-percent ${vmpClass}`}>{vmpText}</span>
        </div>
        <div className="progress-bar-bg">
          <div className={`progress-bar-fill ${vmpClass}`} style={{ width: `${vmpFillPercent}%` }} />
        </div>
      </div>

      {/* KPI 3: Current */}
      <div className="kpi-card">
        <div className="kpi-header">
          <span>Current at Imp (STC)</span>
          <span className="kpi-limit">Limit: <span>{inverter.maxI}A</span></span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{result.stringImpSTC.toFixed(2)} A</span>
          <span className={`kpi-percent ${currClass}`}>{currRatio.toFixed(0)}%</span>
        </div>
        <div className="progress-bar-bg">
          <div className={`progress-bar-fill ${currClass}`} style={{ width: `${Math.min(100, currRatio)}%` }} />
        </div>
      </div>

      {/* KPI 4: DC/AC Ratio */}
      <div className="kpi-card">
        <div className="kpi-header">
          <span>DC / AC Power Ratio</span>
          <span className="kpi-limit">Target: 1.0 - 1.35</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{result.dcAcRatio.toFixed(2)}</span>
          <span className={`kpi-percent ${dcacClass}`}>{(result.dcAcRatio * 100).toFixed(0)}%</span>
        </div>
        <div className="progress-bar-bg">
          <div className={`progress-bar-fill ${dcacClass}`} style={{ width: `${Math.min(100, dcacFillPct)}%` }} />
        </div>
      </div>
    </section>
  )
}
