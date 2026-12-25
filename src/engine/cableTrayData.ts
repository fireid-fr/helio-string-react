// ─── Cable Tray Sizing Data & Calculation Engine ───
// Standar referensi: SNI / SPLN / IEC 60502 / EN 50618 (PV) / NEC 392 / IEC 61537

export interface CableSpec {
  id: string
  category: string
  name: string
  od: number // outer diameter in mm
  note: string
}

export interface CableItem {
  uid: number
  name: string
  od: number
  qty: number
}

export type TrayTypeId = 'perforated' | 'ladder' | 'wiremesh' | 'trunking' | 'custom'
export type AreaMethod = 'circle' | 'square'

export interface TrayTypeDef {
  id: TrayTypeId
  label: string
  widths: number[]
  heights: number[]
  desc: string
}

export interface TraySpec {
  id: string
  typeId: Exclude<TrayTypeId, 'custom'>
  typeLabel: string
  w: number
  h: number
  area: number
}

export interface TrayTotals {
  totalCount: number
  rawArea: number
  designArea: number
  trayArea: number
  fillRatioRaw: number
  fillRatioDesign: number
  minTrayArea: number
  maxOD: number
}

export interface TrayRecommendation {
  typeId: Exclude<TrayTypeId, 'custom'>
  w: number
  h: number
  area: number
  fill: number
}

export interface PackedCircle {
  x: number
  y: number
  r: number
  od: number
  name: string
  color: string
}

export const CABLE_COLORS = [
  '#f59e0b', // solar amber
  '#06b6d4', // cyan
  '#8b5cf6', // purple
  '#10b981', // emerald
  '#3b82f6', // blue
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
]

// ─── Build Comprehensive Cable Database ───
const rawCables: CableSpec[] = []

function addGroup(
  category: string,
  prefix: string,
  note: string,
  pairs: [string, number][]
) {
  for (const [spec, od] of pairs) {
    rawCables.push({
      id: `${category}__${prefix}_${spec}`.replace(/[^a-zA-Z0-9_]/g, '_'),
      category,
      name: `${prefix} ${spec}`,
      od,
      note,
    })
  }
}

// 1. Solar PV Cable (EN 50618 / IEC 62930, 1.5 kV DC)
addGroup('Solar PV (H1Z2Z2-K / PV1-F 1.5kV DC)', 'PV H1Z2Z2-K', '1 Core Tinned Cu / XLPO Double Insulated (EN 50618)', [
  ['1 x 2.5 mm²', 5.0], ['1 x 4 mm²', 5.5], ['1 x 6 mm²', 6.1],
  ['1 x 10 mm²', 7.1], ['1 x 16 mm²', 8.5], ['1 x 25 mm²', 10.4],
])

