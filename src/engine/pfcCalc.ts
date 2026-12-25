/**
 * Power Factor Correction — Capacitor Bank Sizing Engine
 *
 * Primary method: analytical formula
 *   k = tan(arccos(PF₁)) − tan(arccos(PF₂))
 *   Required kVAR = P (kW) × k
 *
 * Cross-check: classic multiplier table (from industry reference)
 * References: IEEE 1036, IEC 60871-1, Eaton PFC Guide, CalcPanel
 * Standard bank sizes: IEC 60871 (preferred numbers)
 */

/* ==================== Types ==================== */

export interface PFCInput {
  /** Real power in kW */
  powerKw: number
  /** Current power factor (0.40–0.99) */
  currentPF: number
  /** Target power factor (0.80–1.00, must be > currentPF) */
  targetPF: number
  /** System voltage L-L (V). Optional — for current reduction calc */
  voltage?: number
  /** Number of phases */
  phases?: 1 | 3
}

export interface PFCResult {
  /** Whether inputs are valid and ready for correction sizing */
  isReady: boolean
  /** Multiplier k = tan(acos(PF₁)) − tan(acos(PF₂)) */
  multiplier: number
  /** Required reactive power */
  requiredKvar: number
  /** Selected standard capacitor bank size (rounded up) */
  selectedBankKvar: number
  /** Actual corrected power factor after applying selected bank */
  actualCorrectedPF: number
  /** Reactive power before correction (kVAR) */
  reactivePowerBefore: number
  /** Apparent power before correction (kVA) */
  apparentPowerBefore: number
  /** Reactive power after correction (kVAR) */
  reactivePowerAfter: number
  /** Apparent power after correction (kVA) */
  apparentPowerAfter: number
  /** Current reduction % (if voltage & phases provided) */
  currentReductionPct?: number
  /** Messages / warnings */
  messages: string[]
}

/* ==================== Standard Bank Sizes ==================== */

export const STANDARD_BANK_SIZES: number[] = [
  2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50,
  60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600,
]

/* ==================== Multiplier Lookup Table ==================== */
/**
 * Classic kW multiplier table for PFC capacitor sizing.
 * Rows = initial PF (0.60–0.90 step 0.05).
 * Columns = desired/corrected PF (0.80, 0.85, 0.90–1.00 step 0.01).
 *
 * Source: industry-standard table (Eaton PFC Guide, Capacitor Converters, etc.)
 * Verified against: k = tan(acos(PF₁)) − tan(acos(PF₂))
 * Max deviation < 0.003 due to rounding.
 */
export const PF_MULTIPLIER_TABLE: Record<number, Record<number, number>> = {
  0.60: { 0.80: 0.583, 0.85: 0.714, 0.90: 0.849, 0.91: 0.878, 0.92: 0.907, 0.93: 0.938, 0.94: 0.970, 0.95: 1.005, 0.96: 1.042, 0.97: 1.083, 0.98: 1.130, 0.99: 1.191, 1.00: 1.333 },
  0.65: { 0.80: 0.419, 0.85: 0.549, 0.90: 0.685, 0.91: 0.714, 0.92: 0.743, 0.93: 0.774, 0.94: 0.806, 0.95: 0.840, 0.96: 0.877, 0.97: 0.919, 0.98: 0.966, 0.99: 1.027, 1.00: 1.169 },
  0.70: { 0.80: 0.270, 0.85: 0.400, 0.90: 0.536, 0.91: 0.565, 0.92: 0.594, 0.93: 0.625, 0.94: 0.657, 0.95: 0.692, 0.96: 0.729, 0.97: 0.770, 0.98: 0.817, 0.99: 0.878, 1.00: 1.020 },
  0.75: { 0.80: 0.132, 0.85: 0.262, 0.90: 0.398, 0.91: 0.426, 0.92: 0.456, 0.93: 0.487, 0.94: 0.519, 0.95: 0.553, 0.96: 0.590, 0.97: 0.631, 0.98: 0.679, 0.99: 0.739, 1.00: 0.882 },
  0.80: {            0.85: 0.130, 0.90: 0.265, 0.91: 0.294, 0.92: 0.324, 0.93: 0.355, 0.94: 0.387, 0.95: 0.421, 0.96: 0.458, 0.97: 0.499, 0.98: 0.547, 0.99: 0.608, 1.00: 0.750 },
  0.85: {                     0.90: 0.135, 0.91: 0.164, 0.92: 0.194, 0.93: 0.225, 0.94: 0.257, 0.95: 0.291, 0.96: 0.328, 0.97: 0.369, 0.98: 0.417, 0.99: 0.477, 1.00: 0.620 },
  0.90: {                              0.91: 0.029, 0.92: 0.058, 0.93: 0.089, 0.94: 0.121, 0.95: 0.156, 0.96: 0.193, 0.97: 0.234, 0.98: 0.281, 0.99: 0.342, 1.00: 0.484 },
}

/** Get multiplier from lookup table (closest match) */
export function lookupMultiplier(initialPF: number, targetPF: number): number | null {
  const pfRound = (v: number) => Math.round(v * 20) / 20 // round to nearest 0.05
  const row = PF_MULTIPLIER_TABLE[pfRound(initialPF)]
  if (!row) return null
  const tr = Math.round(targetPF * 100) / 100
  // Find closest target column
  const keys = Object.keys(row).map(Number).sort((a, b) => a - b)
  const closest = keys.reduce((prev, curr) => Math.abs(curr - tr) < Math.abs(prev - tr) ? curr : prev)
  if (Math.abs(closest - tr) > 0.01) return null
  return row[closest]
}

