// HelioString - Cable & Breaker Sizing Data
// References: PUIL 2011, IEC 60364-5-52, IEC 60502, SPLN

export interface CableRatingRow {
  size: number      // mm²
  cuAir: number     // A, in air 30°C (PVC/XLPE)
  cuBuried?: number // A, directly buried
  alAir: number     // A, in air 30°C
  alBuried?: number
}

// ===== LV Cables (0.6/1kV) — PVC Insulated, IEC 60502 / PUIL 2011 =====
export const lvCableRatings: CableRatingRow[] = [
  { size: 1.5,  cuAir: 18,  cuBuried: 25,  alAir: 0,   alBuried: 0 },
  { size: 2.5,  cuAir: 25,  cuBuried: 33,  alAir: 0,   alBuried: 0 },
  { size: 4,    cuAir: 34,  cuBuried: 44,  alAir: 0,   alBuried: 0 },
  { size: 6,    cuAir: 43,  cuBuried: 56,  alAir: 0,   alBuried: 0 },
  { size: 10,   cuAir: 60,  cuBuried: 76,  alAir: 46,  alBuried: 58 },
  { size: 16,   cuAir: 80,  cuBuried: 100, alAir: 61,  alBuried: 76 },
  { size: 25,   cuAir: 106, cuBuried: 130, alAir: 81,  alBuried: 99 },
  { size: 35,   cuAir: 130, cuBuried: 160, alAir: 99,  alBuried: 122 },
  { size: 50,   cuAir: 158, cuBuried: 195, alAir: 121, alBuried: 148 },
  { size: 70,   cuAir: 200, cuBuried: 245, alAir: 152, alBuried: 186 },
  { size: 95,   cuAir: 245, cuBuried: 290, alAir: 186, alBuried: 222 },
  { size: 120,  cuAir: 285, cuBuried: 330, alAir: 217, alBuried: 256 },
  { size: 150,  cuAir: 330, cuBuried: 375, alAir: 251, alBuried: 292 },
  { size: 185,  cuAir: 380, cuBuried: 425, alAir: 289, alBuried: 332 },
  { size: 240,  cuAir: 450, cuBuried: 495, alAir: 342, alBuried: 384 },
  { size: 300,  cuAir: 520, cuBuried: 560, alAir: 395, alBuried: 436 },
  { size: 400,  cuAir: 600, cuBuried: 640, alAir: 456, alBuried: 496 },
]

// ===== MV Cables (20kV) — XLPE Insulated, IEC 60502-2 =====
export const mvCableRatings: CableRatingRow[] = [
  { size: 16,   cuAir: 90,  cuBuried: 110, alAir: 70,  alBuried: 85 },
  { size: 25,   cuAir: 120, cuBuried: 145, alAir: 92,  alBuried: 110 },
  { size: 35,   cuAir: 150, cuBuried: 175, alAir: 115, alBuried: 135 },
  { size: 50,   cuAir: 185, cuBuried: 215, alAir: 140, alBuried: 165 },
  { size: 70,   cuAir: 230, cuBuried: 265, alAir: 175, alBuried: 205 },
  { size: 95,   cuAir: 280, cuBuried: 320, alAir: 215, alBuried: 250 },
  { size: 120,  cuAir: 325, cuBuried: 365, alAir: 250, alBuried: 285 },
  { size: 150,  cuAir: 375, cuBuried: 415, alAir: 285, alBuried: 325 },
  { size: 185,  cuAir: 430, cuBuried: 475, alAir: 330, alBuried: 370 },
  { size: 240,  cuAir: 510, cuBuried: 560, alAir: 390, alBuried: 435 },
  { size: 300,  cuAir: 590, cuBuried: 640, alAir: 450, alBuried: 495 },
  { size: 400,  cuAir: 680, cuBuried: 730, alAir: 520, alBuried: 565 },
]

// ===== LV Cables (0.6/1kV) — XLPE Insulated (N2XY, 90°C), IEC 60502-1 / PUIL =====
export const lvXlpeCableRatings: CableRatingRow[] = [
  { size: 1.5,  cuAir: 23,  cuBuried: 31,  alAir: 0,   alBuried: 0 },
  { size: 2.5,  cuAir: 31,  cuBuried: 41,  alAir: 0,   alBuried: 0 },
  { size: 4,    cuAir: 42,  cuBuried: 54,  alAir: 0,   alBuried: 0 },
  { size: 6,    cuAir: 54,  cuBuried: 68,  alAir: 0,   alBuried: 0 },
  { size: 10,   cuAir: 75,  cuBuried: 92,  alAir: 58,  alBuried: 71 },
  { size: 16,   cuAir: 100, cuBuried: 121, alAir: 77,  alBuried: 93 },
  { size: 25,   cuAir: 133, cuBuried: 158, alAir: 102, alBuried: 121 },
  { size: 35,   cuAir: 162, cuBuried: 192, alAir: 125, alBuried: 147 },
  { size: 50,   cuAir: 197, cuBuried: 230, alAir: 151, alBuried: 177 },
  { size: 70,   cuAir: 250, cuBuried: 285, alAir: 192, alBuried: 220 },
  { size: 95,   cuAir: 308, cuBuried: 342, alAir: 236, alBuried: 263 },
  { size: 120,  cuAir: 359, cuBuried: 392, alAir: 275, alBuried: 302 },
  { size: 150,  cuAir: 412, cuBuried: 445, alAir: 316, alBuried: 343 },
  { size: 185,  cuAir: 475, cuBuried: 505, alAir: 364, alBuried: 389 },
  { size: 240,  cuAir: 564, cuBuried: 590, alAir: 432, alBuried: 454 },
  { size: 300,  cuAir: 649, cuBuried: 675, alAir: 497, alBuried: 520 },
  { size: 400,  cuAir: 750, cuBuried: 775, alAir: 575, alBuried: 596 },
]

