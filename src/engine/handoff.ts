import { AppConfig, CalculationResult } from './types'
import { CableBreakerPrefill } from './cableBreakerCalc'
import { CABLE_DB, CableItem } from './cableTrayData'

export interface CableTrayPrefill {
  seq: number
  sourceLabel: string
  items: CableItem[]
}

const PV_CABLE_POINTS: { size: number; name: string; od: number }[] = CABLE_DB
  .filter(c => c.name.startsWith('PV H1Z2Z2-K'))
  .map(c => {
    const match = c.name.match(/1\s*x\s*([\d.]+)\s*mm²/i)
    return {
      size: match ? parseFloat(match[1]) : 0,
      name: c.name,
      od: c.od,
    }
  })
  .filter(p => p.size > 0)
  .sort((a, b) => a.size - b.size)

function resolvePvCableSpec(sizeMm2: number): { name: string; od: number } {
  if (!Number.isFinite(sizeMm2) || sizeMm2 <= 0) {
    const fallback = PV_CABLE_POINTS.find(p => p.size === 6)
    return fallback ? { name: fallback.name, od: fallback.od } : { name: 'PV H1Z2Z2-K 1 x 6 mm²', od: 6.1 }
  }

  const exact = PV_CABLE_POINTS.find(p => Math.abs(p.size - sizeMm2) < 0.01)
  if (exact) {
    return { name: exact.name, od: exact.od }
  }

  let od = 6.1
  if (PV_CABLE_POINTS.length >= 2) {
    if (sizeMm2 <= PV_CABLE_POINTS[0].size) {
      od = PV_CABLE_POINTS[0].od
    } else if (sizeMm2 >= PV_CABLE_POINTS[PV_CABLE_POINTS.length - 1].size) {
      const last = PV_CABLE_POINTS[PV_CABLE_POINTS.length - 1]
      const prev = PV_CABLE_POINTS[PV_CABLE_POINTS.length - 2]
      const slope = (last.od - prev.od) / (last.size - prev.size)
      od = Math.round((last.od + slope * (sizeMm2 - last.size)) * 10) / 10
    } else {
      for (let i = 0; i < PV_CABLE_POINTS.length - 1; i++) {
        const lo = PV_CABLE_POINTS[i]
        const hi = PV_CABLE_POINTS[i + 1]
        if (sizeMm2 > lo.size && sizeMm2 < hi.size) {
          const ratio = (sizeMm2 - lo.size) / (hi.size - lo.size)
          od = Math.round((lo.od + ratio * (hi.od - lo.od)) * 10) / 10
          break
        }
      }
    }
  }

  const sizeStr = Number.isInteger(sizeMm2) ? String(sizeMm2) : sizeMm2.toFixed(1)
  return { name: `PV H1Z2Z2-K 1 x ${sizeStr} mm²`, od }
}

export function buildAcCablePrefill(
  config: AppConfig,
  result: CalculationResult,
  seq: number,
): CableBreakerPrefill {
  const acVoltageV = config.inverter.acPwr >= 150 ? 800 : 400
  return {
    seq,
    sourceLabel: `PV String Configurator (${config.inverter.manufacturer} ${config.inverter.name} · ${result.activeMppts} MPPT · ${config.inverter.acPwr} kW AC)`,
    patch: {
      systemMode: 'ac',
      voltageOption: 'lv',
      phases: 3,
      acVoltageV,
      powerKw: config.inverter.acPwr,
      cosPhi: 0.95,
      breakerLoadType: 'continuous_pv',
      ambientTemp: Math.max(15, Math.min(70, Math.round(config.site.tempMax))),
      maxVdropTarget: 3.0,
      cableSizeOverride: 'auto',
    },
  }
}

export function buildDcCablePrefill(
  config: AppConfig,
  result: CalculationResult,
  seq: number,
): CableBreakerPrefill {
  const maxStringsPerMppt = Math.max(...config.string.mpptStrings, 1)
  const dcVocClass: 1000 | 1500 = result.vocColdString > 1000 ? 1500 : 1000
  return {
    seq,
    sourceLabel: `PV String Configurator (${config.module.manufacturer} ${config.module.name} · ${maxStringsPerMppt} str/MPPT)`,
    patch: {
      systemMode: 'dc',
      dcInputMode: 'isc',
      dcVoltageV: Math.round(result.operatingVmpString),
      dcVocClass,
      stringIsc: config.module.isc,
      stringCount: maxStringsPerMppt,
      dcSafetyMode: 'pv_156',
      conductor: config.cable.material === 'aluminum' ? 'al' : 'cu',
      cableLength: Math.max(1, config.cable.length),
      ambientTemp: Math.max(15, Math.min(70, Math.round(config.site.tempMax))),
      maxVdropTarget: 2.0,
      cableSizeOverride: 'auto',
    },
  }
}

export function buildDcTrayPrefill(
  config: AppConfig,
  result: CalculationResult,
  seq: number,
): CableTrayPrefill {
  const pvSpec = resolvePvCableSpec(config.cable.size)
  const gndEntry = CABLE_DB.find(c => c.name === 'NYAF 1 x 16 mm²')
  const pvCores = Math.max(1, result.totalStrings) * 2

  return {
    seq,
    sourceLabel: `PV String Configurator (${result.totalStrings} strings → ${pvCores} PV cores + 1 PE)`,
    items: [
      { uid: 1, name: pvSpec.name, od: pvSpec.od, qty: pvCores },
      { uid: 2, name: gndEntry?.name ?? 'NYAF 1 x 16 mm²', od: gndEntry?.od ?? 7.5, qty: 1 },
    ],
  }
}
