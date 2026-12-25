import jsPDF from 'jspdf'
import * as XLSX from 'xlsx'
import {
  CableBreakerInput,
  CableBreakerResult,
  InstallMethod,
} from '../engine/cableBreakerCalc'

const INSTALL_LABELS: Record<InstallMethod, string> = {
  air: 'Free Air / Ladder',
  tray: 'Perforated Cable Tray',
  conduit: 'In Conduit / Pipe',
  buried: 'Direct Buried',
}

function getUpsizedLabel(reason: CableBreakerResult['upsizedReason']): string {
  switch (reason) {
    case 'vdrop':
      return 'Auto-upsized for V-Drop target'
    case 'breaker_coord':
      return 'Auto-upsized for Iz >= In coordination'
    case 'manual':
      return 'Manual cable size override'
    case 'ampacity':
    default:
      return 'Auto (KHA ampacity optimal)'
  }
}

function formatKv(voltageV: number): string {
  const kv = voltageV / 1000
  return Number.isInteger(kv) ? `${kv}` : kv.toFixed(1)
}

function formatPowerLoss(lossW: number): string {
  if (lossW >= 1000) return `${(lossW / 1000).toFixed(2)} kW`
  return `${lossW.toFixed(1)} W`
}

/**
 * jsPDF's standard Helvetica font only supports Latin-1/WinAnsi.
 * Normalize mathematical symbols and emoji prefixes so PDF output never renders garbled glyphs.
 */
function sanitizePdfText(text: string): string {
  return text
    .replace(/✅/g, '[OK]')
    .replace(/⚠️|⚠/g, '[WARN]')
    .replace(/ℹ️|ℹ/g, '[INFO]')
    .replace(/⚡/g, '[MARGINAL]')
    .replace(/📉/g, '[VDROP]')
    .replace(/🔌/g, '[PROT]')
    .replace(/🔀/g, '[PARALLEL]')
    .replace(/🌡️|🌡/g, '[DERATE]')
    .replace(/📋/g, '[CALC]')
    .replace(/🏭/g, '[TRAFO]')
    .replace(/√3/g, 'sqrt(3)')
    .replace(/√/g, 'sqrt')
    .replace(/φ/g, 'phi')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/÷/g, '/')
    .replace(/·/g, ' * ')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
}