// ===== PV DC Cables (1000/1500V DC) — EN 50618 (H1Z2Z2-K) Table A.3 (Cu) & XLPE 90°C (Al) =====
export const pvDcCableRatings: CableRatingRow[] = [
  { size: 2.5,  cuAir: 41,  cuBuried: 41,  alAir: 0,   alBuried: 0 },
  { size: 4,    cuAir: 55,  cuBuried: 55,  alAir: 0,   alBuried: 0 },
  { size: 6,    cuAir: 70,  cuBuried: 70,  alAir: 0,   alBuried: 0 },
  { size: 10,   cuAir: 98,  cuBuried: 98,  alAir: 0,   alBuried: 0 },
  { size: 16,   cuAir: 132, cuBuried: 132, alAir: 81,  alBuried: 95 },
  { size: 25,   cuAir: 176, cuBuried: 176, alAir: 108, alBuried: 122 },
  { size: 35,   cuAir: 218, cuBuried: 218, alAir: 135, alBuried: 149 },
  { size: 50,   cuAir: 276, cuBuried: 276, alAir: 164, alBuried: 179 },
  { size: 70,   cuAir: 347, cuBuried: 347, alAir: 209, alBuried: 222 },
  { size: 95,   cuAir: 416, cuBuried: 416, alAir: 253, alBuried: 266 },
  { size: 120,  cuAir: 488, cuBuried: 488, alAir: 294, alBuried: 305 },
  { size: 150,  cuAir: 566, cuBuried: 566, alAir: 337, alBuried: 347 },
  { size: 185,  cuAir: 644, cuBuried: 644, alAir: 386, alBuried: 393 },
  { size: 240,  cuAir: 775, cuBuried: 775, alAir: 455, alBuried: 460 },
  { size: 300,  cuAir: 898, cuBuried: 898, alAir: 523, alBuried: 525 },
]

// ===== Cable Brands =====
export const cableBrands = [
  { id: 'jembo',   name: 'Jembo',   desc: 'PT Jembo Cable Company Tbk' },
  { id: 'supreme', name: 'Supreme', desc: 'PT Supreme Cable Manufacturing Tbk' },
  { id: 'kmi',     name: 'KMI',     desc: 'PT Kabel Metal Indonesia' },
] as const
export type CableBrandId = (typeof cableBrands)[number]['id']

// ===== Standard Breaker Sizes (IEC 60898 / IEC 60947) =====
export const standardBreakerSizes: number[] = [
  1, 2, 3, 4, 6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125,
  160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3200, 4000, 5000, 6300,
]

// ===== DC Fuse & DC MCCB Sizes (IEC 60269-6 gPV / IEC 60947-2) =====
export const dcFuseAndBreakerSizes: number[] = [
  6, 10, 12, 15, 16, 20, 25, 30, 32, 40, 50, 63, 80, 100, 125, 160,
  200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
]

// ===== MV Protection Ratings (HRC Fuse / VCB Trip, IEC 60282 / IEC 62271) =====
export const mvProtectionRatings: number[] = [
  6.3, 10, 16, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 630, 1250,
]

// ===== Standard Transformer Sizes (IEC / PLN) =====
export const standardTransformerSizes: number[] = [
  25, 50, 100, 160, 200, 250, 315, 400, 500, 630, 800,
  1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300,
  8000, 10000,
]

// ===== Temperature Derating Factors (IEC 60364-5-52) =====
export const tempDeratingPVC: { temp: number; factor: number }[] = [
  { temp: 25, factor: 1.06 },
  { temp: 30, factor: 1.00 },
  { temp: 35, factor: 0.94 },
  { temp: 40, factor: 0.87 },
  { temp: 45, factor: 0.79 },
  { temp: 50, factor: 0.71 },
  { temp: 55, factor: 0.61 },
  { temp: 60, factor: 0.50 },
]

export const tempDeratingXLPE: { temp: number; factor: number }[] = [
  { temp: 25, factor: 1.04 },
  { temp: 30, factor: 1.00 },
  { temp: 35, factor: 0.96 },
  { temp: 40, factor: 0.91 },
  { temp: 45, factor: 0.87 },
  { temp: 50, factor: 0.82 },
  { temp: 55, factor: 0.76 },
  { temp: 60, factor: 0.71 },
  { temp: 65, factor: 0.65 },
  { temp: 70, factor: 0.58 },
]