// 2. NYY (0.6/1 kV Cu/PVC/PVC)
addGroup('NYY (Power 0.6/1kV)', 'NYY', '1 Core Cu/PVC/PVC', [
  ['1 x 1.5 mm²', 6.5], ['1 x 2.5 mm²', 7.0], ['1 x 4 mm²', 7.8], ['1 x 6 mm²', 8.5],
  ['1 x 10 mm²', 9.5], ['1 x 16 mm²', 11.0], ['1 x 25 mm²', 12.5], ['1 x 35 mm²', 13.5],
  ['1 x 50 mm²', 15.0], ['1 x 70 mm²', 17.0], ['1 x 95 mm²', 19.0], ['1 x 120 mm²', 21.0],
  ['1 x 150 mm²', 23.0], ['1 x 185 mm²', 25.5], ['1 x 240 mm²', 29.0], ['1 x 300 mm²', 32.0],
  ['1 x 400 mm²', 36.0], ['1 x 500 mm²', 40.0],
])
addGroup('NYY (Power 0.6/1kV)', 'NYY', '2 Core Cu/PVC/PVC', [
  ['2 x 1.5 mm²', 11.0], ['2 x 2.5 mm²', 12.0], ['2 x 4 mm²', 13.5], ['2 x 6 mm²', 15.0],
  ['2 x 10 mm²', 17.0], ['2 x 16 mm²', 19.5], ['2 x 25 mm²', 23.0], ['2 x 35 mm²', 25.5],
  ['2 x 50 mm²', 28.5],
])
addGroup('NYY (Power 0.6/1kV)', 'NYY', '3 Core Cu/PVC/PVC', [
  ['3 x 1.5 mm²', 12.5], ['3 x 2.5 mm²', 13.5], ['3 x 4 mm²', 15.5], ['3 x 6 mm²', 17.0],
  ['3 x 10 mm²', 19.0], ['3 x 16 mm²', 22.0], ['3 x 25 mm²', 25.0], ['3 x 35 mm²', 27.5],
  ['3 x 50 mm²', 30.5], ['3 x 70 mm²', 34.5], ['3 x 95 mm²', 38.5], ['3 x 120 mm²', 42.0],
  ['3 x 150 mm²', 46.5], ['3 x 185 mm²', 51.0], ['3 x 240 mm²', 57.5], ['3 x 300 mm²', 63.0],
])
addGroup('NYY (Power 0.6/1kV)', 'NYY', '4 Core Cu/PVC/PVC', [
  ['4 x 1.5 mm²', 13.5], ['4 x 2.5 mm²', 14.5], ['4 x 4 mm²', 16.5], ['4 x 6 mm²', 18.5],
  ['4 x 10 mm²', 21.0], ['4 x 16 mm²', 24.0], ['4 x 25 mm²', 27.5], ['4 x 35 mm²', 30.5],
  ['4 x 50 mm²', 34.0], ['4 x 70 mm²', 38.5], ['4 x 95 mm²', 43.0], ['4 x 120 mm²', 47.0],
  ['4 x 150 mm²', 51.5], ['4 x 185 mm²', 56.5], ['4 x 240 mm²', 64.0], ['4 x 300 mm²', 70.5],
])
addGroup('NYY (Power 0.6/1kV)', 'NYY', '5 Core Cu/PVC/PVC', [
  ['5 x 1.5 mm²', 14.5], ['5 x 2.5 mm²', 16.0], ['5 x 4 mm²', 18.0], ['5 x 6 mm²', 20.0],
  ['5 x 10 mm²', 23.0], ['5 x 16 mm²', 26.5], ['5 x 25 mm²', 30.5], ['5 x 35 mm²', 34.0],
])

// 3. N2XY (XLPE 0.6/1kV)
addGroup('N2XY (XLPE 0.6/1kV)', 'N2XY', '1 Core Cu/XLPE/PVC', [
  ['1 x 1.5 mm²', 5.9], ['1 x 2.5 mm²', 6.4], ['1 x 4 mm²', 6.9], ['1 x 6 mm²', 7.5],
  ['1 x 10 mm²', 8.5], ['1 x 16 mm²', 9.5], ['1 x 25 mm²', 11.3], ['1 x 35 mm²', 12.5],
  ['1 x 50 mm²', 14.1], ['1 x 70 mm²', 16.0], ['1 x 95 mm²', 18.1], ['1 x 120 mm²', 20.0],
  ['1 x 150 mm²', 22.0], ['1 x 185 mm²', 24.5], ['1 x 240 mm²', 27.5], ['1 x 300 mm²', 30.5],
  ['1 x 400 mm²', 34.5], ['1 x 500 mm²', 38.5],
])
addGroup('N2XY (XLPE 0.6/1kV)', 'N2XY', '3 Core Cu/XLPE/PVC', [
  ['3 x 1.5 mm²', 11.5], ['3 x 2.5 mm²', 12.5], ['3 x 4 mm²', 14.0], ['3 x 6 mm²', 15.5],
  ['3 x 10 mm²', 17.5], ['3 x 16 mm²', 20.0], ['3 x 25 mm²', 23.5], ['3 x 35 mm²', 26.0],
  ['3 x 50 mm²', 29.0], ['3 x 70 mm²', 33.0], ['3 x 95 mm²', 37.0], ['3 x 120 mm²', 40.5],
  ['3 x 150 mm²', 44.5], ['3 x 185 mm²', 49.0], ['3 x 240 mm²', 55.0], ['3 x 300 mm²', 60.5],
])
addGroup('N2XY (XLPE 0.6/1kV)', 'N2XY', '4 Core Cu/XLPE/PVC', [
  ['4 x 1.5 mm²', 12.5], ['4 x 2.5 mm²', 13.5], ['4 x 4 mm²', 15.0], ['4 x 6 mm²', 16.5],
  ['4 x 10 mm²', 19.0], ['4 x 16 mm²', 22.0], ['4 x 25 mm²', 25.5], ['4 x 35 mm²', 28.5],
  ['4 x 50 mm²', 32.0], ['4 x 70 mm²', 36.5], ['4 x 95 mm²', 41.0], ['4 x 120 mm²', 45.0],
  ['4 x 150 mm²', 49.5], ['4 x 185 mm²', 54.5], ['4 x 240 mm²', 61.5], ['4 x 300 mm²', 67.5],
])