export function exportCableBreakerPDF(
  input: CableBreakerInput,
  result: CableBreakerResult,
): void {
  if (!result.isReady) return

  const doc = new jsPDF('p', 'mm', 'a4')
  const pageW = 210
  const pageH = 297
  const margin = 15
  const rightCol = pageW - margin
  let y = margin

  const solarOr = '#f59e0b'
  const cyan = '#06b6d4'
  const textLight = '#f8fafc'
  const textMuted = '#94a3b8'

  function paintDarkPageBackground() {
    doc.setFillColor(8, 13, 26)
    doc.rect(0, 0, pageW, pageH, 'F')
  }

  function ensureSpace(neededMm: number) {
    if (y + neededMm > pageH - 18) {
      doc.addPage()
      paintDarkPageBackground()
      y = margin
    }
  }

  function sectionTitle(title: string) {
    ensureSpace(16)
    doc.setFontSize(12)
    doc.setTextColor(cyan)
    doc.text(title, margin, y)
    y += 3
    doc.setDrawColor(solarOr)
    doc.setLineWidth(0.45)
    doc.line(margin, y, rightCol, y)
    y += 6
  }

  function kvRow(key: string, val: string, valueColor?: string) {
    ensureSpace(7)
    doc.setFontSize(9.5)
    doc.setTextColor(textMuted)
    doc.text(sanitizePdfText(key), margin, y)
    doc.setTextColor(valueColor || textLight)
    doc.text(sanitizePdfText(val), rightCol, y, { align: 'right' })
    y += 5.5
  }

  // === Page 1 Dark Solar Header Banner ===
  paintDarkPageBackground()
  doc.setFillColor(15, 22, 38)
  doc.rect(0, 0, pageW, 46, 'F')
  doc.setDrawColor(solarOr)
  doc.setLineWidth(0.8)
  doc.line(0, 46, pageW, 46)

  doc.setFontSize(22)
  doc.setTextColor(solarOr)
  doc.text('HelioString', margin, 18)

  doc.setFontSize(11)
  doc.setTextColor(textLight)
  doc.text('Cable & Breaker Sizing Engineering Report', margin, 26)

  doc.setFontSize(8.5)
  doc.setTextColor(textMuted)
  const modeSummary =
    result.systemMode === 'dc'
      ? `DC PV System (${input.dcInputMode === 'power' ? 'DC Feeder kW' : 'PV String Isc x Np'})`
      : `AC System (${result.phases}-Phase ${input.voltageOption === 'mv' ? 'MV' : 'LV'})`
  doc.text(
    `Mode: ${modeSummary}  |  Generated: ${new Date().toLocaleString('en-ID', { timeZone: 'Asia/Jakarta' })}`,
    margin,
    34,
  )

  // Status Badge
  const statusRgb: [number, number, number] =
    result.overallStatus === 'ok'
      ? [16, 185, 129]
      : result.overallStatus === 'warning'
        ? [245, 158, 11]
        : [244, 63, 94]
  const statusText =
    result.overallStatus === 'ok'
      ? 'STATUS: OK'
      : result.overallStatus === 'warning'
        ? 'STATUS: WARNING'
        : 'STATUS: OVERLOAD'

  doc.setFillColor(statusRgb[0], statusRgb[1], statusRgb[2])
  doc.roundedRect(rightCol - 44, 13, 44, 10, 2, 2, 'F')
  doc.setFontSize(8.5)
  doc.setTextColor('#ffffff')
  doc.text(statusText, rightCol - 22, 19.5, { align: 'center' })

  y = 56

  // === 1. Input Summary ===
  sectionTitle('1. INPUT PARAMETERS SUMMARY')
  kvRow('System Mode', modeSummary, solarOr)
  kvRow('Nominal / Operating Voltage', result.voltageLabel)

  if (result.systemMode === 'dc') {
    if (input.dcInputMode === 'power') {
      kvRow('DC Feeder Power', `${result.powerKw.toFixed(2)} kW`)
    } else {
      kvRow(
        'String Isc x Parallel Strings',
        `${(input.stringIsc ?? 0).toFixed(2)} A x ${input.stringCount ?? 1} strings`,
      )
      kvRow('Equivalent Array Power', `${result.powerKw.toFixed(2)} kW`)
    }
    kvRow('Protection Voltage Class', `${input.dcVocClass ?? 1500} V DC`)
    const isPv156 = input.dcInputMode !== 'power' && input.dcSafetyMode !== 'feeder_125'
    kvRow(
      'DC Safety Factor',
      `${result.safetyFactorUsed.toFixed(2)}x (${isPv156 ? 'IEC 62548 PV' : 'DC Feeder'})`,
    )
  } else {
    kvRow('Load / Inverter Power', `${result.powerKw.toFixed(2)} kW`)
    kvRow('Power Factor (cos phi)', result.cosPhi.toFixed(2))
    kvRow(
      'Breaker Factor',
      input.voltageOption === 'mv'
        ? '1.25x (MV HRC Fuse / VCB)'
        : input.breakerLoadType === 'general'
          ? '1.00x (General Load)'
          : '1.25x (PV / Continuous)',
    )
  }

  kvRow('Cable Brand & Conductor', `${result.cableBrandLabel} - ${result.conductorLabel}`)
  kvRow('Cable Insulation / Type', result.cableType)
  kvRow('Cable Length (one-way)', `${input.cableLength} m`)
  kvRow('Installation Method', INSTALL_LABELS[input.installMethod])
  kvRow('Ambient Temperature', `${input.ambientTemp} °C`)
  const vdropTarget = input.maxVdropTarget ?? (result.systemMode === 'dc' ? 2.0 : 3.0)
  kvRow('Max V-Drop Target', `${vdropTarget.toFixed(1)} %`)
  kvRow(
    'Cable Size Mode',
    input.cableSizeOverride && input.cableSizeOverride !== 'auto'
      ? `Manual (${input.cableSizeOverride} mm²)`
      : 'Auto (Recommended - Vdrop + KHA)',
  )
  y += 4

  // === 2. Engineering Breakdown ===
  sectionTitle('2. CABLE, DERATING, V-DROP & PROTECTION BREAKDOWN')
  kvRow('Current Formula', result.currentFormulaText)
  kvRow('Design Current (In)', `${result.designCurrent.toFixed(2)} A`, solarOr)
  kvRow(
    `Factored Current (${result.safetyFactorUsed.toFixed(2)}x)`,
    `${result.designCurrentSF.toFixed(2)} A`,
  )
  const cableConfig =
    result.recommendedParallel > 1
      ? `${result.recommendedParallel}x ${result.selectedCableSize} mm²`
      : `1x ${result.selectedCableSize} mm²`
  kvRow('Recommended Cable', cableConfig, solarOr)
  kvRow('Sizing Criterion', getUpsizedLabel(result.upsizedReason))
  kvRow('Base Ampacity / Core', `${result.cableCurrentRatingPerCore} A`)
  kvRow('Derated Ampacity / Core', `${result.cableDeratedAmpacity.toFixed(1)} A`)
  kvRow('Total Cable Ampacity (KHA)', `${result.cableTotalAmpacity.toFixed(1)} A`)
  kvRow(
    'Ampacity Utilization',
    `${result.ampacityUtilization.toFixed(1)} %`,
    result.ampacityUtilization > 100
      ? '#f43f5e'
      : result.ampacityUtilization > 85
        ? '#f59e0b'
        : '#10b981',
  )
  kvRow(
    'Voltage Drop',
    `${result.voltageDrop.toFixed(2)} V (${result.voltageDropPercent.toFixed(2)} %)`,
    result.voltageDropPercent > vdropTarget ? '#f59e0b' : '#10b981',
  )
  kvRow(
    'Active Power Loss',
    `${formatPowerLoss(result.powerLossW)} (${result.powerLossPct.toFixed(2)} %)`,
  )
  kvRow(
    'Recommended Protection',
    `${result.recommendedBreaker} A - ${result.protectionDeviceLabel}`,
    '#10b981',
  )
  kvRow('Protection Margin over In', `${result.breakerMargin.toFixed(0)} %`)
  kvRow('Cable Thermal Capacity (I2t)', `${result.cableThermalCapacity.toExponential(2)} A2s`)

  if (result.systemMode === 'ac' && input.voltageOption === 'mv') {
    y += 4
    sectionTitle('3. MV DISTRIBUTION TRANSFORMER (SPLN NO.50/1997)')
    kvRow('Apparent Power (S)', `${result.apparentPowerKVA.toFixed(1)} kVA`)
    kvRow('Required Transformer (80% load)', `${result.transformerRequiredKVA.toFixed(1)} kVA`)
    kvRow(
      'Recommended Transformer',
      `${result.recommendedTransformerKVA} kVA (${formatKv(result.voltage)} kV - 3-phase)`,
      solarOr,
    )
  }

  // === Notes & Warnings ===
  if (result.messages.length > 0) {
    y += 4
    const notesIdx = result.systemMode === 'ac' && input.voltageOption === 'mv' ? '4' : '3'
    sectionTitle(`${notesIdx}. ENGINEERING NOTES & COMPLIANCE`)
    doc.setFontSize(8.5)
    for (const msg of result.messages) {
      const clean = sanitizePdfText(msg)
      const wrapped = doc.splitTextToSize(`- ${clean}`, pageW - margin * 2) as string[]
      ensureSpace(wrapped.length * 4.5 + 2)
      doc.setTextColor(
        clean.startsWith('[WARN]') || clean.startsWith('[VDROP]')
          ? '#f59e0b'
          : clean.startsWith('[OK]')
            ? '#10b981'
            : textLight,
      )
      doc.text(wrapped, margin, y)
      y += wrapped.length * 4.5 + 1.5
    }
  }

  // === Standards Footer ===
  const footerY = Math.max(y + 6, pageH - 18)
  if (footerY > pageH - 14) {
    doc.addPage()
    paintDarkPageBackground()
    y = pageH - 18
  } else {
    y = footerY
  }
  doc.setDrawColor('#475569')
  doc.setLineWidth(0.3)
  doc.line(margin, y, rightCol, y)
  doc.setFontSize(7.5)
  doc.setTextColor(textMuted)
  doc.text(
    'Standards: PUIL 2011 §5.5 | IEC 60364-5-52 | IEC 60364-7-712 | IEC 60947-2 | IEC 60269-6 | EN 50618 | SPLN 42-10 / No.50',
    margin,
    y + 5,
  )
  doc.text(
    'HelioString v2.1 | Engineering Reference Only - Always verify final design with a licensed electrical engineer.',
    margin,
    y + 9.5,
  )

  doc.save(`helio-cable-breaker-${result.systemMode}-${Date.now()}.pdf`)
}

