// HelioString - Core Type Definitions

export interface ModuleSpec {
  id: string
  manufacturer: string
  name: string
  pmp: number      // W
  voc: number      // V
  vmp: number      // V
  isc: number      // A
  imp: number      // A
  noct: number     // °C
  tcVoc: number    // %/°C (beta_Voc)
  tcPmp: number    // %/°C (gamma_Pmax)
  tcIsc: number    // %/°C (alpha_Isc)
  height: number   // mm
  width: number    // mm
  weight: number   // kg
  bifacialFactor?: number // % (0 = monofacial, 70-80 = bifacial)
}

export interface InverterSpec {
  id: string
  manufacturer: string
  name: string
  maxVdc: number
  minVmppt: number
  maxVmppt: number
  maxI: number          // max operating current per MPPT (A)
  maxIsc: number        // max short-circuit current per MPPT (A)
  maxInputA: number     // max current per physical input terminal (A)
  acPwr: number         // kW
  mppts: number
  inputsPerMppt: number
}

export interface BifacialParams {
  enabled: boolean
  albedo: number       // % ground reflectivity (e.g. 20 for grass, 30 for concrete)
  mountingHeight: number // meters above ground
}

export interface SiteConditions {
  tempMin: number      // °C
  tempMax: number      // °C
  irradiance: number   // W/m²
  tempMethod: 'noct' | 'stc' | 'manual'
  manualCellTemp: number // °C (only used when tempMethod === 'manual')
  bifacial?: BifacialParams
}

export interface CableParams {
  length: number    // m
  size: number      // mm² (4, 6, 10)
  material: 'copper' | 'aluminum'
}

export interface PhysicalLayout {
  modHeight: number
  modWidth: number
  modWeight: number
  orientation: 'portrait' | 'landscape'
  rows: number
  columns: number     // modules per row (width direction)
  modGap: number      // mm
  rowGap: number      // mm
  stringGap: number   // mm
  tilt: number        // degrees
}

export interface StringConfig {
  mpptNs: number[]          // modules in series per MPPT (array length = active MPPTs)
  mpptStrings: number[]     // strings per MPPT; length must match mpptNs
  // Constraints:
  //   max(mpptNs) - min(mpptNs) <= 2
  //   sum(mpptStrings) = total strings
}

// Per-MPPT calculation result
export interface MpptResult {
  idx: number
  ns: number           // modules in series for this MPPT
  strings: number      // parallel strings for this MPPT
  vmpString: number
  vocString: number
  vocColdString: number
  vmpColdString: number
  imp: number
  isc: number
  powerKw: number
  powerW: number
  status: 'ok' | 'overcurrent' | 'overvoltage' | 'overpower'
  issues: string[]
}

export interface CalculationResult {
  // Temperature-compensated voltages
  vocColdString: number    // Voc at min temp (string level)
  vmpHotString: number     // Vmp at max cell temp (string level)
  vmpColdString: number    // Vmp at min temp (string level)
  operatingVmpString: number
  operatingVocString: number
  
  // Currents
  stringIscSTC: number
  stringImpSTC: number
  operatingIscString: number
  operatingImpString: number
  
  // Per-MPPT results
  mpptResults: MpptResult[]
  
  // Power
  systemPowerSTC: number       // Total system STC power (W)
  systemOperatingPower: number // Total system operating (kW)
  
  // Ratios
  dcAcRatio: number
  tempLossCoeff: number        // % efficiency loss from temperature
  
  // Cable
  cableRes: number             // Ω
  cableVdrop: number           // V
  cableVdropPct: number
  systemCablePloss: number     // W
  
  // Cell temp
  cellTempMax: number          // °C
  
  // Physical
  totalModules: number
  totalArea: number            // m²
  groundArea: number           // m²
  windArea: number             // m²
  totalWeight: number          // kg
  wString: number              // m
  hString: number              // m
  wArray: number               // m
  hArray: number               // m
  
  // Safety bounds
  maxNs: number
  minNs: number
  maxNp: number
  
  // MPPT assignment
  totalStrings: number
  activeMppts: number
}

export interface SafetyCheck {
  status: 'pass' | 'warning' | 'fail'
  title: string
  formula: string
  detail: string
  margin: string
  isCritical: boolean
}

export interface SafetyChecks {
  vocMax: SafetyCheck
  vmpMin: SafetyCheck
  vmpMax: SafetyCheck
  impMax: SafetyCheck
  iscMax: SafetyCheck
  dcacRatio: SafetyCheck
  stringFusing: SafetyCheck
  cableDrop: SafetyCheck
}

export interface IVPoint {
  V: number
  I: number
  P: number
}

export interface IVCurveData {
  points: IVPoint[]
  Voc_str: number
  Isc_str: number
  Vmp_str: number
  Imp_str: number
  Pmp_str: number
}

export interface AppConfig {
  site: SiteConditions
  module: ModuleSpec
  inverter: InverterSpec
  cable: CableParams
  layout: PhysicalLayout
  string: StringConfig
}

export interface WeatherData {
  tempMin: number
  tempMax: number
  location: string
  irradiance: number
  timestamp: string
}

export interface ProjectData {
  id: string
  name: string
  date: string
  config: AppConfig
  notes: string
}
