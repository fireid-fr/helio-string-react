import { useState, useMemo, useRef } from 'react'
import '../../styles/cable-tray.css'
import {
  CABLE_DB,
  CABLE_CATEGORIES,
  CABLE_COLORS,
  TRAY_TYPES,
  ALL_TRAYS,
  calcSingleArea,
  computeTrayTotals,
  getRecommendedTrays,
  packCablesInTray,
  type CableItem,
  type TrayTypeId,
  type AreaMethod,
} from '../../engine/cableTrayData'
import type { CableTrayPrefill } from '../../engine/handoff'

type SubTab = 'calc' | 'cableDB' | 'trayDB'
type InputMode = 'standard' | 'custom'

function fmtNum(val: number, decimals = 1): string {
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function fmtInt(val: number): string {
  return Math.round(val).toLocaleString('id-ID')
}

const DEFAULT_PV_ITEMS: CableItem[] = [
  { uid: 1, name: 'PV H1Z2Z2-K 1 x 4 mm²', od: 5.5, qty: 24 },
  { uid: 2, name: 'PV H1Z2Z2-K 1 x 6 mm²', od: 6.1, qty: 16 },
  { uid: 3, name: 'PV H1Z2Z2-K 1 x 10 mm²', od: 7.1, qty: 8 },
  { uid: 4, name: 'NYAF 1 x 16 mm²', od: 7.5, qty: 1 },
]

function pickBestTrayForItems(
  list: CableItem[],
  tType: TrayTypeId,
  maxFillPct: number,
  sparePct: number,
  areaMethod: AreaMethod
): { typeId: TrayTypeId; w: number; h: number } {
  const t = computeTrayTotals(list, 100, 50, maxFillPct, sparePct, areaMethod)
  if (t.totalCount > 0) {
    const recs = getRecommendedTrays(tType, t.designArea, maxFillPct, t.maxOD)
    if (recs.length > 0) {
      return { typeId: recs[0].typeId, w: recs[0].w, h: recs[0].h }
    }
  }
  return { typeId: tType, w: 100, h: 50 }
}

export default function CableTrayPage({ prefill }: { prefill?: CableTrayPrefill }) {
  const nextUid = useRef(10)

  // Core sizing state — defaults to prefill (if routed via handoff) or Solar PV example
  const [items, setItems] = useState<CableItem[]>(() =>
    prefill ? prefill.items.map((item, idx) => ({ ...item, uid: idx + 1 })) : DEFAULT_PV_ITEMS
  )
  const [trayType, setTrayType] = useState<TrayTypeId>(() =>
    prefill ? pickBestTrayForItems(prefill.items, 'perforated', 40, 20, 'circle').typeId : 'perforated'
  )
  const [trayW, setTrayW] = useState<number>(() =>
    prefill ? pickBestTrayForItems(prefill.items, 'perforated', 40, 20, 'circle').w : 100
  )
  const [trayH, setTrayH] = useState<number>(() =>
    prefill ? pickBestTrayForItems(prefill.items, 'perforated', 40, 20, 'circle').h : 50
  )
  const [maxFillPct, setMaxFillPct] = useState<number>(40)
  const [sparePct, setSparePct] = useState<number>(20)
  const [areaMethod, setAreaMethod] = useState<AreaMethod>('circle')
  const [lastPrefillSeq, setLastPrefillSeq] = useState<number | null>(
    () => prefill?.seq ?? null
  )
  const [bannerLabel, setBannerLabel] = useState<string | null>(
    () => prefill?.sourceLabel ?? null
  )

  // UI state
  const [activeTab, setActiveTab] = useState<SubTab>('calc')
  const [inputMode, setInputMode] = useState<InputMode>('standard')
  const [selectedCat, setSelectedCat] = useState<string>(CABLE_CATEGORIES[0])
  const [selectedCableId, setSelectedCableId] = useState<string>(CABLE_DB[1]?.id ?? CABLE_DB[0].id)
  const [stdQty, setStdQty] = useState<number>(6)
  const [customName, setCustomName] = useState<string>('')
  const [customOD, setCustomOD] = useState<number>(25)
  const [customQty, setCustomQty] = useState<number>(2)

  // Catalog filter state
  const [searchCable, setSearchCable] = useState<string>('')
  const [filterCat, setFilterCat] = useState<string>('ALL')
  const [filterTrayType, setFilterTrayType] = useState<string>('ALL')
  const [filterTrayHeight, setFilterTrayHeight] = useState<string>('ALL')
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string>(() =>
    prefill ? `Imported from ${prefill.sourceLabel}` : ''
  )

  // Apply incoming prefill whenever its sequence increments (render-time prop sync)
  if (prefill && prefill.seq !== lastPrefillSeq) {
    const nextItems = prefill.items.map((item, idx) => ({ ...item, uid: idx + 1 }))
    const picked = pickBestTrayForItems(nextItems, 'perforated', 40, 20, areaMethod)
    setLastPrefillSeq(prefill.seq)
    setItems(nextItems)
    setTrayType(picked.typeId)
    setTrayW(picked.w)
    setTrayH(picked.h)
    setMaxFillPct(40)
    setSparePct(20)
    setActiveTab('calc')
    setBannerLabel(prefill.sourceLabel)
    setToastMsg(`Imported from ${prefill.sourceLabel}`)
  }

  // Derived data
  const categoryCables = useMemo(
    () => CABLE_DB.filter(c => c.category === selectedCat),
    [selectedCat]
  )

  const previewCable = useMemo(
    () => CABLE_DB.find(c => c.id === selectedCableId) ?? categoryCables[0],
    [selectedCableId, categoryCables]
  )

  const availableTraysForType = useMemo(
    () =>
      ALL_TRAYS.filter(t => t.typeId === trayType).sort(
        (a, b) => a.h - b.h || a.w - b.w
      ),
    [trayType]
  )

  const totals = useMemo(
    () => computeTrayTotals(items, trayW, trayH, maxFillPct, sparePct, areaMethod),
    [items, trayW, trayH, maxFillPct, sparePct, areaMethod]
  )

  const recommendations = useMemo(
    () => getRecommendedTrays(trayType, totals.designArea, maxFillPct, totals.maxOD),
    [trayType, totals.designArea, maxFillPct, totals.maxOD]
  )

  const bestRec = recommendations[0] ?? null

  const packing = useMemo(
    () => packCablesInTray(items, trayW),
    [items, trayW]
  )

  const filteredCableDB = useMemo(() => {
    const q = searchCable.trim().toLowerCase()
    return CABLE_DB.filter(c => {
      if (filterCat !== 'ALL' && c.category !== filterCat) return false
      if (
        q &&
        !(
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.note.toLowerCase().includes(q)
        )
      ) {
        return false
      }
      return true
    })
  }, [searchCable, filterCat])

  const filteredTrayDB = useMemo(() => {
    return ALL_TRAYS.filter(t => {
      if (filterTrayType !== 'ALL' && t.typeId !== filterTrayType) return false
      if (filterTrayHeight !== 'ALL' && String(t.h) !== filterTrayHeight) return false
      return true
    }).sort((a, b) => a.typeId.localeCompare(b.typeId) || a.h - b.h || a.w - b.w)
  }, [filterTrayType, filterTrayHeight])

  // Actions
  const handleCategoryChange = (cat: string) => {
    setSelectedCat(cat)
    const first = CABLE_DB.find(c => c.category === cat)
    if (first) setSelectedCableId(first.id)
  }

  const addCableItem = (name: string, od: number, qty: number) => {
    const q = Math.max(1, Math.floor(qty) || 1)
    const d = Math.max(0.5, Number(od) || 1)
    setItems(prev => {
      const idx = prev.findIndex(i => i.name === name && Math.abs(i.od - d) < 0.01)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], qty: next[idx].qty + q }
        return next
      }
      const uid = nextUid.current++
      return [...prev, { uid, name, od: d, qty: q }]
    })
  }

  const updateItemQty = (uid: number, qty: number) => {
    const q = Math.max(1, Math.floor(qty) || 1)
    setItems(prev => prev.map(i => (i.uid === uid ? { ...i, qty: q } : i)))
  }

  const removeItem = (uid: number) => {
    setItems(prev => prev.filter(i => i.uid !== uid))
  }

  const handleTrayTypeChange = (newType: TrayTypeId) => {
    setTrayType(newType)
    if (newType === 'custom') return
    const list = ALL_TRAYS.filter(t => t.typeId === newType)
    const exists = list.some(t => t.w === trayW && t.h === trayH)
    if (!exists && list.length > 0) {
      const targetArea = trayW * trayH
      const closest = list.reduce(
        (best, cur) =>
          Math.abs(cur.area - targetArea) < Math.abs(best.area - targetArea) ? cur : best,
        list[0]
      )
      setTrayW(closest.w)
      setTrayH(closest.h)
    }
  }

  const autoPickTray = (
    overrideItems?: CableItem[],
    overrideType?: TrayTypeId,
    overrideMaxFill?: number,
    overrideSpare?: number
  ) => {
    const list = overrideItems ?? items
    const tType = overrideType ?? trayType
    const mFill = overrideMaxFill ?? maxFillPct
    const sp = overrideSpare ?? sparePct
    const t = computeTrayTotals(list, trayW, trayH, mFill, sp, areaMethod)
    if (t.totalCount === 0) return
    const recs = getRecommendedTrays(tType, t.designArea, mFill, t.maxOD)
    if (recs.length > 0) {
      setTrayType(recs[0].typeId)
      setTrayW(recs[0].w)
      setTrayH(recs[0].h)
    }
  }

  const loadPresetPV = () => {
    const next: CableItem[] = [
      { uid: nextUid.current++, name: 'PV H1Z2Z2-K 1 x 4 mm²', od: 5.5, qty: 24 },
      { uid: nextUid.current++, name: 'PV H1Z2Z2-K 1 x 6 mm²', od: 6.1, qty: 16 },
      { uid: nextUid.current++, name: 'PV H1Z2Z2-K 1 x 10 mm²', od: 7.1, qty: 8 },
      { uid: nextUid.current++, name: 'NYAF 1 x 16 mm²', od: 7.5, qty: 1 },
    ]
    setItems(next)
    setTrayType('perforated')
    setMaxFillPct(40)
    setSparePct(20)
    autoPickTray(next, 'perforated', 40, 20)
  }

  const loadPresetMDP = () => {
    const next: CableItem[] = [
      { uid: nextUid.current++, name: 'NYY 4 x 95 mm²', od: 43.0, qty: 2 },
      { uid: nextUid.current++, name: 'NYY 4 x 50 mm²', od: 34.0, qty: 3 },
      { uid: nextUid.current++, name: 'NYY 4 x 16 mm²', od: 24.0, qty: 4 },
      { uid: nextUid.current++, name: 'FRC 4 x 16 mm²', od: 23.0, qty: 2 },
      { uid: nextUid.current++, name: 'BC 50 mm²', od: 8.9, qty: 1 },
    ]
    setItems(next)
    setTrayType('ladder')
    setMaxFillPct(40)
    setSparePct(20)
    autoPickTray(next, 'ladder', 40, 20)
  }

  const loadPresetData = () => {
    const next: CableItem[] = [
      { uid: nextUid.current++, name: 'LAN UTP Cat 6', od: 6.0, qty: 48 },
      { uid: nextUid.current++, name: 'LAN S/FTP Cat 6A', od: 8.2, qty: 24 },
      { uid: nextUid.current++, name: 'Fiber Optic Indoor/Outdoor 12 Core', od: 9.5, qty: 6 },
      { uid: nextUid.current++, name: 'Coaxial RG6', od: 6.9, qty: 8 },
    ]
    setItems(next)
    setTrayType('wiremesh')
    setMaxFillPct(50)
    setSparePct(25)
    autoPickTray(next, 'wiremesh', 50, 25)
  }

  const handleExportCSV = () => {
    const typeLabel = TRAY_TYPES.find(t => t.id === trayType)?.label ?? trayType
    const lines = [
      'RINGKASAN PERHITUNGAN SIZING CABLE TRAY — HELIOSTRING',
      `Tipe Tray,"${typeLabel}"`,
      `Ukuran Tray (W x H),${trayW} x ${trayH} mm (Luas: ${totals.trayArea} mm2)`,
      `Metode Luas Kabel,${areaMethod === 'circle' ? 'Lingkaran (pi/4 * D^2)' : 'Persegi (D^2)'}`,
      `Batas Max Fill,${maxFillPct}%`,
      `Spare Ekspansi,${sparePct}%`,
      `Total Luas Kabel Murni,${totals.rawArea.toFixed(1)} mm2`,
      `Total Luas Desain (+Spare),${totals.designArea.toFixed(1)} mm2`,
      `Fill Ratio Aktual,${totals.fillRatioDesign.toFixed(1)}%`,
      '',
      'Nama Kabel,OD (mm),Qty,Luas 1x (mm2),Subtotal (mm2)',
      ...items.map(i => {
        const a1 = calcSingleArea(i.od, areaMethod)
        return `"${i.name}",${i.od},${i.qty},${a1.toFixed(1)},${(a1 * i.qty).toFixed(1)}`
      }),
    ]
    const csv = lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cable-tray-sizing-${trayW}x${trayH}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setToastMsg('File CSV hasil perhitungan berhasil diunduh.')
    setTimeout(() => setToastMsg(''), 3500)
  }

  // Status evaluation
  const isEmpty = totals.totalCount === 0
  const isOver =
    !isEmpty &&
    (totals.fillRatioDesign > maxFillPct || totals.maxOD > trayW || totals.maxOD > trayH)
  const isNear = !isEmpty && !isOver && totals.fillRatioDesign > maxFillPct * 0.85

  const statusText = isEmpty
    ? 'KOSONG'
    : isOver
    ? 'OVERLOAD'
    : isNear
    ? 'MENDEKATI BATAS'
    : 'AMAN'

  const statusColor = isEmpty
    ? 'var(--text-secondary)'
    : isOver
    ? 'var(--danger)'
    : isNear
    ? 'var(--warning)'
    : 'var(--success)'

  // SVG Cross-section geometry
  const W = Math.max(20, trayW)
  const H = Math.max(20, trayH)
  const svgW = 460
  const padL = 56
  const padR = 28
  const padT = 36
  const padB = 42
  const availW = svgW - padL - padR
  const maxDisplayH = Math.max(H, packing.maxStackH)
  const maxSvgH = 265
  const availH = maxSvgH - padT - padB
  const scale = Math.min(availW / W, availH / Math.max(maxDisplayH, 40))
  const drawW = W * scale
  const drawH = H * scale
  const drawStackH = maxDisplayH * scale
  const svgH = Math.max(170, Math.round(drawStackH + padT + padB))
  const originX = (svgW - drawW) / 2
  const floorY = svgH - padB
  const topTrayY = floorY - drawH
  const fillLineY = floorY - drawH * (maxFillPct / 100)

  const physicalOverflow = packing.maxStackH > H + 0.5 || totals.maxOD > W
  const physicalWarnings: string[] = []
  if (totals.maxOD > W) {
    physicalWarnings.push(`Diameter kabel terbesar (${totals.maxOD} mm) melebihi lebar tray (${W} mm).`)
  }
  if (totals.maxOD > H) {
    physicalWarnings.push(`Diameter kabel terbesar (${totals.maxOD} mm) melebihi tinggi bibir tray (${H} mm).`)
  }
  if (physicalOverflow && totals.maxOD <= H && totals.maxOD <= W) {
    physicalWarnings.push(
      `Simulasi tumpukan fisik kabel (${fmtNum(packing.maxStackH, 1)} mm) melampaui tinggi tray (${H} mm).`
    )
  }

  return (
    <div className="ct-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* Header */}
      <header className="ct-header">
        <div className="ct-header-left">
          <div className="ct-header-icon">📐</div>
          <div>
            <div className="ct-title-row">
              <h1 className="ct-title">Cable Tray Sizing Calculator</h1>
              <span className="ct-badge">Rasio Luasan Kabel / Tray</span>
            </div>
            <p className="ct-subtitle">
              Hitung fill ratio, rekomendasi ukuran tray otomatis, dan simulasi penampang (Solar PV EN 50618, NYY, N2XY, NYFGbY, FRC, Kontrol &amp; Data).
            </p>
          </div>
        </div>
        <div className="ct-presets">
          <button type="button" className="ct-btn ct-btn-primary" onClick={loadPresetPV}>
            ☀️ Contoh Solar PV
          </button>
          <button type="button" className="ct-btn" onClick={loadPresetMDP}>
            ⚡ Contoh Power MDP
          </button>
          <button type="button" className="ct-btn" onClick={loadPresetData}>
            🌐 Contoh Data Center
          </button>
          <button type="button" className="ct-btn ct-btn-danger" onClick={() => { setItems([]); setBannerLabel(null) }}>
            Reset
          </button>
        </div>
      </header>

      {bannerLabel && (
        <div className="ct-prefill-banner" role="status">
          <span>
            📐 Imported from <strong>{bannerLabel}</strong> — semua item dan ukuran tray bebas Anda edit manual
          </span>
          <button
            type="button"
            className="ct-banner-close"
            onClick={() => setBannerLabel(null)}
            aria-label="Dismiss import notice"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <nav className="ct-tabs" role="tablist">
        <button
          type="button"
          className={`ct-tab ${activeTab === 'calc' ? 'active' : ''}`}
          onClick={() => setActiveTab('calc')}
        >
          1. Kalkulator &amp; Sizing
        </button>
        <button
          type="button"
          className={`ct-tab ${activeTab === 'cableDB' ? 'active' : ''}`}
          onClick={() => setActiveTab('cableDB')}
        >
          2. Katalog Ukuran Kabel ({CABLE_DB.length})
        </button>
        <button
          type="button"
          className={`ct-tab ${activeTab === 'trayDB' ? 'active' : ''}`}
          onClick={() => setActiveTab('trayDB')}
        >
          3. Katalog Ukuran Tray ({ALL_TRAYS.length})
        </button>
      </nav>

      {/* ==================== TAB 1: CALCULATOR ==================== */}
      {activeTab === 'calc' && (
        <>
          {/* KPI Summary */}
          <section className="ct-kpi-grid">
            <div className="ct-kpi-card">
              <span className="ct-kpi-label">Total Luas Kabel (+Spare)</span>
              <span className="ct-kpi-value">{fmtNum(totals.designArea, 1)} mm²</span>
              <span className="ct-kpi-sub">
                {totals.totalCount} kabel • Murni: {fmtNum(totals.rawArea, 1)} mm²
              </span>
            </div>

            <div className="ct-kpi-card">
              <span className="ct-kpi-label">Luas Penampang Tray</span>
              <span className="ct-kpi-value">{fmtInt(totals.trayArea)} mm²</span>
              <span className="ct-kpi-sub">
                W × H = {trayW} × {trayH} mm
              </span>
            </div>

            <div className="ct-kpi-card">
              <span className="ct-kpi-label">Fill Ratio (Kabel / Tray)</span>
              <div className="ct-kpi-val-row">
                <span className="ct-kpi-value" style={{ color: statusColor }}>
                  {fmtNum(totals.fillRatioDesign, 1)}%
                </span>
                <span className="ct-status-pill" style={{ color: statusColor }}>
                  {statusText}
                </span>
              </div>
              <div className="ct-progress-bg">
                <div
                  className="ct-progress-fill"
                  style={{
                    width: `${Math.min(100, totals.fillRatioDesign)}%`,
                    backgroundColor: statusColor,
                  }}
                />
              </div>
            </div>

            <div className="ct-kpi-card">
              <span className="ct-kpi-label">Rekomendasi Tray Minimum</span>
              <span className="ct-kpi-value" style={{ color: 'var(--accent-solar)' }}>
                {isEmpty ? '-' : bestRec ? `${bestRec.w} × ${bestRec.h} mm` : 'Multi-Tray / >Max'}
              </span>
              <span className="ct-kpi-sub">
                {isEmpty
                  ? 'Tambahkan kabel terlebih dahulu'
                  : bestRec
                  ? `Fill ${fmtNum(bestRec.fill, 1)}% • Min: ${fmtInt(totals.minTrayArea)} mm²`
                  : `Butuh min ${fmtInt(totals.minTrayArea)} mm² (bagi 2 tray)`}
              </span>
            </div>
          </section>

          {/* 2-Column Main Grid */}
          <div className="ct-grid">
            {/* LEFT COLUMN: Cable Input + Table + Formula */}
            <div className="ct-col">
              {/* Add Cable Card */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Tambah Kabel ke Daftar</h2>
                  <div className="ct-mode-switch">
                    <button
                      type="button"
                      className={`ct-mode-btn ${inputMode === 'standard' ? 'active' : ''}`}
                      onClick={() => setInputMode('standard')}
                    >
                      Standar Katalog
                    </button>
                    <button
                      type="button"
                      className={`ct-mode-btn ${inputMode === 'custom' ? 'active' : ''}`}
                      onClick={() => setInputMode('custom')}
                    >
                      Input Custom OD
                    </button>
                  </div>
                </div>

                {inputMode === 'standard' ? (
                  <div className="ct-form-grid">
                    <div className="ct-field ct-span-4">
                      <label className="ct-label">Kategori / Jenis Kabel</label>
                      <select
                        className="ct-select"
                        value={selectedCat}
                        onChange={e => handleCategoryChange(e.target.value)}
                      >
                        {CABLE_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ct-field ct-span-5">
                      <label className="ct-label">Ukuran Kabel (Core × mm² | OD)</label>
                      <select
                        className="ct-select"
                        value={previewCable?.id ?? ''}
                        onChange={e => setSelectedCableId(e.target.value)}
                      >
                        {categoryCables.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name} (Ø {c.od} mm)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ct-field ct-span-3">
                      <label className="ct-label">Jumlah (Batang)</label>
                      <div className="ct-inline-group">
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          className="ct-input"
                          value={stdQty}
                          onChange={e => setStdQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        />
                        <button
                          type="button"
                          className="ct-btn ct-btn-primary"
                          onClick={() =>
                            previewCable && addCableItem(previewCable.name, previewCable.od, stdQty)
                          }
                        >
                          + Tambah
                        </button>
                      </div>
                    </div>

                    {previewCable && (
                      <div className="ct-span-12 ct-preview-bar">
                        <span>
                          Ø Luar: <strong>{previewCable.od} mm</strong> • Luas π/4·D²:{' '}
                          <strong>{fmtNum(calcSingleArea(previewCable.od, 'circle'), 1)} mm²</strong>{' '}
                          • Luas D²:{' '}
                          <strong>{fmtNum(calcSingleArea(previewCable.od, 'square'), 1)} mm²</strong>
                        </span>
                        <span style={{ fontStyle: 'italic' }}>{previewCable.note}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="ct-form-grid">
                    <div className="ct-field ct-span-5">
                      <label className="ct-label">Nama / Spesifikasi Kabel</label>
                      <input
                        type="text"
                        className="ct-input"
                        placeholder="mis. PV 1x6 mm² (Datasheet)"
                        value={customName}
                        onChange={e => setCustomName(e.target.value)}
                      />
                    </div>
                    <div className="ct-field ct-span-3">
                      <label className="ct-label">Diameter Luar (mm)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0.5}
                        max={200}
                        className="ct-input"
                        value={customOD}
                        onChange={e => setCustomOD(parseFloat(e.target.value) || 1)}
                      />
                    </div>
                    <div className="ct-field ct-span-4">
                      <label className="ct-label">Jumlah (Batang)</label>
                      <div className="ct-inline-group">
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          className="ct-input"
                          value={customQty}
                          onChange={e => setCustomQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        />
                        <button
                          type="button"
                          className="ct-btn ct-btn-primary"
                          onClick={() =>
                            addCableItem(
                              customName.trim() || `Kabel Custom Ø ${customOD} mm`,
                              customOD,
                              customQty
                            )
                          }
                        >
                          + Tambah
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Selected Cables Table */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Daftar Kabel dalam Tray</h2>
                  <button type="button" className="ct-btn" onClick={handleExportCSV}>
                    📥 Export CSV / Excel
                  </button>
                </div>

                <div className="ct-table-wrap">
                  <table className="ct-table">
                    <thead>
                      <tr>
                        <th>Kabel</th>
                        <th className="ct-num">OD (mm)</th>
                        <th className="ct-center">Qty</th>
                        <th className="ct-num">Luas 1x (mm²)</th>
                        <th className="ct-num">Subtotal (mm²)</th>
                        <th className="ct-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="ct-empty-cell">
                            Belum ada kabel. Tambahkan kabel di atas atau pilih preset <strong>Contoh Solar PV</strong> / <strong>Power MDP</strong> / <strong>Data Center</strong>.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => {
                          const a1 = calcSingleArea(item.od, areaMethod)
                          const sub = a1 * item.qty
                          const color = CABLE_COLORS[idx % CABLE_COLORS.length]
                          return (
                            <tr key={item.uid}>
                              <td>
                                <div className="ct-cable-cell">
                                  <span className="ct-dot" style={{ background: color }} />
                                  <span>{item.name}</span>
                                </div>
                              </td>
                              <td className="ct-num">{fmtNum(item.od, 1)}</td>
                              <td className="ct-center">
                                <input
                                  type="number"
                                  min={1}
                                  max={5000}
                                  className="ct-qty-input"
                                  value={item.qty}
                                  onChange={e => updateItemQty(item.uid, parseInt(e.target.value, 10))}
                                />
                              </td>
                              <td className="ct-num">{fmtNum(a1, 1)}</td>
                              <td className="ct-num" style={{ fontWeight: 700 }}>
                                {fmtNum(sub, 1)}
                              </td>
                              <td className="ct-center">
                                <button
                                  type="button"
                                  className="ct-btn ct-btn-danger ct-btn-xs"
                                  onClick={() => removeItem(item.uid)}
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                    {items.length > 0 && (
                      <tfoot>
                        <tr>
                          <td colSpan={4}>Total Luas Murni ({totals.totalCount} kabel)</td>
                          <td className="ct-num">{fmtNum(totals.rawArea, 1)} mm²</td>
                          <td />
                        </tr>
                        {sparePct > 0 && (
                          <tr>
                            <td colSpan={4} style={{ color: 'var(--text-secondary)' }}>
                              Total Luas Desain (+{sparePct}% Spare)
                            </td>
                            <td className="ct-num" style={{ color: 'var(--accent-solar)' }}>
                              {fmtNum(totals.designArea, 1)} mm²
                            </td>
                            <td />
                          </tr>
                        )}
                      </tfoot>
                    )}
                  </table>
                </div>
                {toastMsg && <div className="ct-toast">{toastMsg}</div>}
              </section>

              {/* Formula Breakdown */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Rincian Rumus &amp; Parameter Perhitungan</h2>
                </div>
                <div className="ct-formula-grid">
                  <div className="ct-formula-box">
                    <strong>1. Luas Penampang Kabel</strong>
                    <span className="ct-formula-code">
                      {areaMethod === 'circle'
                        ? 'A_kabel = (π / 4) × D²'
                        : 'A_kabel = D² (Persegi Pembungkus)'}
                    </span>
                    <div className="ct-formula-row">
                      <span>Total Luas Murni</span>
                      <strong>{fmtNum(totals.rawArea, 1)} mm²</strong>
                    </div>
                    <div className="ct-formula-row">
                      <span>Dengan Spare ({sparePct}%)</span>
                      <strong>{fmtNum(totals.designArea, 1)} mm²</strong>
                    </div>
                  </div>
                  <div className="ct-formula-box">
                    <strong>2. Rasio Pengisian (Fill Ratio)</strong>
                    <span className="ct-formula-code">Fill % = (A_desain / (W × H)) × 100%</span>
                    <div className="ct-formula-row">
                      <span>Luas Penampang Tray</span>
                      <strong>{fmtInt(totals.trayArea)} mm²</strong>
                    </div>
                    <div className="ct-formula-row">
                      <span>Luas Tray Min (batas {maxFillPct}%)</span>
                      <strong>{fmtInt(totals.minTrayArea)} mm²</strong>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Tray Config + SVG Viz + Recommendations */}
            <div className="ct-col">
              {/* Tray Selector & Sliders */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Spesifikasi Cable Tray &amp; Batas Fill</h2>
                  <button
                    type="button"
                    className="ct-btn ct-btn-primary ct-btn-xs"
                    onClick={() => autoPickTray()}
                  >
                    Pilih Otomatis
                  </button>
                </div>

                <div className="ct-form-grid">
                  <div className="ct-field ct-span-6">
                    <label className="ct-label">Tipe Cable Tray</label>
                    <select
                      className="ct-select"
                      value={trayType}
                      onChange={e => handleTrayTypeChange(e.target.value as TrayTypeId)}
                    >
                      {TRAY_TYPES.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ct-field ct-span-6">
                    <label className="ct-label">Ukuran Tray (W × H mm)</label>
                    {trayType === 'custom' ? (
                      <select className="ct-select" disabled value="custom">
                        <option value="custom">
                          Custom ({trayW} × {trayH} mm)
                        </option>
                      </select>
                    ) : (
                      <select
                        className="ct-select"
                        value={`${trayW}x${trayH}`}
                        onChange={e => {
                          const [w, h] = e.target.value.split('x').map(Number)
                          if (w && h) {
                            setTrayW(w)
                            setTrayH(h)
                          }
                        }}
                      >
                        {availableTraysForType.map(t => (
                          <option key={t.id} value={`${t.w}x${t.h}`}>
                            {t.w} × {t.h} mm ({fmtInt(t.area)} mm²)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {trayType === 'custom' && (
                    <>
                      <div className="ct-field ct-span-6">
                        <label className="ct-label">Lebar W (mm)</label>
                        <input
                          type="number"
                          min={20}
                          max={2000}
                          step={10}
                          className="ct-input"
                          value={trayW}
                          onChange={e => setTrayW(Math.max(20, parseInt(e.target.value, 10) || 100))}
                        />
                      </div>
                      <div className="ct-field ct-span-6">
                        <label className="ct-label">Tinggi H (mm)</label>
                        <input
                          type="number"
                          min={20}
                          max={500}
                          step={5}
                          className="ct-input"
                          value={trayH}
                          onChange={e => setTrayH(Math.max(20, parseInt(e.target.value, 10) || 50))}
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Max Fill Slider */}
                <div className="ct-slider-block">
                  <div className="ct-slider-head">
                    <span>Batas Maksimum Fill Ratio</span>
                    <strong>{maxFillPct}%</strong>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={60}
                    step={5}
                    value={maxFillPct}
                    onChange={e => setMaxFillPct(Number(e.target.value))}
                  />
                  <div className="ct-slider-ticks">
                    <span>20% (Longgar)</span>
                    <span>40% (PV / Power)</span>
                    <span>50% (Kontrol / Data)</span>
                    <span>60%</span>
                  </div>
                </div>

                {/* Spare Slider */}
                <div className="ct-slider-block">
                  <div className="ct-slider-head">
                    <span>Cadangan Ekspansi (Spare)</span>
                    <strong>{sparePct}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={sparePct}
                    onChange={e => setSparePct(Number(e.target.value))}
                  />
                </div>

                {/* Area Method */}
                <div className="ct-method-row">
                  <span>Metode Luas Kabel:</span>
                  <div className="ct-radio-group">
                    <label className="ct-radio-label">
                      <input
                        type="radio"
                        name="ctAreaMethod"
                        checked={areaMethod === 'circle'}
                        onChange={() => setAreaMethod('circle')}
                      />
                      <span>Lingkaran (π/4·D²)</span>
                    </label>
                    <label className="ct-radio-label">
                      <input
                        type="radio"
                        name="ctAreaMethod"
                        checked={areaMethod === 'square'}
                        onChange={() => setAreaMethod('square')}
                      />
                      <span>Persegi (D²)</span>
                    </label>
                  </div>
                </div>
              </section>

              {/* Cross-section SVG Visualization */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Visualisasi Penampang Tray</h2>
                  <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                    {W} × {H} mm
                    {packing.truncated ? ` (tampil ${packing.placed.length}/${packing.totalCircles})` : ''}
                  </span>
                </div>

                <div className="ct-viz-box">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    width="100%"
                    style={{ maxWidth: svgW, height: 'auto' }}
                    role="img"
                    aria-label={`Visualisasi penampang cable tray ${W} x ${H} mm`}
                  >
                    <rect
                      x={originX}
                      y={topTrayY}
                      width={drawW}
                      height={drawH}
                      fill="rgba(255,255,255,0.03)"
                    />

                    {/* Target Max Fill Line */}
                    <line
                      x1={originX}
                      y1={fillLineY}
                      x2={originX + drawW}
                      y2={fillLineY}
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="5 4"
                    />
                    <text
                      x={originX + drawW - 4}
                      y={fillLineY - 5}
                      textAnchor="end"
                      fontSize={12}
                      fill="#f59e0b"
                      fontFamily="monospace"
                    >
                      Batas {maxFillPct}%
                    </text>

                    {/* Packed Cable Circles */}
                    {packing.placed.map((p, idx) => {
                      const cx = originX + p.x * scale
                      const cy = floorY - p.y * scale
                      const cr = Math.max(2, p.r * scale)
                      const isOut =
                        p.y + p.r > H + 0.5 || p.x - p.r < -0.5 || p.x + p.r > W + 0.5
                      return (
                        <circle
                          key={idx}
                          cx={cx}
                          cy={cy}
                          r={cr}
                          fill={isOut ? '#f43f5e' : p.color}
                          fillOpacity={0.86}
                          stroke="#080d1a"
                          strokeWidth={1}
                        >
                          <title>{`${p.name} (Ø ${p.od} mm)`}</title>
                        </circle>
                      )
                    })}

                    {/* Tray Channel Wall */}
                    <path
                      d={`M ${originX - 8} ${topTrayY} L ${originX} ${topTrayY} L ${originX} ${floorY} L ${originX + drawW} ${floorY} L ${originX + drawW} ${topTrayY} L ${originX + drawW + 8} ${topTrayY}`}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />

                    {/* Trunking Top Cover */}
                    {trayType === 'trunking' && (
                      <line
                        x1={originX - 4}
                        y1={topTrayY}
                        x2={originX + drawW + 4}
                        y2={topTrayY}
                        stroke="#e2e8f0"
                        strokeWidth={2.5}
                        strokeDasharray="6 3"
                      />
                    )}

                    {/* Perforation slots */}
                    {trayType === 'perforated' &&
                      Array.from({ length: Math.max(3, Math.min(10, Math.floor(drawW / 26))) }).map(
                        (_, i, arr) => {
                          const step = drawW / arr.length
                          const sx = originX + i * step + step * 0.25
                          return (
                            <rect
                              key={i}
                              x={sx}
                              y={floorY + 1}
                              width={step * 0.5}
                              height={3.5}
                              rx={1.5}
                              fill="#080d1a"
                            />
                          )
                        }
                      )}

                    {/* Width Dimension */}
                    <line
                      x1={originX}
                      y1={floorY + 18}
                      x2={originX + drawW}
                      y2={floorY + 18}
                      stroke="#94a3b8"
                      strokeWidth={1.2}
                    />
                    <line x1={originX} y1={floorY + 13} x2={originX} y2={floorY + 23} stroke="#94a3b8" strokeWidth={1.2} />
                    <line x1={originX + drawW} y1={floorY + 13} x2={originX + drawW} y2={floorY + 23} stroke="#94a3b8" strokeWidth={1.2} />
                    <text
                      x={originX + drawW / 2}
                      y={floorY + 34}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill="#f8fafc"
                      fontFamily="monospace"
                    >
                      W = {W} mm
                    </text>

                    {/* Height Dimension */}
                    <line
                      x1={originX - 18}
                      y1={topTrayY}
                      x2={originX - 18}
                      y2={floorY}
                      stroke="#94a3b8"
                      strokeWidth={1.2}
                    />
                    <line x1={originX - 23} y1={topTrayY} x2={originX - 13} y2={topTrayY} stroke="#94a3b8" strokeWidth={1.2} />
                    <line x1={originX - 23} y1={floorY} x2={originX - 13} y2={floorY} stroke="#94a3b8" strokeWidth={1.2} />
                    <text
                      x={originX - 24}
                      y={(topTrayY + floorY) / 2 + 4}
                      textAnchor="end"
                      fontSize={12}
                      fontWeight={700}
                      fill="#f8fafc"
                      fontFamily="monospace"
                    >
                      H={H}
                    </text>
                  </svg>
                </div>

                {items.length > 0 && (
                  <div className="ct-viz-legend">
                    {items.map((item, idx) => (
                      <span key={item.uid} className="ct-viz-legend-item">
                        <span
                          className="ct-dot"
                          style={{ background: CABLE_COLORS[idx % CABLE_COLORS.length] }}
                        />
                        <span>
                          {item.name} ×{item.qty}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {physicalWarnings.length > 0 && (
                  <div className="ct-alert-danger">
                    Peringatan Fisik: {physicalWarnings.join(' ')}
                  </div>
                )}
              </section>

              {/* Alternative Recommendations */}
              <section className="ct-card">
                <div className="ct-card-head">
                  <h2 className="ct-card-title">Alternatif Rekomendasi Ukuran Tray</h2>
                </div>
                {isEmpty ? (
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>
                    Tambahkan kabel untuk melihat rekomendasi ukuran tray.
                  </p>
                ) : recommendations.length === 0 ? (
                  <div className="ct-alert-danger">
                    Kebutuhan luasan ({fmtInt(totals.minTrayArea)} mm²) melebihi kapasitas 1 tray standar pada tipe ini. Pertimbangkan membagi menjadi 2 tray paralel atau gunakan Cable Ladder.
                  </div>
                ) : (
                  <div className="ct-rec-grid">
                    {recommendations.map((r, i) => {
                      const isSel = r.w === trayW && r.h === trayH && trayType !== 'custom'
                      return (
                        <button
                          key={`${r.w}x${r.h}`}
                          type="button"
                          className={`ct-rec-card ${isSel ? 'selected' : ''}`}
                          onClick={() => {
                            setTrayType(r.typeId)
                            setTrayW(r.w)
                            setTrayH(r.h)
                          }}
                        >
                          <div className="ct-rec-top">
                            <span className="ct-rec-size">
                              {r.w} × {r.h} mm
                            </span>
                            {i === 0 && <span className="ct-rec-best">Terbaik</span>}
                          </div>
                          <div className="ct-rec-meta">
                            <span>Luas: {fmtInt(r.area)} mm²</span>
                            <span className="ct-rec-fill">Fill {fmtNum(r.fill, 1)}%</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      {/* ==================== TAB 2: CABLE CATALOG ==================== */}
      {activeTab === 'cableDB' && (
        <section className="ct-card">
          <div className="ct-card-head">
            <div>
              <h2 className="ct-card-title">Katalog Lengkap Ukuran &amp; Diameter Luar Kabel</h2>
              <p className="ct-subtitle">
                Standar EN 50618 (PV), SNI / SPLN / IEC 60502. Klik "+ Tambah" untuk memasukkan langsung ke kalkulator.
              </p>
            </div>
            <div className="ct-toolbar">
              <input
                type="text"
                className="ct-input ct-search"
                placeholder="Cari kabel (mis. PV 1 x 6, NYY 4 x 50, Cat 6)..."
                value={searchCable}
                onChange={e => setSearchCable(e.target.value)}
              />
              <select
                className="ct-select"
                style={{ width: 'auto' }}
                value={filterCat}
                onChange={e => setFilterCat(e.target.value)}
              >
                <option value="ALL">Semua Kategori ({CABLE_DB.length})</option>
                {CABLE_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ct-table-wrap">
            <table className="ct-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Tipe &amp; Ukuran</th>
                  <th className="ct-num">OD (mm)</th>
                  <th className="ct-num">Luas π/4·D² (mm²)</th>
                  <th className="ct-num">Luas D² (mm²)</th>
                  <th>Keterangan</th>
                  <th className="ct-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredCableDB.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="ct-empty-cell">
                      Tidak ada kabel yang cocok dengan pencarian &ldquo;{searchCable}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredCableDB.map(c => (
                    <tr key={c.id}>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.category}</td>
                      <td style={{ fontWeight: 600 }}>{c.name}</td>
                      <td className="ct-num">{fmtNum(c.od, 1)}</td>
                      <td className="ct-num">{fmtNum(calcSingleArea(c.od, 'circle'), 1)}</td>
                      <td className="ct-num">{fmtNum(calcSingleArea(c.od, 'square'), 1)}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.note}</td>
                      <td className="ct-center">
                        <button
                          type="button"
                          className="ct-btn ct-btn-primary ct-btn-xs"
                          onClick={() => {
                            addCableItem(c.name, c.od, 1)
                            setAddedFeedbackId(c.id)
                            setTimeout(() => setAddedFeedbackId(null), 900)
                          }}
                        >
                          {addedFeedbackId === c.id ? 'Ditambahkan!' : '+ Tambah'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: TRAY CATALOG ==================== */}
      {activeTab === 'trayDB' && (
        <section className="ct-card">
          <div className="ct-card-head">
            <div>
              <h2 className="ct-card-title">Katalog Semua Ukuran Standar Cable Tray</h2>
              <p className="ct-subtitle">
                Standar pasaran Indonesia &amp; IEC/NEMA (panjang 2.400 / 3.000 mm). Status otomatis dievaluasi terhadap daftar kabel aktif.
              </p>
            </div>
            <div className="ct-toolbar">
              <select
                className="ct-select"
                style={{ width: 'auto' }}
                value={filterTrayType}
                onChange={e => setFilterTrayType(e.target.value)}
              >
                <option value="ALL">Semua Tipe Tray</option>
                {TRAY_TYPES.filter(t => t.id !== 'custom').map(t => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                className="ct-select"
                style={{ width: 'auto' }}
                value={filterTrayHeight}
                onChange={e => setFilterTrayHeight(e.target.value)}
              >
                <option value="ALL">Semua Tinggi (H)</option>
                <option value="30">H = 30 mm</option>
                <option value="50">H = 50 mm</option>
                <option value="75">H = 75 mm</option>
                <option value="100">H = 100 mm</option>
                <option value="150">H = 150 mm</option>
              </select>
            </div>
          </div>

          <div className="ct-table-wrap">
            <table className="ct-table">
              <thead>
                <tr>
                  <th>Tipe Tray</th>
                  <th>Ukuran W × H (mm)</th>
                  <th className="ct-num">Luas Total (mm²)</th>
                  <th className="ct-num">Kapasitas 40% (mm²)</th>
                  <th className="ct-num">Kapasitas 50% (mm²)</th>
                  <th className="ct-num">Fill Saat Ini</th>
                  <th className="ct-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrayDB.map(t => {
                  const fill = totals.designArea > 0 ? (totals.designArea / t.area) * 100 : 0
                  const ok =
                    totals.totalCount === 0 ||
                    (fill <= maxFillPct && t.w >= totals.maxOD && t.h >= totals.maxOD)
                  const fillColor =
                    totals.totalCount === 0
                      ? 'var(--text-secondary)'
                      : ok
                      ? 'var(--success)'
                      : 'var(--danger)'
                  const isCurrent = trayType === t.typeId && trayW === t.w && trayH === t.h

                  return (
                    <tr key={t.id} className={isCurrent ? 'ct-row-active' : ''}>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{t.typeLabel}</td>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {t.w} × {t.h} mm
                      </td>
                      <td className="ct-num">{fmtInt(t.area)}</td>
                      <td className="ct-num">{fmtInt(t.area * 0.4)}</td>
                      <td className="ct-num">{fmtInt(t.area * 0.5)}</td>
                      <td className="ct-num" style={{ color: fillColor, fontWeight: 700 }}>
                        {totals.totalCount === 0 ? '-' : `${fmtNum(fill, 1)}% (${ok ? 'OK' : 'PENUH'})`}
                      </td>
                      <td className="ct-center">
                        <button
                          type="button"
                          className={`ct-btn ct-btn-xs ${isCurrent ? 'ct-btn-primary' : ''}`}
                          onClick={() => {
                            setTrayType(t.typeId)
                            setTrayW(t.w)
                            setTrayH(t.h)
                            setActiveTab('calc')
                          }}
                        >
                          {isCurrent ? 'Aktif' : 'Gunakan'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="ct-footer-note">
        Catatan Teknik: Diameter luar (OD) merupakan estimasi nominal standar EN 50618 / SNI / SPLN / IEC. Verifikasi ulang terhadap datasheet pabrikan &amp; faktor derating grouping sesuai PUIL / IEC 60364-5-52 / NEC 392.
      </p>
    </div>
  )
}
