import { InverterSpec } from '../engine/types'

// All values verified against manufacturer datasheets where available.
// maxInputA = max current per physical input terminal.
// maxI = max operating current per MPPT (all inputs combined).
// inputsPerMppt = number of physical DC input pairs per MPPT tracker.
export const inverterPresets: Record<string, InverterSpec> = {
  'huawei-10k': {
    id: 'huawei-10k', manufacturer: 'Huawei', name: 'SUN2000-10KTL',
    maxVdc: 1100, minVmppt: 140, maxVmppt: 980, maxI: 13.5, maxIsc: 19.5,
    maxInputA: 13.5, acPwr: 10.0, mppts: 2, inputsPerMppt: 1
  },
  'huawei-50k': {
    id: 'huawei-50k', manufacturer: 'Huawei', name: 'SUN2000-50KTL',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 43.0,
    maxInputA: 20.0, acPwr: 50.0, mppts: 4, inputsPerMppt: 2
  },
  'huawei-100k': {
    id: 'huawei-100k', manufacturer: 'Huawei', name: 'SUN2000-100KTL',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 40.0,
    maxInputA: 20.0, acPwr: 100.0, mppts: 10, inputsPerMppt: 2
  },
  'huawei-115k': {
    id: 'huawei-115k', manufacturer: 'Huawei', name: 'SUN2000-115KTL',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 40.0,
    maxInputA: 20.0, acPwr: 115.0, mppts: 10, inputsPerMppt: 2
  },
  'huawei-330k': {
    id: 'huawei-330k', manufacturer: 'Huawei', name: 'SUN2000-330KTL',
    maxVdc: 1500, minVmppt: 500, maxVmppt: 1500, maxI: 65.0, maxIsc: 115.0,
    maxInputA: 20.0, acPwr: 330.0, mppts: 6, inputsPerMppt: 4
  },
  'hopewind-45k': {
    id: 'hopewind-45k', manufacturer: 'Hopewind', name: 'HSNV45K-L-G01',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 45.0, maxIsc: 60.0,
    maxInputA: 15.0, acPwr: 45.0, mppts: 4, inputsPerMppt: 3
  },
  'hopewind-110k': {
    id: 'hopewind-110k', manufacturer: 'Hopewind', name: 'HSNV110K-G01',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 65.0, maxIsc: 100.0,
    maxInputA: 20.0, acPwr: 110.0, mppts: 4, inputsPerMppt: 5
  },
  'hopewind-125k': {
    id: 'hopewind-125k', manufacturer: 'Hopewind', name: 'HSNV125K-G01',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 65.0, maxIsc: 97.5,
    maxInputA: 20.0, acPwr: 125.0, mppts: 6, inputsPerMppt: 4
  },
  'hopewind-350k': {
    id: 'hopewind-350k', manufacturer: 'Hopewind', name: 'HSHV350K-G02',
    maxVdc: 1500, minVmppt: 500, maxVmppt: 1500, maxI: 65.0, maxIsc: 97.5,
    maxInputA: 20.0, acPwr: 350.0, mppts: 8, inputsPerMppt: 4
  },
  'hopewind-385k': {
    id: 'hopewind-385k', manufacturer: 'Hopewind', name: 'HSHV385K-G02',
    maxVdc: 1500, minVmppt: 500, maxVmppt: 1500, maxI: 65.0, maxIsc: 97.5,
    maxInputA: 20.0, acPwr: 385.0, mppts: 8, inputsPerMppt: 4
  },
  'sungrow-sg10': {
    id: 'sungrow-sg10', manufacturer: 'Sungrow', name: 'SG10RT',
    maxVdc: 1100, minVmppt: 180, maxVmppt: 1000, maxI: 12.5, maxIsc: 16.0,
    maxInputA: 12.5, acPwr: 10.0, mppts: 2, inputsPerMppt: 1
  },
  'sungrow-sg33cx': {
    id: 'sungrow-sg33cx', manufacturer: 'Sungrow', name: 'SG33CX',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 26.0, maxIsc: 40.0,
    maxInputA: 30.0, acPwr: 33.0, mppts: 3, inputsPerMppt: 2
  },
  'sungrow-sg50cx': {
    id: 'sungrow-sg50cx', manufacturer: 'Sungrow', name: 'SG50CX',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 30.0, maxIsc: 45.0,
    maxInputA: 30.0, acPwr: 50.0, mppts: 5, inputsPerMppt: 2
  },
  'sungrow-sg110cx': {
    id: 'sungrow-sg110cx', manufacturer: 'Sungrow', name: 'SG110CX',
    maxVdc: 1100, minVmppt: 200, maxVmppt: 1000, maxI: 26.0, maxIsc: 40.0,
    maxInputA: 30.0, acPwr: 110.0, mppts: 9, inputsPerMppt: 2
  },
  'sungrow-sg125': {
    id: 'sungrow-sg125', manufacturer: 'Sungrow', name: 'SG125CX-P2',
    maxVdc: 1100, minVmppt: 180, maxVmppt: 1000, maxI: 30.0, maxIsc: 40.0,
    maxInputA: 30.0, acPwr: 125.0, mppts: 12, inputsPerMppt: 2
  },
  'sungrow-sg350': {
    id: 'sungrow-sg350', manufacturer: 'Sungrow', name: 'SG350HX',
    maxVdc: 1500, minVmppt: 500, maxVmppt: 1500, maxI: 40.0, maxIsc: 60.0,
    maxInputA: 20.0, acPwr: 350.0, mppts: 12, inputsPerMppt: 2
  },
  'fronius-symo': {
    id: 'fronius-symo', manufacturer: 'Fronius', name: 'Symo 10.0',
    maxVdc: 1000, minVmppt: 200, maxVmppt: 800, maxI: 27.0, maxIsc: 40.5,
    maxInputA: 16.5, acPwr: 10.0, mppts: 2, inputsPerMppt: 2
  }
}

export const inverterPresetList = Object.values(inverterPresets)

export function getInverterPreset(id: string): InverterSpec | undefined {
  return inverterPresets[id]
}

export const DEFAULT_INVERTER_ID = 'sungrow-sg10'
export const DEFAULT_INVERTER = inverterPresets[DEFAULT_INVERTER_ID]
