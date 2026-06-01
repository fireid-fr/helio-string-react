import { AppConfig } from '../engine/types'

export interface DemoPreset {
  name: string
  description: string
  config: AppConfig
}

export const demoPresets: Record<string, DemoPreset> = {
  'small-roof': {
    name: 'Residential High-Voltage',
    description: 'Trina 440W + Huawei 10KTL — Optimal for residential roof',
    config: {
      site: { tempMin: -5, tempMax: 38, irradiance: 1000, tempMethod: 'noct', manualCellTemp: 70 },
      module: { id: 'trina-440', manufacturer: 'Trina', name: 'Vertex S+ 440W', pmp: 440, voc: 52.2, vmp: 44.0, isc: 10.67, imp: 10.01, noct: 43, tcVoc: -0.24, tcPmp: -0.30, tcIsc: 0.04, height: 1762, width: 1134, weight: 21.0 },
      inverter: { id: 'huawei-10k', manufacturer: 'Huawei', name: 'SUN2000-10KTL', maxVdc: 1100, minVmppt: 140, maxVmppt: 980, maxI: 13.5, maxIsc: 19.5, maxInputA: 13.5, acPwr: 10.0, mppts: 2, inputsPerMppt: 1 },
      cable: { length: 30, size: 4, material: 'copper' },
      layout: { modHeight: 1762, modWidth: 1134, modWeight: 21.0, orientation: 'portrait', rows: 1, columns: 1, modGap: 20, rowGap: 50, stringGap: 500, tilt: 15 },
      string: { mpptNs: [18, 18], mpptStrings: [1, 1] }
    }
  },
  'commercial': {
    name: 'Commercial High-Current',
    description: 'JA 550W + Sungrow SG50CX — 112 modules @ 1.23 DC/AC',
    config: {
      site: { tempMin: -10, tempMax: 40, irradiance: 1000, tempMethod: 'noct', manualCellTemp: 70 },
      module: { id: 'ja-550', manufacturer: 'JA Solar', name: 'DeepBlue 3.0 550W', pmp: 550, voc: 49.90, vmp: 41.96, isc: 14.00, imp: 13.11, noct: 45, tcVoc: -0.275, tcPmp: -0.35, tcIsc: 0.045, height: 2278, width: 1134, weight: 28.6 },
      inverter: { id: 'sungrow-sg50cx', manufacturer: 'Sungrow', name: 'SG50CX', maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 45.0, maxInputA: 30.0, acPwr: 50.0, mppts: 5, inputsPerMppt: 2 },
      cable: { length: 60, size: 6, material: 'copper' },
      layout: { modHeight: 2278, modWidth: 1134, modWeight: 28.6, orientation: 'portrait', rows: 1, columns: 1, modGap: 20, rowGap: 50, stringGap: 500, tilt: 15 },
      string: { mpptNs: [16, 16, 16, 16, 16], mpptStrings: [2, 2, 1, 1, 1] }
    }
  },
  'utility': {
    name: 'Utility Scale',
    description: 'Jinko 575W + Huawei 115KTL — 266 modules @ 1.33 DC/AC',
    config: {
      site: { tempMin: -10, tempMax: 40, irradiance: 1000, tempMethod: 'noct', manualCellTemp: 70 },
      module: { id: 'jinko-575', manufacturer: 'Jinko', name: 'Tiger Neo 575W', pmp: 575, voc: 51.02, vmp: 42.22, isc: 14.25, imp: 13.62, noct: 45, tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 2278, width: 1134, weight: 28.0 },
      inverter: { id: 'huawei-115k', manufacturer: 'Huawei', name: 'SUN2000-115KTL', maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 40.0, maxInputA: 20.0, acPwr: 115.0, mppts: 10, inputsPerMppt: 2 },
      cable: { length: 80, size: 6, material: 'copper' },
      layout: { modHeight: 2278, modWidth: 1134, modWeight: 28.0, orientation: 'portrait', rows: 1, columns: 1, modGap: 20, rowGap: 50, stringGap: 500, tilt: 15 },
      string: { mpptNs: [19, 19, 19, 19, 19, 19, 19, 19, 19, 19], mpptStrings: [2, 2, 2, 2, 1, 1, 1, 1, 1, 1] }
    }
  }
}

export function getDefaultConfig(): AppConfig {
  const d = demoPresets['utility']
  return JSON.parse(JSON.stringify(d.config)) // deep clone
}