// ===== Installation Method Derating (IEC 60364-5-52) =====
export const installationDerating: Record<string, number> = {
  'air':       1.00, // Free air / ladder tray
  'tray':      0.95, // Perforated cable tray
  'conduit':   0.80, // In conduit (single circuit)
  'buried':    1.00, // Direct buried (base ratings already for buried)
}

// ===== DC Resistance at 20°C (Ohm/km) =====
// Standard IEC 60228 class 2 stranded conductors
const R20_CU: Record<number, number> = {
  1.5: 12.1, 2.5: 7.41, 4: 4.61, 6: 3.08, 10: 1.83,
  16: 1.15, 25: 0.727, 35: 0.524, 50: 0.387, 70: 0.268,
  95: 0.193, 120: 0.153, 150: 0.124, 185: 0.0991, 240: 0.0754,
  300: 0.0601, 400: 0.0470,
}

const R20_AL: Record<number, number> = {
  10: 3.08, 16: 1.91, 25: 1.20, 35: 0.868, 50: 0.641,
  70: 0.443, 95: 0.320, 120: 0.253, 150: 0.206, 185: 0.164,
  240: 0.125, 300: 0.100, 400: 0.0778,
}

// ===== Reactance at 50Hz (Ohm/km) =====
function getReactance(size: number, isMv: boolean): number {
  if (isMv) return 0.080 // XLPE MV cables ~0.08 Ohm/km
  // PVC LV cables — varies with size
  if (size <= 16)  return 0.090
  if (size <= 50)  return 0.085
  if (size <= 95)  return 0.080
  if (size <= 150) return 0.075
  if (size <= 240) return 0.070
  return 0.065
}

/** Get the closest-matching resistance from the table (scales Al below 10 mm² safely) */
export function getResistance(size: number, conductor: 'cu' | 'al'): number {
  const safeSize = Number.isFinite(size) && size > 0 ? size : 1.5
  if (conductor === 'al' && safeSize < 10) {
    // Aluminium conductors < 10 mm² are non-standard/unavailable; scale inversely for finite diagnostics
    return R20_AL[10] * (10 / safeSize)
  }
  const table = conductor === 'cu' ? R20_CU : R20_AL
  const sizes = Object.keys(table).map(Number).sort((a, b) => a - b)
  const closest = sizes.reduce((prev, curr) =>
    Math.abs(curr - safeSize) < Math.abs(prev - safeSize) ? curr : prev
  )
  return table[closest]
}

/** Temperature-corrected resistance at operating temp */
export function getResistanceAtTemp(
  size: number, conductor: 'cu' | 'al', tempC: number
): number {
  const R20 = getResistance(size, conductor)
  const alpha = conductor === 'cu' ? 0.00393 : 0.00403
  return R20 * (1 + alpha * (tempC - 20))
}

/** AC resistance including skin & proximity (approx 1.02 × Rdc for AC) */
export function getACResistance(
  size: number, conductor: 'cu' | 'al', tempC: number
): number {
  const Rdc = getResistanceAtTemp(size, conductor, tempC)
  // Skin effect factor: 1.00 for ≤16mm², increasing for larger sizes
  let skinFactor = 1.00
  if (size > 16) skinFactor = 1.005
  if (size > 50) skinFactor = 1.01
  if (size > 95) skinFactor = 1.015
  if (size > 185) skinFactor = 1.02
  if (size > 300) skinFactor = 1.025
  return Rdc * skinFactor
}

/** Per-unit reactance at 50Hz (Ohm/km) for voltage drop calc */
export function getCableReactance(size: number, isMv: boolean): number {
  return getReactance(size, isMv)
}

/** Operating temp based on cable type */
export function getCableOperatingTemp(isMv: boolean): number {
  return isMv ? 90 : 70 // XLPE: 90°C, PVC: 70°C
}

/** Get temperature derating factor from table (IEC 60364-5-52 @ 30°C reference) */
export function getTempDeratingFactor(temp: number, isXlpe: boolean): number {
  const table = isXlpe ? tempDeratingXLPE : tempDeratingPVC
  // Find closest entry
  return table.reduce((prev, curr) =>
    Math.abs(curr.temp - temp) < Math.abs(prev.temp - temp) ? curr : prev
  ).factor
}

/**
 * EN 50618 Table A.4 temperature derating for H1Z2Z2-K PV copper cables.
 * Base datasheet ratings (55A for 4mm², 70A for 6mm², etc.) are already rated at 60°C ambient;
 * capped at 1.00 for ≤ 60°C so terminal 90°C limits are respected without double-derating from 30°C.
 */
export function getEn50618TempDeratingFactor(temp: number): number {
  if (temp <= 60) return 1.00
  if (temp <= 65) return 0.91
  return 0.82
}