// 4. NYFGbY (Armored 0.6/1kV)
addGroup('NYFGbY (Armored 0.6/1kV)', 'NYFGbY', '3 Core Steel Flat Wire Armored', [
  ['3 x 4 mm²', 17.5], ['3 x 6 mm²', 19.0], ['3 x 10 mm²', 21.0], ['3 x 16 mm²', 23.5],
  ['3 x 25 mm²', 26.5], ['3 x 35 mm²', 29.0], ['3 x 50 mm²', 32.0], ['3 x 70 mm²', 36.5],
  ['3 x 95 mm²', 40.5], ['3 x 120 mm²', 44.0], ['3 x 150 mm²', 48.5], ['3 x 185 mm²', 53.0],
  ['3 x 240 mm²', 59.5],
])
addGroup('NYFGbY (Armored 0.6/1kV)', 'NYFGbY', '4 Core Steel Flat Wire Armored', [
  ['4 x 1.5 mm²', 17.5], ['4 x 2.5 mm²', 18.0], ['4 x 4 mm²', 19.0], ['4 x 6 mm²', 20.0],
  ['4 x 10 mm²', 22.0], ['4 x 16 mm²', 25.0], ['4 x 25 mm²', 28.5], ['4 x 35 mm²', 31.5],
  ['4 x 50 mm²', 35.0], ['4 x 70 mm²', 39.5], ['4 x 95 mm²', 44.5], ['4 x 120 mm²', 48.5],
  ['4 x 150 mm²', 53.5], ['4 x 185 mm²', 58.5], ['4 x 240 mm²', 66.0], ['4 x 300 mm²', 72.5],
])

// 5. FRC (Fire Resistant Cable IEC 60331)
addGroup('FRC (Tahan Api / Fire Resistant)', 'FRC', '1 Core Mica/XLPE/LSZH', [
  ['1 x 1.5 mm²', 6.8], ['1 x 2.5 mm²', 7.2], ['1 x 4 mm²', 7.8], ['1 x 6 mm²', 8.4],
  ['1 x 10 mm²', 9.4], ['1 x 16 mm²', 10.4], ['1 x 25 mm²', 12.2], ['1 x 35 mm²', 13.3],
  ['1 x 50 mm²', 15.0], ['1 x 70 mm²', 16.9], ['1 x 95 mm²', 18.9], ['1 x 120 mm²', 21.0],
  ['1 x 150 mm²', 23.2], ['1 x 185 mm²', 25.8], ['1 x 240 mm²', 29.2], ['1 x 300 mm²', 32.5],
])
addGroup('FRC (Tahan Api / Fire Resistant)', 'FRC', '2–4 Core Fire Resistant', [
  ['2 x 1.5 mm²', 10.8], ['2 x 2.5 mm²', 11.8], ['2 x 4 mm²', 13.0],
  ['3 x 1.5 mm²', 11.8], ['3 x 2.5 mm²', 13.0], ['3 x 4 mm²', 14.5], ['3 x 6 mm²', 16.0],
  ['3 x 10 mm²', 18.0], ['3 x 16 mm²', 20.8], ['3 x 25 mm²', 24.5], ['3 x 35 mm²', 27.0],
  ['4 x 1.5 mm²', 13.0], ['4 x 2.5 mm²', 14.2], ['4 x 4 mm²', 16.0], ['4 x 6 mm²', 17.8],
  ['4 x 10 mm²', 20.0], ['4 x 16 mm²', 23.0], ['4 x 25 mm²', 26.8], ['4 x 35 mm²', 29.8],
  ['4 x 50 mm²', 33.5], ['4 x 70 mm²', 38.0], ['4 x 95 mm²', 42.5], ['4 x 120 mm²', 46.5],
  ['4 x 150 mm²', 51.0], ['4 x 185 mm²', 56.0], ['4 x 240 mm²', 63.0],
])