export function exportCableBreakerXLSX(
  input: CableBreakerInput,
  result: CableBreakerResult,
): void {
  if (!result.isReady) return

  const vdropTarget = input.maxVdropTarget ?? (result.systemMode === 'dc' ? 2.0 : 3.0)
  const modeSummary =
    result.systemMode === 'dc'
      ? `DC PV System (${input.dcInputMode === 'power' ? 'DC Feeder kW' : 'PV String Isc × Np'})`
      : `AC System (${result.phases}-Phase ${input.voltageOption === 'mv' ? 'MV' : 'LV'})`

  const rows: (string | number)[][] = [
    ['HELIOSTRING — CABLE & BREAKER SIZING REPORT', '', ''],
    ['Generated', new Date().toLocaleString('en-ID', { timeZone: 'Asia/Jakarta' }), 'Asia/Jakarta'],
    ['Overall Status', result.overallStatus.toUpperCase(), ''],
    [],
    ['INPUT PARAMETERS', 'Value', 'Unit / Notes'],
    ['System Mode', modeSummary, ''],
    ['Nominal / Operating Voltage', result.voltageLabel, `${result.voltage} V`],
  ]

  if (result.systemMode === 'dc') {
    if (input.dcInputMode === 'power') {
      rows.push(['DC Feeder Power', result.powerKw, 'kW'])
    } else {
      rows.push(['String Isc', input.stringIsc ?? 0, 'A'])
      rows.push(['Parallel Strings (Np)', input.stringCount ?? 1, 'strings'])
      rows.push(['Equivalent Array Power', result.powerKw, 'kW'])
    }
    rows.push(['Protection Voltage Class', input.dcVocClass ?? 1500, 'V DC'])
    const isPv156 = input.dcInputMode !== 'power' && input.dcSafetyMode !== 'feeder_125'
    rows.push([
      'DC Safety Factor Mode',
      result.safetyFactorUsed,
      isPv156 ? '1.56× IEC 62548 PV' : '1.25× DC Feeder',
    ])
  } else {
    rows.push(['Load / Inverter Power', result.powerKw, 'kW'])
    rows.push(['Power Factor (cos φ)', result.cosPhi, ''])
    rows.push([
      'Breaker Factor Mode',
      result.breakerFactorUsed,
      input.voltageOption === 'mv'
        ? '1.25× MV HRC Fuse / VCB'
        : input.breakerLoadType === 'general'
          ? '1.00× General Load'
          : '1.25× PV / Continuous',
    ])
  }

  rows.push(
    ['Cable Brand', result.cableBrandLabel, ''],
    ['Conductor Material', result.conductorLabel, ''],
    ['Cable Insulation / Type', result.cableType, ''],
    ['Cable Length (one-way)', input.cableLength, 'm'],
    ['Installation Method', INSTALL_LABELS[input.installMethod], 'IEC 60364-5-52'],
    ['Ambient Temperature', input.ambientTemp, '°C'],
    ['Max V-Drop Target', vdropTarget, '%'],
    [
      'Cable Size Selection',
      input.cableSizeOverride && input.cableSizeOverride !== 'auto'
        ? `${input.cableSizeOverride} mm²`
        : 'Auto',
      getUpsizedLabel(result.upsizedReason),
    ],
    [],
    ['CALCULATION RESULTS', 'Value', 'Unit / Notes'],
    ['Current Formula', result.currentFormulaText, ''],
    ['Design Current (In)', result.designCurrent, 'A'],
    ['Factored Design Current (In × SF)', result.designCurrentSF, `A (SF = ${result.safetyFactorUsed}×)`],
    [
      'Recommended Cable Configuration',
      result.recommendedParallel > 1
        ? `${result.recommendedParallel}× ${result.selectedCableSize} mm²`
        : `1× ${result.selectedCableSize} mm²`,
      getUpsizedLabel(result.upsizedReason),
    ],
    ['Selected Cable Cross-Section', result.selectedCableSize, 'mm²'],
    ['Parallel Runs per Phase/Pole', result.recommendedParallel, 'runs'],
    ['Base Ampacity per Core', result.cableCurrentRatingPerCore, 'A @ 30°C'],
    ['Derated Ampacity per Core', result.cableDeratedAmpacity, 'A'],
    ['Total Cable Ampacity (KHA)', result.cableTotalAmpacity, 'A'],
    ['Ampacity Utilization', result.ampacityUtilization, '%'],
    ['Voltage Drop', result.voltageDrop, 'V'],
    ['Voltage Drop (%)', result.voltageDropPercent, `% (Target ≤ ${vdropTarget.toFixed(1)}%)`],
    ['Active Power Loss', result.powerLossW, 'W'],
    ['Active Power Loss (%)', result.powerLossPct, '%'],
    ['Recommended Protection Rating', result.recommendedBreaker, 'A'],
    ['Protection Device Type', result.protectionDeviceLabel, ''],
    ['Breaker Margin over In', result.breakerMargin, '%'],
    ['Cable Thermal Capacity (I²t)', result.cableThermalCapacity, 'A²s (Adiabatic IEC 60949)'],
  )

  if (result.systemMode === 'ac' && input.voltageOption === 'mv') {
    rows.push(
      ['Apparent Power (S)', result.apparentPowerKVA, 'kVA'],
      ['Transformer Required (@ 80% load)', result.transformerRequiredKVA, 'kVA'],
      [
        'Recommended Transformer',
        result.recommendedTransformerKVA,
        `kVA · ${formatKv(result.voltage)} kV · 3-phase · SPLN No.50/1997`,
      ],
    )
  }

  if (result.messages.length > 0) {
    rows.push([], ['SYSTEM NOTES & WARNINGS', '', ''])
    for (const msg of result.messages) {
      rows.push([msg, '', ''])
    }
  }

  rows.push(
    [],
    [
      'Standards Reference',
      'PUIL 2011 §5.5, IEC 60364-5-52, IEC 60364-7-712, IEC 60947-2, IEC 60269-6, EN 50618, SPLN 42-10 / No.50',
      '',
    ],
  )

  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [
    { wch: 36 },
    { wch: 28 },
    { wch: 46 },
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Cable & Breaker')
  XLSX.writeFile(wb, `helio-cable-breaker-${result.systemMode}-${Date.now()}.xlsx`)
}
