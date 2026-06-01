import jsPDF from 'jspdf'
import { CalculationResult, SafetyChecks, ModuleSpec, InverterSpec, SiteConditions, CableParams, PhysicalLayout, StringConfig, IVCurveData } from '../engine/types'
import { getOverallStatus } from '../engine/calculations'

interface PDFExportInput {
  result: CalculationResult
  checks: SafetyChecks
  module: ModuleSpec
  inverter: InverterSpec
  site: SiteConditions
  cable: CableParams
  layout: PhysicalLayout
  str: StringConfig
  ivCurve: IVCurveData | null
}

export function generatePDF(data: PDFExportInput): jsPDF {
  const { result, checks, module, inverter, cable, layout, str } = data
  const status = getOverallStatus(checks)
  const doc = new jsPDF('p', 'mm', 'a4')

  const pageW = 210
  const margin = 15
  let y = margin

  const solarOr = '#f59e0b'

  // Helper
  function sectionTitle(title: string) {
    if (y > 250) { doc.addPage(); y = margin }
    doc.setFontSize(14)
    doc.setTextColor('#06b6d4')
    doc.text(title, margin, y)
    y += 8
    doc.setDrawColor('#f59e0b')
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageW - margin, y)
    y += 6
  }

  function kvRow(key: string, val: string, color?: string) {
    if (y > 275) { doc.addPage(); y = margin }
    doc.setFontSize(10)
    doc.setTextColor('#94a3b8')
    doc.text(key, margin, y)
    doc.setTextColor(color || '#f8fafc')
    doc.text(val, margin + 80, y, { align: 'right' })
    y += 5.5
  }

  // === Cover / Header ===
  doc.setFillColor(8, 13, 26)
  doc.rect(0, 0, pageW, 297, 'F')

  doc.setFontSize(26)
  doc.setTextColor(solarOr)
  doc.text('HelioString', margin, 35)
  doc.setFontSize(12)
  doc.setTextColor('#94a3b8')
  doc.text('PV String Configuration Report', margin, 44)
  doc.text(`Generated: ${new Date().toLocaleString('en-ID', { timeZone: 'Asia/Jakarta' })}`, margin, 52)

  // Status Badge
  doc.setFillColor(
    status.level === 'safe' ? 16 : status.level === 'warning' ? 245 : 244,
    status.level === 'safe' ? 185 : status.level === 'warning' ? 158 : 63,
    status.level === 'safe' ? 129 : status.level === 'warning' ? 11 : 94
  )
  doc.roundedRect(margin, 58, 80, 12, 3, 3, 'F')
  doc.setTextColor('#ffffff')
  doc.setFontSize(9)
  doc.text(status.title.toUpperCase(), margin + 40, 67, { align: 'center' })
  y = 78

  // === System Summary ===
  sectionTitle('SYSTEM SUMMARY')
  kvRow('Module', `${module.manufacturer} ${module.name} (${module.pmp}W)`)
  kvRow('Inverter', `${inverter.manufacturer} ${inverter.name} (${(inverter.acPwr * 1000).toFixed(0)}W)`)
  kvRow('String Config', `Ns ${Math.min(...str.mpptNs)}–${Math.max(...str.mpptNs)} · ${str.mpptStrings.reduce((a,b)=>a+b,0)} strings · ${str.mpptStrings.length} MPPT`)
  kvRow('Total Modules', `${result.totalModules}`)
  kvRow('Total DC Power', `${result.systemOperatingPower.toFixed(2)} kW`, solarOr)
  kvRow('DC/AC Ratio', `${result.dcAcRatio.toFixed(2)}`)
  kvRow('System Power (STC)', `${result.systemPowerSTC.toFixed(2)} kW`)
  y += 4

  // === Electrical ===
  sectionTitle('ELECTRICAL ANALYSIS')
  kvRow('Voc (min temp)', `${result.vocColdString.toFixed(1)} V (limit: ${inverter.maxVdc}V)`)
  kvRow('Vmp (operating)', `${result.operatingVmpString.toFixed(1)} V`)
  kvRow('Vmp (min temp)', `${result.vmpColdString.toFixed(1)} V`)
  kvRow('Vmp (max cell temp)', `${result.vmpHotString.toFixed(1)} V (min MPPT: ${inverter.minVmppt}V)`)
  kvRow('Imp (operating)', `${result.operatingImpString.toFixed(2)} A`)
  kvRow('Isc (operating)', `${result.operatingIscString.toFixed(2)} A`)
  kvRow('Cell Temp (max)', `${result.cellTempMax.toFixed(1)} °C`)
  kvRow('Temp Loss Coefficient', `${result.tempLossCoeff.toFixed(1)}%`)
  y += 4

  // === Cable & Losses ===
  sectionTitle('CABLE & LOSS ANALYSIS')
  kvRow('Conductor', `${cable.size}mm² ${cable.material}`)
  kvRow('Cable Length (one-way)', `${cable.length}m`)
  kvRow('Line Resistance', `${result.cableRes.toFixed(4)} Ω`)
  kvRow('Voltage Drop', `${result.cableVdrop.toFixed(1)} V (${result.cableVdropPct.toFixed(2)}%)`)
  kvRow('Cable Power Loss', `${result.systemCablePloss >= 1000 ? (result.systemCablePloss / 1000).toFixed(2) + ' kW' : result.systemCablePloss.toFixed(0) + ' W'}`)
  y += 4

  // === Physical Layout ===
  sectionTitle('PHYSICAL LAYOUT')
  kvRow('Orientation', layout.orientation)
  kvRow('Tilt Angle', `${layout.tilt}°`)
  kvRow('String Array', `${result.wString.toFixed(2)}m × ${result.hString.toFixed(2)}m`)
  kvRow('Total Array', `${result.wArray.toFixed(2)}m × ${result.hArray.toFixed(2)}m`)
  kvRow('Total Area', `${result.totalArea.toFixed(1)} m²`)
  kvRow('Ground Area', `${result.groundArea.toFixed(1)} m²`)
  kvRow('Total Weight', `${result.totalWeight.toFixed(0)} kg`)
  y += 4

  // === Safety Checklist ===
  sectionTitle('SAFETY CHECKLIST')
  const sortedChecks = Object.values(checks).sort((a, b) => {
    const sv: Record<string, number> = { fail: 3, warning: 2, pass: 1 }
    return sv[b.status] - sv[a.status]
  })

  for (const c of sortedChecks) {
    if (y > 265) { doc.addPage(); y = margin }
    const statusColor = c.status === 'pass' ? '#10b981' : c.status === 'warning' ? '#f59e0b' : '#f43f5e'
    doc.setFontSize(11)
    doc.setTextColor('#f8fafc')
    doc.text(c.title, margin, y)
    y += 4.5
    doc.setFontSize(8)
    doc.setTextColor('#94a3b8')
    doc.text(c.formula, margin + 2, y)
    y += 4
    doc.text(c.detail, margin + 2, y)
    y += 4
    doc.setTextColor(statusColor)
    doc.setFontSize(9)
    doc.text(c.margin, margin + 2, y)
    y += 7
  }

  // === Signature ===
  y = Math.max(y, 265)
  doc.setDrawColor('#64748b')
  doc.setLineWidth(0.3)
  doc.line(margin, y, pageW - margin, y)
  doc.setFontSize(9)
  doc.setTextColor('#64748b')
  doc.text('HelioString v2.0 | React+TS | Report generated by HelioString', margin, y + 6)
  doc.text('This report is for engineering reference. Always verify with a licensed PV engineer.', margin, y + 12)

  return doc
}