// 6. N2XSY (Medium Voltage 12/20 kV)
addGroup('N2XSY (MV 12/20kV)', 'N2XSY', '1 Core XLPE/CTS/PVC 12/20kV', [
  ['1 x 25 mm²', 23.5], ['1 x 35 mm²', 24.5], ['1 x 50 mm²', 26.0], ['1 x 70 mm²', 28.0],
  ['1 x 95 mm²', 30.0], ['1 x 120 mm²', 32.0], ['1 x 150 mm²', 33.5], ['1 x 185 mm²', 35.5],
  ['1 x 240 mm²', 38.5], ['1 x 300 mm²', 41.0], ['1 x 400 mm²', 45.0],
])

// 7. NYM (300/500V Instalasi Gedung)
addGroup('NYM (Instalasi 300/500V)', 'NYM', 'Cu/PVC/PVC Indoor', [
  ['2 x 1.5 mm²', 7.6], ['2 x 2.5 mm²', 8.6], ['2 x 4 mm²', 10.0], ['2 x 6 mm²', 11.5],
  ['3 x 1.5 mm²', 8.2], ['3 x 2.5 mm²', 9.4], ['3 x 4 mm²', 10.8], ['3 x 6 mm²', 12.2], ['3 x 10 mm²', 14.8],
  ['4 x 1.5 mm²', 9.0], ['4 x 2.5 mm²', 10.4], ['4 x 4 mm²', 12.0], ['4 x 6 mm²', 13.5], ['4 x 10 mm²', 16.5],
])

// 8. NYA / NYAF / BC (Single Core & Grounding)
addGroup('NYA / NYAF / BC (Single & Grounding)', 'NYA', '1 Core Cu/PVC 450/750V', [
  ['1 x 1.5 mm²', 2.9], ['1 x 2.5 mm²', 3.5], ['1 x 4 mm²', 4.0], ['1 x 6 mm²', 4.6],
  ['1 x 10 mm²', 6.0], ['1 x 16 mm²', 7.2], ['1 x 25 mm²', 9.0], ['1 x 35 mm²', 10.2],
  ['1 x 50 mm²', 12.0], ['1 x 70 mm²', 13.8], ['1 x 95 mm²', 16.0], ['1 x 120 mm²', 17.8],
])
addGroup('NYA / NYAF / BC (Single & Grounding)', 'NYAF', '1 Core Serabut Fleksibel', [
  ['1 x 0.75 mm²', 2.5], ['1 x 1.0 mm²', 2.7], ['1 x 1.5 mm²', 3.0], ['1 x 2.5 mm²', 3.7],
  ['1 x 4 mm²', 4.3], ['1 x 6 mm²', 4.9], ['1 x 10 mm²', 6.3], ['1 x 16 mm²', 7.5],
  ['1 x 25 mm²', 9.4], ['1 x 35 mm²', 10.8], ['1 x 50 mm²', 12.8], ['1 x 70 mm²', 14.8],
  ['1 x 95 mm²', 17.0], ['1 x 120 mm²', 19.0],
])
addGroup('NYA / NYAF / BC (Single & Grounding)', 'BC', 'Bare Copper Grounding', [
  ['6 mm²', 3.1], ['10 mm²', 4.1], ['16 mm²', 5.1], ['25 mm²', 6.4],
  ['35 mm²', 7.6], ['50 mm²', 8.9], ['70 mm²', 10.7], ['95 mm²', 12.6],
  ['120 mm²', 14.2], ['150 mm²', 15.8],
])

// 9. Kontrol & Instrumentasi
addGroup('Kontrol & Instrumentasi', 'NYYHY', 'Fleksibel Cu/PVC/PVC', [
  ['2 x 1.5 mm²', 9.2], ['3 x 1.5 mm²', 10.5], ['4 x 1.5 mm²', 11.5], ['7 x 1.5 mm²', 13.5], ['12 x 1.5 mm²', 17.0],
  ['2 x 2.5 mm²', 10.8], ['3 x 2.5 mm²', 12.2], ['4 x 2.5 mm²', 13.5], ['3 x 4 mm²', 14.2], ['4 x 4 mm²', 15.5],
])
addGroup('Kontrol & Instrumentasi', 'LIYCY', 'Shielded Control Cable', [
  ['2 x 0.75 mm²', 5.8], ['4 x 0.75 mm²', 6.8], ['2 x 1.5 mm²', 7.2], ['4 x 1.5 mm²', 8.5],
  ['7 x 1.5 mm²', 10.5], ['12 x 1.5 mm²', 13.5], ['18 x 1.5 mm²', 15.8],
])
addGroup('Kontrol & Instrumentasi', 'AWG Shielded', 'Instrumentation / Fire Alarm / RS485', [
  ['18 AWG 1-Pair (Belden 8760)', 5.6], ['18 AWG 2-Pair (Belden 8723)', 5.8],
  ['16 AWG 1-Pair (Belden 8719)', 6.8], ['14 AWG 1-Pair (Belden 8720)', 7.6],
  ['RS485 Shielded 2x0.5 mm²', 6.2], ['Fire Alarm AWG 18 2C', 5.2], ['Fire Alarm AWG 16 2C', 6.0],
])

