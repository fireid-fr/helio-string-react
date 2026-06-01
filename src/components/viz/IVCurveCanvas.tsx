import { useEffect, useRef } from 'react'
import { IVCurveData, InverterSpec } from '../../engine/types'

interface IVCurveCanvasProps {
  ivCurve: IVCurveData | null
  inverter: InverterSpec
}

export default function IVCurveCanvas({ ivCurve, inverter }: IVCurveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !ivCurve) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const wrapper = canvas.parentElement
    if (!wrapper) return

    const dpr = window.devicePixelRatio || 1
    const w = wrapper.clientWidth
    const h = wrapper.clientHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)

    // Clear
    ctx.fillStyle = '#080d1a'
    ctx.fillRect(0, 0, w, h)

    const { points, Voc_str, Isc_str, Vmp_str, Imp_str, Pmp_str } = ivCurve

    const maxAxisV = Math.max(inverter.maxVdc * 1.05, Voc_str * 1.15, 100)
    const maxAxisI = Math.max(inverter.maxI * 1.1, Isc_str * 1.2, 5)
    const maxAxisP = Math.max(Pmp_str * 1.15, 1000)

    const margin = { top: 30, right: 60, bottom: 40, left: 50 }
    const graphW = w - margin.left - margin.right
    const graphH = h - margin.top - margin.bottom

    const getX = (V: number) => margin.left + (V / maxAxisV) * graphW
    const getY_I = (I: number) => margin.top + graphH - (I / maxAxisI) * graphH
    const getY_P = (P: number) => margin.top + graphH - (P / maxAxisP) * graphH

    // Inverter limit bands
    ctx.fillStyle = 'rgba(244, 63, 94, 0.05)'
    ctx.fillRect(getX(0), getY_I(maxAxisI), getX(inverter.minVmppt) - getX(0), graphH)
    if (inverter.maxVmppt < maxAxisV) {
      ctx.fillRect(getX(inverter.maxVmppt), getY_I(maxAxisI), getX(maxAxisV) - getX(inverter.maxVmppt), graphH)
    }
    if (inverter.maxVdc < maxAxisV) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.15)'
      ctx.fillRect(getX(inverter.maxVdc), getY_I(maxAxisI), getX(maxAxisV) - getX(inverter.maxVdc), graphH)
    }

    // Gridlines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'
    ctx.lineWidth = 1
    const vStep = Math.pow(10, Math.floor(Math.log10(maxAxisV))) / 2 || 100
    for (let v = 0; v < maxAxisV; v += vStep) {
      ctx.beginPath(); ctx.moveTo(getX(v), getY_I(0)); ctx.lineTo(getX(v), getY_I(maxAxisI)); ctx.stroke()
    }
    const iStep = Math.ceil(maxAxisI / 5)
    for (let i = 0; i < maxAxisI; i += iStep) {
      ctx.beginPath(); ctx.moveTo(getX(0), getY_I(i)); ctx.lineTo(getX(maxAxisV), getY_I(i)); ctx.stroke()
    }

    // Axis labels
    ctx.fillStyle = '#64748b'
    ctx.font = '500 10px -apple-system, sans-serif'
    ctx.textAlign = 'center'
    for (let v = 0; v < maxAxisV; v += vStep * 2) {
      ctx.fillText(`${Math.round(v)}V`, getX(v), getY_I(0) + 16)
    }
    ctx.textAlign = 'right'
    for (let i = 0; i < maxAxisI; i += iStep) {
      ctx.fillText(`${i}A`, getX(0) - 8, getY_I(i) + 4)
    }
    ctx.textAlign = 'left'
    const pStep = Math.ceil(maxAxisP / 5 / 1000) * 1000
    for (let p = 0; p < maxAxisP; p += pStep) {
      ctx.fillText(`${(p / 1000).toFixed(0)}kW`, getX(maxAxisV) + 8, getY_P(p) + 4)
    }

    // Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(getX(0), getY_I(maxAxisI))
    ctx.lineTo(getX(0), getY_I(0))
    ctx.lineTo(getX(maxAxisV), getY_I(0))
    ctx.stroke()

    // I-V Curve
    ctx.shadowColor = 'rgba(6, 182, 212, 0.4)'
    ctx.shadowBlur = 10
    ctx.strokeStyle = '#06b6d4'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(getX(points[0].V), getY_I(points[0].I))
    for (let k = 1; k < points.length; k++) {
      ctx.lineTo(getX(points[k].V), getY_I(points[k].I))
    }
    ctx.stroke()
    ctx.shadowBlur = 0

    // P-V Curve
    ctx.shadowColor = 'rgba(245, 158, 11, 0.4)'
    ctx.shadowBlur = 10
    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(getX(points[0].V), getY_P(points[0].P))
    for (let k = 1; k < points.length; k++) {
      ctx.lineTo(getX(points[k].V), getY_P(points[k].P))
    }
    ctx.stroke()
    ctx.shadowBlur = 0

    // Inverter Max DC line
    ctx.strokeStyle = '#f43f5e'
    ctx.lineWidth = 1.5
    ctx.setLineDash([5, 5])
    ctx.beginPath()
    ctx.moveTo(getX(inverter.maxVdc), getY_I(0))
    ctx.lineTo(getX(inverter.maxVdc), getY_I(maxAxisI))
    ctx.stroke()
    ctx.setLineDash([])

    // Labels
    ctx.fillStyle = '#f43f5e'
    ctx.font = '700 9px -apple-system, sans-serif'
    ctx.save()
    ctx.translate(getX(inverter.maxVdc) - 4, margin.top + 30)
    ctx.rotate(-Math.PI / 2)
    ctx.textAlign = 'right'
    ctx.fillText('INVERTER MAX VOLTAGE LIMIT', 0, 0)
    ctx.restore()

    ctx.fillStyle = '#64748b'
    ctx.font = '600 8px -apple-system, sans-serif'
    ctx.fillText('MIN MPPT', getX(inverter.minVmppt) - 5, margin.top + 10)
    ctx.fillText('MAX MPPT', getX(inverter.maxVmppt) + 5, margin.top + 10)

    // MPP dot
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.arc(getX(Vmp_str), getY_I(Imp_str), 6, 0, Math.PI * 2)
    ctx.arc(getX(Vmp_str), getY_P(Pmp_str), 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 11px -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`MPP: ${(Pmp_str / 1000).toFixed(2)} kW`, getX(Vmp_str), getY_P(Pmp_str) - 12)
    ctx.fillText(`${Vmp_str.toFixed(0)}V, ${Imp_str.toFixed(1)}A`, getX(Vmp_str), getY_I(Imp_str) - 12)
  }, [ivCurve, inverter])

  return (
    <div className="chart-container">
      <div className="chart-header-row">
        <h3>String Power & Current Characterization</h3>
        <div className="chart-legend">
          <span className="legend-item current-line"><span className="legend-color" />I-V Curve</span>
          <span className="legend-item power-line"><span className="legend-color" />P-V Curve</span>
          <span className="legend-item limit-line"><span className="legend-color" />Inverter Limits</span>
          <span className="legend-item mpp-dot"><span className="legend-color" />MPP Point</span>
        </div>
      </div>
      <div className="canvas-wrapper">
        <canvas ref={canvasRef} />
      </div>
    </div>
  )
}
