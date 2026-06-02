import { ModuleSpec } from '../engine/types'

export const modulePresets: Record<string, ModuleSpec> = {
  'trina-440': {
    id: 'trina-440', manufacturer: 'Trina', name: 'Vertex S+ 440W',
    pmp: 440, voc: 52.2, vmp: 44.0, isc: 10.67, imp: 10.01, noct: 43,
    tcVoc: -0.24, tcPmp: -0.30, tcIsc: 0.04, height: 1762, width: 1134, weight: 21.0
  },
  'trina-580': {
    id: 'trina-580', manufacturer: 'Trina', name: 'Vertex N 580W',
    pmp: 580, voc: 47.7, vmp: 39.9, isc: 15.35, imp: 14.54, noct: 43,
    tcVoc: -0.24, tcPmp: -0.30, tcIsc: 0.04, height: 2384, width: 1134, weight: 30.0
  },
  'trina-620': {
    id: 'trina-620', manufacturer: 'Trina', name: 'Vertex N 620W',
    pmp: 620, voc: 47.9, vmp: 40.1, isc: 16.36, imp: 15.46, noct: 43,
    tcVoc: -0.24, tcPmp: -0.30, tcIsc: 0.04, height: 2384, width: 1134, weight: 30.5
  },
  'trina-700': {
    id: 'trina-700', manufacturer: 'Trina', name: 'Vertex N 700W',
    pmp: 700, voc: 47.9, vmp: 40.2, isc: 18.43, imp: 17.41, noct: 43,
    tcVoc: -0.24, tcPmp: -0.30, tcIsc: 0.04, height: 2384, width: 1303, weight: 38.3
  },
  'jinko-440': {
    id: 'jinko-440', manufacturer: 'Jinko', name: 'Tiger Neo 440W',
    pmp: 440, voc: 39.38, vmp: 32.81, isc: 13.99, imp: 13.41, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 1722, width: 1134, weight: 22.0
  },
  'jinko-575': {
    id: 'jinko-575', manufacturer: 'Jinko', name: 'Tiger Neo 575W',
    pmp: 575, voc: 51.02, vmp: 42.22, isc: 14.25, imp: 13.62, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 2278, width: 1134, weight: 28.0
  },
  'jinko-625': {
    id: 'jinko-625', manufacturer: 'Jinko', name: 'Tiger Neo 625W',
    pmp: 625, voc: 55.65, vmp: 46.23, isc: 14.21, imp: 13.52, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 2465, width: 1134, weight: 34.0
  },
  'jinko-720-bdv': {
    id: 'jinko-720-bdv', manufacturer: 'Jinko', name: 'Tiger Neo 720W BDV',
    pmp: 720, voc: 49.04, vmp: 40.89, isc: 18.67, imp: 17.61, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 2465, width: 1134, weight: 34.0
  },
  'jinko-730-bdv': {
    id: 'jinko-730-bdv', manufacturer: 'Jinko', name: 'Tiger Neo 730W BDV',
    pmp: 730, voc: 49.36, vmp: 41.11, isc: 18.81, imp: 17.76, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.045, height: 2465, width: 1134, weight: 34.0
  },
  'ja-550': {
    id: 'ja-550', manufacturer: 'JA Solar', name: 'DeepBlue 3.0 550W',
    pmp: 550, voc: 49.90, vmp: 41.96, isc: 14.00, imp: 13.11, noct: 45,
    tcVoc: -0.275, tcPmp: -0.35, tcIsc: 0.045, height: 2278, width: 1134, weight: 28.6
  },
  'ja-620': {
    id: 'ja-620', manufacturer: 'JA Solar', name: 'DeepBlue 4.0 Pro 620W',
    pmp: 620, voc: 53.02, vmp: 44.20, isc: 14.71, imp: 14.03, noct: 45,
    tcVoc: -0.25, tcPmp: -0.30, tcIsc: 0.046, height: 2465, width: 1134, weight: 34.0
  },
  'ja-630': {
    id: 'ja-630', manufacturer: 'JA Solar', name: 'DeepBlue 4.0 Pro 630W',
    pmp: 630, voc: 56.15, vmp: 47.05, isc: 14.01, imp: 13.29, noct: 45,
    tcVoc: -0.25, tcPmp: -0.30, tcIsc: 0.046, height: 2465, width: 1134, weight: 34.0
  },
  'longi-430': {
    id: 'longi-430', manufacturer: 'Longi', name: 'Hi-MO 430W',
    pmp: 430, voc: 38.9, vmp: 32.4, isc: 14.0, imp: 13.27, noct: 45,
    tcVoc: -0.25, tcPmp: -0.29, tcIsc: 0.05, height: 1722, width: 1134, weight: 20.8
  }
}

export const modulePresetList = Object.values(modulePresets)

export function getModulePreset(id: string): ModuleSpec | undefined {
  return modulePresets[id]
}

export const DEFAULT_MODULE_ID = 'jinko-575'
export const DEFAULT_MODULE = modulePresets[DEFAULT_MODULE_ID]