// 10. Data, CCTV & Fiber Optic
addGroup('Data, CCTV & Fiber Optic', 'LAN', 'Twisted Pair Networking', [
  ['UTP Cat 5e', 5.2], ['UTP Cat 6', 6.0], ['FTP / STP Cat 6', 7.2],
  ['UTP Cat 6A', 7.6], ['S/FTP Cat 6A', 8.2], ['S/FTP Cat 7', 8.5],
])
addGroup('Data, CCTV & Fiber Optic', 'Coaxial', 'CCTV / MATV / RF', [
  ['RG59', 6.1], ['RG6', 6.9], ['RG11', 10.3],
])
addGroup('Data, CCTV & Fiber Optic', 'Fiber Optic', 'Serat Optik Indoor / Outdoor', [
  ['Indoor Simplex/Duplex 2C', 4.5], ['Indoor Tight Buffer 4C–6C', 6.0],
  ['Indoor/Outdoor 12 Core', 9.5], ['Outdoor Duct 24 Core', 12.0],
  ['Outdoor Armored 24–48 Core', 15.0], ['Outdoor Armored 96 Core', 17.5],
])

export const CABLE_DB: CableSpec[] = rawCables
export const CABLE_CATEGORIES: string[] = Array.from(new Set(CABLE_DB.map(c => c.category)))

// ─── Comprehensive Cable Tray Database ───
export const TRAY_TYPES: TrayTypeDef[] = [
  {
    id: 'perforated',
    label: 'Perforated Cable Tray (Berlubang)',
    widths: [50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000],
    heights: [50, 75, 100, 150],
    desc: 'Umum untuk kabel PV DC, power sedang, kontrol, dan instrumen dengan ventilasi.',
  },
  {
    id: 'ladder',
    label: 'Cable Ladder (Tangga / Heavy Duty)',
    widths: [100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200],
    heights: [50, 75, 100, 150],
    desc: 'Kabel power AC/DC besar & berat, sirkulasi panas maksimal.',
  },
  {
    id: 'wiremesh',
    label: 'Wiremesh Cable Tray (Basket)',
    widths: [50, 100, 150, 200, 300, 400, 500, 600],
    heights: [30, 50, 100, 150],
    desc: 'Data center, kabel LAN UTP/STP, fiber optic, monitoring & kontrol ringan.',
  },
  {
    id: 'trunking',
    label: 'Solid Bottom / Cable Trunking (Duct)',
    widths: [50, 100, 150, 200, 250, 300, 400, 500, 600],
    heights: [50, 75, 100, 150],
    desc: 'Perlindungan tertutup dari debu/UV/EMI untuk kabel PV atap, data, atau kontrol.',
  },
  {
    id: 'custom',
    label: 'Custom Ukuran (Input Manual)',
    widths: [],
    heights: [],
    desc: 'Masukkan lebar (W) dan tinggi (H) tray sesuai kebutuhan khusus.',
  },
]

export const ALL_TRAYS: TraySpec[] = []
for (const t of TRAY_TYPES) {
  if (t.id === 'custom') continue
  for (const h of t.heights) {
    for (const w of t.widths) {
      ALL_TRAYS.push({
        id: `${t.id}_${w}x${h}`,
        typeId: t.id,
        typeLabel: t.label,
        w,
        h,
        area: w * h,
      })
    }
  }
}

// ─── Math & Packing Functions ───
export function calcSingleArea(od: number, method: AreaMethod): number {
  if (method === 'square') return od * od
  return (Math.PI / 4) * od * od
}

