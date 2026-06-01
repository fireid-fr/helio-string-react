import { useMemo } from 'react'
import { CalculationResult, ModuleSpec, InverterSpec, SafetyChecks, StringConfig } from '../../engine/types'

interface WiringSchematicProps {
  result: CalculationResult
  module: ModuleSpec
  inverter: InverterSpec
  str: StringConfig
  checks: SafetyChecks | null
}

function renderModuleNode(num: number, name: string, voltage: number): string {
  return `
    <div class="schematic-module">
      <span class="mod-num">PV #${num}</span>
      <span class="mod-name">${name}</span>
      <span class="mod-v">${voltage.toFixed(1)}V</span>
    </div>
  `
}

export default function WiringSchematic({ result, module, inverter, str, checks }: WiringSchematicProps) {
  const schematicHtml = useMemo(() => {
    const moduleName = module.name || 'Custom PV'
    const inverterName = inverter.name || 'Custom Inv'
    const maxStrings = Math.max(...str.mpptStrings, 1)
    const maxNs = Math.max(...str.mpptNs, 1)
    let html = ''

    // Show the MPPT with the most strings as representative
    for (let p = 1; p <= maxStrings; p++) {
      html += `<div class="string-column"><div class="string-label">String ${p} (max MPPT)</div>`

      const maxDraw = 4
      if (maxNs <= maxDraw) {
        for (let s = 1; s <= maxNs; s++) {
          html += renderModuleNode(s, moduleName, result.operatingVmpString / maxNs)
          if (s < maxNs) {
            html += '<div style="height:10px;border-left:2px dashed rgba(255,255,255,0.2);align-self:center;position:relative;"><span style="position:absolute;left:-10px;top:-2px;color:#fff;font-size:8px;">+</span><span style="position:absolute;left:-8px;bottom:-8px;color:#fff;font-size:8px;">-</span></div>'
          }
        }
      } else {
        html += renderModuleNode(1, moduleName, result.operatingVmpString / maxNs)
        html += '<div style="height:8px;border-left:2px dashed rgba(255,255,255,0.2);align-self:center;"></div>'
        html += renderModuleNode(2, moduleName, result.operatingVmpString / maxNs)
        html += `<div style="text-align:center;color:var(--text-muted);font-size:9px;font-weight:bold;padding:4px 0;">\u2022\u2022\u2022 (+${maxNs - 3} Modules) \u2022\u2022\u2022</div>`
        html += '<div style="height:8px;border-left:2px dashed rgba(255,255,255,0.2);align-self:center;"></div>'
        html += renderModuleNode(maxNs, moduleName, result.operatingVmpString / maxNs)
      }
      html += '</div>'
    }

    if (maxStrings > 1) {
      html += `<div class="connection-bus"><div class="wire-parallel" style="height:${60 * maxStrings}px"></div></div>`
    } else {
      html += '<div style="width:24px;height:2px;background-color:var(--accent-cyan);"></div>'
    }

    let invStatusClass = ''
    if (checks) {
      Object.values(checks).forEach(c => {
        if (c.status === 'fail') invStatusClass = 'danger'
      })
    }

    html += `
      <div class="schematic-inverter">
        <div class="inv-icon">⚡</div>
        <div class="inv-name">${inverterName}</div>
        <div style="font-size:8px;color:var(--text-secondary);margin-top:4px;">Ns: ${Math.min(...str.mpptNs)}–${maxNs} · MPPTs: ${str.mpptStrings.join(', ')} str each</div>
        <div style="font-size:8px;color:var(--text-secondary);">Max MPPT Current: ${result.operatingImpString.toFixed(2)}A</div>
        <div class="inv-mppt-status ${invStatusClass}">${invStatusClass ? 'ELECTRICAL ERROR' : 'MPPT OK'}</div>
      </div>
    `
    return html
  }, [result, module, inverter, str, checks])

  return (
    <div className="schematic-container">
      <div className="schematic-section-header">
        <h3>Detailed Wiring Schematic (Max Ns MPPT Channel)</h3>
        <p className="section-desc">Physical wiring configuration — showing MPPT with largest Ns ({Math.max(...str.mpptNs)} modules)</p>
      </div>
      <div className="schematic-scroller">
        <div className="schematic-diagram" dangerouslySetInnerHTML={{ __html: schematicHtml }} />
      </div>
      <div className="schematic-legend">
        <div className="legend-node"><span className="node-box module" />PV Module (adjusted for operating temp)</div>
        <div className="legend-node"><span className="node-line series" />Series Wire (V sum)</div>
        <div className="legend-node"><span className="node-line parallel" />Parallel Combiner (I sum)</div>
        <div className="legend-node"><span className="node-box inverter-node" />Inverter MPPT Input</div>
      </div>
    </div>
  )
}
