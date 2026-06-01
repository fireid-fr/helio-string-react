import { useEffect, useRef } from 'react'
import { CalculationResult, PhysicalLayout, StringConfig } from '../../engine/types'

interface DimensionViewProps {
  result: CalculationResult
  layout: PhysicalLayout
  str: StringConfig
}

export default function DimensionView({ result, layout, str }: DimensionViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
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

    const margin = { top: 60, right: 60, bottom: 65, left: 60 }
    const graphW = w - margin.left - margin.right
    const graphH = h - margin.top - margin.bottom

    const scaleX = graphW / result.wArray
    const scaleY = graphH / result.hArray
    const scale = Math.min(scaleX, scaleY, 80)

    const drawW = result.wArray * scale
    const drawH = result.hArray * scale
    const startX = w / 2 - drawW / 2
    const startY = h / 2 - drawH / 2 + 10

    // Background grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)'
    ctx.lineWidth = 0.5
    for (let gx = 0; gx < w; gx += 25) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke()
    }
    for (let gy = 0; gy < h; gy += 25) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke()
    }

    const hMod = layout.orientation === 'portrait' ? layout.modHeight : layout.modWidth
    const wMod = layout.orientation === 'portrait' ? layout.modWidth : layout.modHeight
    const cols = layout.columns || 1

    const maxNs = Math.max(...str.mpptNs, 1)
    const totalStrings = result.totalStrings
    // Draw modules
    for (let p = 0; p < totalStrings; p++) {
      const stringStartX = startX + p * (result.wString + layout.stringGap / 1000) * scale
      const strDrawW = result.wString * scale
      const strDrawH = result.hString * scale

      // String border
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.2)'
      ctx.lineWidth = 1.5
      ctx.fillStyle = 'rgba(6, 182, 212, 0.02)'
      ctx.setLineDash([6, 6])
      ctx.fillRect(stringStartX, startY, strDrawW, strDrawH)
      ctx.strokeRect(stringStartX, startY, strDrawW, strDrawH)
      ctx.setLineDash([])

      // String label
      ctx.fillStyle = 'rgba(6, 182, 212, 0.5)'
      ctx.font = '700 9px -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(`STRING ${p + 1}`, stringStartX + strDrawW / 2, startY - 6)

      // Modules
      for (let r = 0; r < layout.rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c
          if (idx < maxNs) {
            const xP = stringStartX + (c * (wMod + layout.modGap) / 1000) * scale
            const yP = startY + (r * (hMod + layout.rowGap) / 1000) * scale
            const pw = (wMod / 1000) * scale
            const ph = (hMod / 1000) * scale

            const grad = ctx.createLinearGradient(xP, yP, xP, yP + ph)
            grad.addColorStop(0, '#1e293b')
            grad.addColorStop(1, '#0f172a')
            ctx.fillStyle = grad
            ctx.fillRect(xP, yP, pw, ph)

            ctx.fillStyle = 'rgba(6, 182, 212, 0.1)'
            ctx.fillRect(xP, yP, pw, ph)

            ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)'
            ctx.lineWidth = 1.5
            ctx.strokeRect(xP, yP, pw, ph)

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
            ctx.lineWidth = 0.5
            for (let cx = 1; cx < 4; cx++) {
              ctx.beginPath(); ctx.moveTo(xP + (cx * pw) / 4, yP); ctx.lineTo(xP + (cx * pw) / 4, yP + ph); ctx.stroke()
            }
            for (let cy = 1; cy < 6; cy++) {
              ctx.beginPath(); ctx.moveTo(xP, yP + (cy * ph) / 6); ctx.lineTo(xP + pw, yP + (cy * ph) / 6); ctx.stroke()
            }

            ctx.fillStyle = '#ffffff'
            ctx.font = 'bold 8px -apple-system, sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(`#${idx + 1}`, xP + pw / 2, yP + ph / 2)
          }
        }
      }
    }

    // Dimension lines
    drawDimLine(ctx, startX, startY - 25, startX + drawW, startY - 25, `Total Array Width: ${result.wArray.toFixed(2)} m`)
    drawDimLine(ctx, startX - 35, startY, startX - 35, startY + drawH, `Total Height: ${result.hArray.toFixed(2)} m`)

    if (totalStrings > 1) {
      drawDimLine(ctx, startX, startY + drawH + 25, startX + result.wString * scale, startY + drawH + 25, `String Width: ${result.wString.toFixed(2)} m`)
      const gapX1 = startX + result.wString * scale
      const gapX2 = gapX1 + (layout.stringGap / 1000) * scale
      drawDimLine(ctx, gapX1, startY + drawH + 25, gapX2, startY + drawH + 25, `Gap: ${layout.stringGap} mm`)
    }

    ctx.fillStyle = '#94a3b8'
    ctx.font = '500 10px -apple-system, sans-serif'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'bottom'
    ctx.fillText(
      `Orientation: ${layout.orientation.toUpperCase()} (${(wMod / 1000).toFixed(2)}m W x ${(hMod / 1000).toFixed(2)}m H)`,
      w - 20, h - 20
    )
  }, [result, layout])

  return (
    <div className="chart-container">
      <div className="chart-header-row">
        <h3>Scaled PV Layout & Physical Dimensions</h3>
        <div className="chart-legend">
          <span className="legend-item"><span className="legend-color" style={{ backgroundColor: 'var(--accent-solar)', opacity: 0.85 }} />Active PV Module</span>
          <span className="legend-item"><span className="legend-color" style={{ backgroundColor: 'rgba(6, 182, 212, 0.1)', border: '1px dashed var(--accent-cyan)' }} />String Border</span>
        </div>
      </div>
      <div className="canvas-wrapper" style={{ height: 400 }}>
        <canvas ref={canvasRef} />
      </div>
    </div>
  )
}

function drawDimLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, label: string) {
  ctx.strokeStyle = '#94a3b8'
  ctx.fillStyle = '#94a3b8'
  ctx.lineWidth = 1

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  const angle = Math.atan2(y2 - y1, x2 - x1)
  const size = 5
  ctx.beginPath()
  ctx.moveTo(x1 - size * Math.cos(angle + Math.PI / 2), y1 - size * Math.sin(angle + Math.PI / 2))
  ctx.lineTo(x1 + size * Math.cos(angle + Math.PI / 2), y1 + size * Math.sin(angle + Math.PI / 2))
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2 - size * Math.cos(angle + Math.PI / 2), y2 - size * Math.sin(angle + Math.PI / 2))
  ctx.lineTo(x2 + size * Math.cos(angle + Math.PI / 2), y2 + size * Math.sin(angle + Math.PI / 2))
  ctx.stroke()

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)'
  ctx.setLineDash([2, 2])
  if (y1 === y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1, y1 + 10); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2, y2 + 10); ctx.stroke()
  } else {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + 10, y1); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 + 10, y2); ctx.stroke()
  }
  ctx.setLineDash([])

  ctx.save()
  const midX = (x1 + x2) / 2
  const midY = (y1 + y2) / 2
  ctx.translate(midX, midY)
  ctx.font = '600 10px -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (Math.abs(angle) > Math.PI / 4 && Math.abs(angle) < 3 * Math.PI / 4) {
    ctx.rotate(angle)
  }
  ctx.fillStyle = '#94a3b8'
  ctx.fillText(label, 0, -8)
  ctx.restore()
}