/* ==================== Core ==================== */

/** tan(arccos(pf)) for a given power factor */
export function tanFromPF(pf: number): number {
  const angle = Math.acos(Math.max(0.01, Math.min(1.0, pf)))
  return Math.tan(angle)
}

/** Calculate required multiplier: k = tan(acos(PF₁)) − tan(acos(PF₂)) */
export function calcMultiplier(currentPF: number, targetPF: number): number {
  return tanFromPF(currentPF) - tanFromPF(targetPF)
}

/** Find the next standard capacitor bank size ≥ required kVAR */
export function selectStandardBank(kvar: number): number {
  for (const size of STANDARD_BANK_SIZES) {
    if (size >= kvar) return size
  }
  // If > max size, round up to nearest 50
  return Math.ceil(kvar / 50) * 50
}

/** Calculate the actual PF after applying a selected bank kVAR */
export function calcCorrectedPF(kw: number, currentPF: number, bankKvar: number): number {
  const Q1 = kw * tanFromPF(currentPF)
  const Q2 = Q1 - bankKvar
  const S2 = Math.sqrt(kw * kw + Q2 * Q2)
  return kw / S2
}

/* ==================== Main Calculator ==================== */

export function calculatePFC(input: PFCInput): PFCResult {
  const { powerKw, currentPF, targetPF } = input
  const messages: string[] = []

  const zeroResult = (msgs: string[]): PFCResult => ({
    isReady: false,
    multiplier: 0,
    requiredKvar: 0,
    selectedBankKvar: 0,
    actualCorrectedPF: 0,
    reactivePowerBefore: 0,
    apparentPowerBefore: 0,
    reactivePowerAfter: 0,
    apparentPowerAfter: 0,
    messages: msgs,
  })

  if (
    !Number.isFinite(powerKw) ||
    !Number.isFinite(currentPF) ||
    !Number.isFinite(targetPF) ||
    powerKw <= 0 ||
    currentPF <= 0 ||
    targetPF <= 0
  ) {
    return zeroResult([])
  }

  if (currentPF < 0.4) {
    return zeroResult(['Current PF harus minimal 0.40.'])
  }

  if (targetPF <= currentPF) {
    const pfSafe = Math.max(0.40, Math.min(1.0, currentPF))
    const qBefore = powerKw * tanFromPF(pfSafe)
    const sBefore = Math.sqrt(powerKw * powerKw + qBefore * qBefore)
    return {
      isReady: false,
      multiplier: 0,
      requiredKvar: 0,
      selectedBankKvar: 0,
      actualCorrectedPF: currentPF,
      reactivePowerBefore: qBefore,
      apparentPowerBefore: sBefore,
      reactivePowerAfter: qBefore,
      apparentPowerAfter: sBefore,
      messages: ['Target PF harus lebih besar dari Current PF.'],
    }
  }

  // Clamp inputs
  const pf1 = Math.max(0.40, Math.min(0.99, currentPF))
  const pf2 = Math.max(pf1 + 0.01, Math.min(1.00, targetPF))

  // Multiplier & required kVAR
  const multiplier = calcMultiplier(pf1, pf2)
  const requiredKvar = powerKw * multiplier
  const selectedBankKvar = selectStandardBank(requiredKvar)

  // Power triangle before
  const Q1 = powerKw * tanFromPF(pf1)
  const S1 = Math.sqrt(powerKw * powerKw + Q1 * Q1)

  // Power triangle after (with selected bank)
  const Q2 = Math.max(0, Q1 - selectedBankKvar)
  const S2 = Math.sqrt(powerKw * powerKw + Q2 * Q2)

  // Actual corrected PF
  const actualCorrectedPF = Math.min(powerKw / S2, 1.0)

  // Verify
  if (actualCorrectedPF > 0.99) {
    messages.push(`⚠ Corrected PF (${actualCorrectedPF.toFixed(3)}) exceeds 0.99 — risk of leading PF / overcorrection. Consider smaller bank or automatic control.`)
  }
  if (actualCorrectedPF < pf2 && actualCorrectedPF < 0.90) {
    messages.push(`Selected ${selectedBankKvar} kVAR bank achieves PF ${actualCorrectedPF.toFixed(3)} only. Consider larger bank.`)
  }
  if (selectedBankKvar - requiredKvar > requiredKvar * 0.5 && requiredKvar > 10) {
    messages.push(`Selected bank (${selectedBankKvar} kVAR) is significantly larger than needed (${requiredKvar.toFixed(1)} kVAR). Consider a smaller standard size.`)
  }

  let currentReductionPct: number | undefined
  if (input.voltage !== undefined && Number.isFinite(input.voltage) && input.voltage > 0) {
    const kPhase = input.phases === 1 ? 1 : Math.sqrt(3)
    const I1 = (powerKw * 1000) / (kPhase * input.voltage * pf1)
    const I2 = (powerKw * 1000) / (kPhase * input.voltage * actualCorrectedPF)
    currentReductionPct = ((I1 - I2) / I1) * 100
  }

  return {
    isReady: true,
    multiplier,
    requiredKvar,
    selectedBankKvar,
    actualCorrectedPF,
    reactivePowerBefore: Q1,
    apparentPowerBefore: S1,
    reactivePowerAfter: Q2,
    apparentPowerAfter: S2,
    ...(currentReductionPct !== undefined ? { currentReductionPct } : {}),
    messages,
  }
}