export function computeTrayTotals(
  items: CableItem[],
  trayW: number,
  trayH: number,
  maxFillPct: number,
  sparePct: number,
  areaMethod: AreaMethod
): TrayTotals {
  let totalCount = 0
  let rawArea = 0
  let maxOD = 0

  for (const item of items) {
    const singleA = calcSingleArea(item.od, areaMethod)
    totalCount += item.qty
    rawArea += singleA * item.qty
    if (item.od > maxOD) maxOD = item.od
  }

  const designArea = rawArea * (1 + sparePct / 100)
  const trayArea = Math.max(0, trayW) * Math.max(0, trayH)
  const fillRatioRaw = trayArea > 0 ? (rawArea / trayArea) * 100 : 0
  const fillRatioDesign = trayArea > 0 ? (designArea / trayArea) * 100 : 0
  const minTrayArea = maxFillPct > 0 ? designArea / (maxFillPct / 100) : 0

  return { totalCount, rawArea, designArea, trayArea, fillRatioRaw, fillRatioDesign, minTrayArea, maxOD }
}

export function getRecommendedTrays(
  typeId: TrayTypeId,
  designArea: number,
  maxFillPct: number,
  maxOD: number
): TrayRecommendation[] {
  const effectiveType: Exclude<TrayTypeId, 'custom'> = typeId === 'custom' ? 'perforated' : typeId
  const tObj = TRAY_TYPES.find(t => t.id === effectiveType)
  if (!tObj) return []

  const minArea = maxFillPct > 0 ? designArea / (maxFillPct / 100) : 0
  const recs: TrayRecommendation[] = []

  for (const h of tObj.heights) {
    const matchingW = tObj.widths.find(w => w * h >= minArea && w >= maxOD && h >= maxOD)
    if (matchingW) {
      const area = matchingW * h
      const fill = area > 0 ? (designArea / area) * 100 : 0
      recs.push({ typeId: effectiveType, w: matchingW, h, area, fill })
    }
  }

  recs.sort((a, b) => a.area - b.area || (a.w >= a.h ? 0 : 1) - (b.w >= b.h ? 0 : 1) || a.h - b.h || a.w - b.w)
  return recs
}

export function packCablesInTray(
  items: CableItem[],
  trayW: number,
  maxDraw = 220
): { placed: PackedCircle[]; maxStackH: number; totalCircles: number; truncated: boolean } {
  const W = Math.max(20, trayW)
  const circles: { r: number; od: number; name: string; color: string }[] = []

  items.forEach((item, idx) => {
    const color = CABLE_COLORS[idx % CABLE_COLORS.length]
    for (let k = 0; k < item.qty; k++) {
      circles.push({ r: item.od / 2, od: item.od, name: item.name, color })
    }
  })

  const totalCircles = circles.length
  const truncated = totalCircles > maxDraw
  circles.sort((a, b) => b.r - a.r)
  const drawCircles = truncated ? circles.slice(0, maxDraw) : circles

  const placed: PackedCircle[] = []
  const eps = 0.05

  for (const c of drawCircles) {
    const r = c.r
    const minX = Math.min(r, W / 2)
    const maxX = Math.max(W - r, W / 2)

    const candX = new Set<number>()
    candX.add(minX)
    candX.add(maxX)
    const steps = 28
    for (let i = 0; i <= steps; i++) {
      candX.add(minX + ((maxX - minX) * i) / steps)
    }
    for (const p of placed) {
      const d = p.r + r + 0.2
      if (p.x - d >= minX && p.x - d <= maxX) candX.add(p.x - d)
      if (p.x + d >= minX && p.x + d <= maxX) candX.add(p.x + d)
      const dx = d * 0.707
      if (p.x - dx >= minX && p.x - dx <= maxX) candX.add(p.x - dx)
      if (p.x + dx >= minX && p.x + dx <= maxX) candX.add(p.x + dx)
    }

    let bestX = minX
    let bestY = Infinity

    for (const x of candX) {
      let y = r
      for (const p of placed) {
        const dx = Math.abs(x - p.x)
        const minDist = r + p.r + eps
        if (dx < minDist) {
          const dy = Math.sqrt(minDist * minDist - dx * dx)
          const reqY = p.y + dy
          if (reqY > y) y = reqY
        }
      }
      if (y < bestY - 0.01 || (Math.abs(y - bestY) <= 0.01 && x < bestX)) {
        bestY = y
        bestX = x
      }
    }
    placed.push({ ...c, x: bestX, y: bestY })
  }

  const maxStackH = placed.reduce((m, p) => Math.max(m, p.y + p.r), 0)
  return { placed, maxStackH, totalCircles, truncated }
}
