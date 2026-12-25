import { useState, useMemo, useRef } from 'react'
import '../../styles/cable-breaker.css'
import {
  CompleteCableBreakerInput,
  CableBreakerPrefill,
  SystemMode,
  VoltageOption,
  LvInsulationType,
  PhaseCount,
  BreakerLoadType,
  DcInputMode,
  DcSafetyMode,
  ConductorType,
  InstallMethod,
  calculateCableBreaker,
  createDefaultCableBreakerInput,
} from '../../engine/cableBreakerCalc'
import { cableBrands } from '../../engine/cableBreakerData'
import {
  exportCableBreakerPDF,
  exportCableBreakerXLSX,
} from '../../services/cableBreakerExport'

/* ==================== Types ==================== */

interface ToggleOpt<T extends string> {
  id: T
  label: string
}

type DraftField =
  | 'acVoltage'
  | 'dcVoltage'
  | 'powerKw'
  | 'stringIsc'
  | 'stringCount'
  | 'cableLength'

/* ==================== Constants ==================== */

const SYSTEM_MODE_OPTIONS: ToggleOpt<SystemMode>[] = [
  { id: 'ac', label: '⚡ AC System' },
  { id: 'dc', label: '☀️ DC PV System' },
]

const VOLTAGE_OPTIONS: ToggleOpt<VoltageOption>[] = [
  { id: 'lv', label: 'LV (≤1.5 kV)' },
  { id: 'mv', label: 'MV (1–36 kV)' },
]

const PHASE_OPTIONS: ToggleOpt<'3' | '1'>[] = [
  { id: '3', label: '3~ (Three-Phase)' },
  { id: '1', label: '1~ (Single-Phase)' },
]

const BREAKER_LOAD_OPTIONS: ToggleOpt<BreakerLoadType>[] = [
  { id: 'continuous_pv', label: '1.25× PV / Continuous' },
  { id: 'general', label: '1.0× General Load' },
]

const LV_INSULATION_OPTIONS: ToggleOpt<LvInsulationType>[] = [
  { id: 'xlpe', label: 'XLPE 90°C (N2XY)' },
  { id: 'pvc', label: 'PVC 70°C (NYY)' },
]

const SIZING_BASIS_OPTIONS: ToggleOpt<'kha' | 'vdrop'>[] = [
  { id: 'kha', label: 'Murni KHA Arus' },
  { id: 'vdrop', label: 'KHA + Batas V-Drop' },
]

const DC_INPUT_OPTIONS: ToggleOpt<DcInputMode>[] = [
  { id: 'isc', label: 'PV String (Isc × Np)' },
  { id: 'power', label: 'DC Feeder (kW)' },
]

const DC_VOC_OPTIONS: ToggleOpt<'1000' | '1500'>[] = [
  { id: '1000', label: '1000 V DC' },
  { id: '1500', label: '1500 V DC' },
]

const DC_SAFETY_OPTIONS: ToggleOpt<DcSafetyMode>[] = [
  { id: 'pv_156', label: '1.56× IEC 62548 PV' },
  { id: 'feeder_125', label: '1.25× DC Feeder' },
]

const CONDUCTOR_OPTIONS: ToggleOpt<ConductorType>[] = [
  { id: 'cu', label: 'Tembaga (Cu)' },
  { id: 'al', label: 'Aluminium (Al)' },
]

const INSTALL_OPTIONS: { id: InstallMethod; label: string }[] = [
  { id: 'air', label: 'Free Air / Ladder' },
  { id: 'tray', label: 'Cable Tray' },
  { id: 'conduit', label: 'In Conduit / Pipe' },
  { id: 'buried', label: 'Direct Buried' },
]

const AC_LV_3P_PRESETS = [
  { label: '380V', value: 380 },
  { label: '400V', value: 400 },
  { label: '415V', value: 415 },
  { label: '480V', value: 480 },
  { label: '690V', value: 690 },
  { label: '800V', value: 800 },
]

const AC_LV_1P_PRESETS = [
  { label: '220V', value: 220 },
  { label: '230V', value: 230 },
  { label: '240V', value: 240 },
]

const AC_MV_PRESETS = [
  { label: '6.6kV', value: 6600 },
  { label: '11kV', value: 11000 },
  { label: '20kV', value: 20000 },
  { label: '33kV', value: 33000 },
]

const DC_VOLTAGE_PRESETS = [
  { label: '400V', value: 400 },
  { label: '600V', value: 600 },
  { label: '800V', value: 800 },
  { label: '1000V', value: 1000 },
  { label: '1100V', value: 1100 },
  { label: '1500V', value: 1500 },
]

const VDROP_PRESETS = [1.5, 2.0, 3.0, 5.0]

/* ==================== Helpers ==================== */

const nf = (n: number, d = 1): string => n.toFixed(d)

function formatKv(voltageV: number): string {
  const kv = voltageV / 1000
  return Number.isInteger(kv) ? `${kv}` : kv.toFixed(1)
}

function formatPowerLoss(lossW: number): string {
  if (lossW >= 1000) return `${(lossW / 1000).toFixed(2)} kW`
  return `${lossW.toFixed(1)} W`
}

function stClass(s: string): string {
  if (s === 'overload') return 'st-overload'
  if (s === 'warning') return 'st-warning'
  return 'st-ok'
}

function mergePrefill(
  base: CompleteCableBreakerInput,
  prefill: CableBreakerPrefill,
): CompleteCableBreakerInput {
  const merged: CompleteCableBreakerInput = {
    ...base,
    ...prefill.patch,
  }
  if (prefill.patch.voltageOption === 'mv') {
    merged.phases = 3
    if (prefill.patch.acVoltageV === undefined) {
      merged.acVoltageV = 20000
    }
  } else if (prefill.patch.phases === 1 && prefill.patch.acVoltageV === undefined) {
    merged.acVoltageV = 230
  }
  if (prefill.patch.systemMode === 'dc' && prefill.patch.maxVdropTarget === undefined) {
    merged.maxVdropTarget = 2.0
  }
  return merged
}

function buildAcExample(): CompleteCableBreakerInput {
  return {
    ...createDefaultCableBreakerInput(),
    systemMode: 'ac',
    voltageOption: 'lv',
    acVoltageV: 400,
    powerKw: 100,
    cosPhi: 0.95,
    phases: 3,
    breakerLoadType: 'continuous_pv',
    cableBrand: 'supreme',
    conductor: 'cu',
    cableLength: 45,
    installMethod: 'tray',
    ambientTemp: 35,
    maxVdropTarget: 3.0,
    cableSizeOverride: 'auto',
  }
}

function buildDcExample(): CompleteCableBreakerInput {
  return {
    ...createDefaultCableBreakerInput(),
    systemMode: 'dc',
    dcInputMode: 'isc',
    dcVoltageV: 750,
    dcVocClass: 1500,
    stringIsc: 14,
    stringCount: 2,
    dcSafetyMode: 'pv_156',
    cableBrand: 'supreme',
    conductor: 'cu',
    cableLength: 65,
    installMethod: 'tray',
    ambientTemp: 40,
    maxVdropTarget: 2.0,
    cableSizeOverride: 'auto',
  }
}

/* ==================== Sub-components ==================== */

function InputRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="cb-input-row">
      <label className="cb-input-label">{label}</label>
      <div className="cb-input-control">{children}</div>
    </div>
  )
}

function ToggleGroup<T extends string>({
  options,
  value,
  onChange,
  disabledIds,
}: {
  options: ToggleOpt<T>[]
  value: T
  onChange: (v: T) => void
  disabledIds?: T[]
}) {
  return (
    <div className="cb-toggle-group">
      {options.map(o => {
        const isDisabled = disabledIds?.includes(o.id) ?? false
        return (
          <button
            key={o.id}
            type="button"
            disabled={isDisabled}
            className={`cb-toggle-btn ${value === o.id ? 'active' : ''}`}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ==================== Main Component ==================== */

export default function CableBreakerPage({ prefill }: { prefill?: CableBreakerPrefill }) {
  const [input, setInput] = useState<CompleteCableBreakerInput>(() => {
    const defaults = createDefaultCableBreakerInput()
    return prefill ? mergePrefill(defaults, prefill) : defaults
  })
  const [lastPrefillSeq, setLastPrefillSeq] = useState<number | null>(() => prefill?.seq ?? null)
  const [bannerLabel, setBannerLabel] = useState<string | null>(() => prefill?.sourceLabel ?? null)
  const [vdropCustomized, setVdropCustomized] = useState<boolean>(
    () => Boolean(prefill?.patch.maxVdropTarget !== undefined),
  )
  const [drafts, setDrafts] = useState<Partial<Record<DraftField, string>>>({})
  const [showDetails, setShowDetails] = useState(false)
  const [appliedStamp, setAppliedStamp] = useState<number>(0)
  const resultPanelRef = useRef<HTMLElement | null>(null)

  // Apply incoming prefill whenever its sequence increments (render-time prop sync)
  if (prefill && prefill.seq !== lastPrefillSeq) {
    setLastPrefillSeq(prefill.seq)
    setInput(mergePrefill(createDefaultCableBreakerInput(), prefill))
    setDrafts({})
    setBannerLabel(prefill.sourceLabel)
    setVdropCustomized(prefill.patch.maxVdropTarget !== undefined)
  }

  const result = useMemo(() => calculateCableBreaker(input), [input])

  const isDc = input.systemMode === 'dc'
  const isMv = !isDc && input.voltageOption === 'mv'

  const set = <K extends keyof CompleteCableBreakerInput>(
    key: K,
    value: CompleteCableBreakerInput[K],
  ) => {
    setInput(prev => ({ ...prev, [key]: value }))
  }

  const clearDraft = (field: DraftField) => {
    setDrafts(prev => {
      if (prev[field] === undefined) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const parseDraftNum = (raw: string): number | null => {
    const normalized = raw.trim().replace(',', '.')
    if (normalized === '') return 0
    const parsed = parseFloat(normalized)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }

  const handleNumericDraftChange = (
    field: DraftField,
    raw: string,
    onCommit: (num: number) => void,
    scale = 1,
  ) => {
    setDrafts(prev => ({ ...prev, [field]: raw }))
    const parsed = parseDraftNum(raw)
    if (parsed !== null) {
      onCommit(Math.round(parsed * scale * 1000) / 1000)
    }
  }

  const handleApplyOk = (e: React.FormEvent) => {
    e.preventDefault()
    setInput(prev => {
      const next = { ...prev }
      const currIsMv = next.systemMode !== 'dc' && next.voltageOption === 'mv'

      if (drafts.acVoltage !== undefined) {
        const p = parseDraftNum(drafts.acVoltage)
        if (p !== null && p > 0) {
          next.acVoltageV = Math.round(p * (currIsMv ? 1000 : 1) * 1000) / 1000
        }
      }
      if (next.systemMode !== 'dc') {
        const minV = currIsMv ? 1000 : 100
        const maxV = currIsMv ? 150000 : 1500
        if (next.acVoltageV > 0) {
          next.acVoltageV = Math.max(minV, Math.min(next.acVoltageV, maxV))
        }
      }

      if (drafts.dcVoltage !== undefined) {
        const p = parseDraftNum(drafts.dcVoltage)
        if (p !== null && p > 0) {
          next.dcVoltageV = Math.round(p * 1000) / 1000
        }
      }
      if (next.systemMode === 'dc' && next.dcVoltageV > 0) {
        next.dcVoltageV = Math.max(12, Math.min(next.dcVoltageV, 2000))
      }

      if (drafts.powerKw !== undefined) {
        const p = parseDraftNum(drafts.powerKw)
        if (p !== null) next.powerKw = p
      }
      if (drafts.stringIsc !== undefined) {
        const p = parseDraftNum(drafts.stringIsc)
        if (p !== null) next.stringIsc = p
      }
      if (drafts.stringCount !== undefined) {
        const p = parseDraftNum(drafts.stringCount)
        if (p !== null) next.stringCount = Math.max(1, Math.round(p))
      }
      if (drafts.cableLength !== undefined) {
        const p = parseDraftNum(drafts.cableLength)
        if (p !== null) next.cableLength = p
      }
      return next
    })
    setDrafts({})
    setAppliedStamp(s => s + 1)
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    if (typeof window !== 'undefined' && window.innerWidth < 960) {
      resultPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleSystemModeChange = (mode: SystemMode) => {
    clearDraft('acVoltage')
    clearDraft('dcVoltage')
    setInput(prev => ({
      ...prev,
      systemMode: mode,
      maxVdropTarget: vdropCustomized ? prev.maxVdropTarget : (mode === 'dc' ? 2.0 : 3.0),
      cableSizeOverride: 'auto',
    }))
  }

  const handleVoltageOptionChange = (opt: VoltageOption) => {
    clearDraft('acVoltage')
    setInput(prev => {
      const nextPhases: PhaseCount = opt === 'mv' ? 3 : prev.phases
      let nextV = prev.acVoltageV
      if (opt === 'mv' && nextV < 1500) {
        nextV = 20000
      } else if (opt === 'lv' && nextV > 1500) {
        nextV = nextPhases === 3 ? 400 : 230
      }
      return {
        ...prev,
        voltageOption: opt,
        phases: nextPhases,
        acVoltageV: nextV,
        cableSizeOverride: 'auto',
      }
    })
  }

  const handlePhaseChange = (phaseStr: '3' | '1') => {
    if (isMv) return
    const nextPhase: PhaseCount = phaseStr === '1' ? 1 : 3
    clearDraft('acVoltage')
    setInput(prev => {
      let nextV = prev.acVoltageV
      if (nextPhase === 1 && prev.acVoltageV >= 350) {
        nextV = 230
      } else if (nextPhase === 3 && prev.acVoltageV <= 260) {
        nextV = 400
      }
      return {
        ...prev,
        phases: nextPhase,
        acVoltageV: nextV,
      }
    })
  }

  const handleLoadExample = () => {
    setDrafts({})
    setVdropCustomized(false)
    setBannerLabel(null)
    setInput(isDc ? buildDcExample() : buildAcExample())
  }

  const handleReset = () => {
    setDrafts({})
    setVdropCustomized(false)
    setBannerLabel(null)
    setInput(createDefaultCableBreakerInput())
  }

  const currentBrand = cableBrands.find(b => b.id === input.cableBrand)

  const acDisplayVoltage = isMv
    ? (input.acVoltageV > 0 ? input.acVoltageV / 1000 : 0)
    : input.acVoltageV

  const acPresets = isMv
    ? AC_MV_PRESETS
    : input.phases === 3
      ? AC_LV_3P_PRESETS
      : AC_LV_1P_PRESETS

  const acUnitLabel = isMv ? 'kV L-L' : input.phases === 3 ? 'V L-L' : 'V L-N'

  const cableLabel = `${result.selectedCableSize} mm²`
  const cableRec = result.recommendedParallel > 1
    ? `${result.recommendedParallel}× ${cableLabel}${isDc ? '' : ' / phase'}`
    : `1× ${cableLabel}`

  const installLabel = INSTALL_OPTIONS.find(o => o.id === input.installMethod)?.label ?? input.installMethod
  const mvKvLabel = formatKv(result.voltage)
  const vdropTarget = input.maxVdropTarget

  const isManualOverrideUnknown =
    input.cableSizeOverride !== 'auto' &&
    !result.availableCableSizes.includes(input.cableSizeOverride)

  return (
    <div className="cb-page">
      <div className="grid-bg" />
      <div className="radial-glow" />

      {/* ============ Header ============ */}
      <header className="cb-header">
        <div className="cb-header-left">
          <div className="cb-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div>
            <h1 className="cb-title">Cable &amp; Breaker Sizing</h1>
            <p className="cb-subtitle">
              {isDc
                ? 'IEC 60364-7-712 · IEC 62548 · EN 50618 · IEC 60269-6 gPV'
                : 'PUIL 2011 · IEC 60364-5-52 · IEC 60947-2 · SPLN'}
            </p>
          </div>
        </div>

        <div className="cb-header-actions">
          <button
            type="button"
            className="cb-action-btn cb-action-example"
            onClick={handleLoadExample}
            title="Load calibrated engineering example"
          >
            {isDc ? '↻ Contoh DC (2×14A · 750V)' : '↻ Contoh AC (100kW · 400V)'}
          </button>
          <button
            type="button"
            className="cb-action-btn"
            onClick={handleReset}
            title="Reset all inputs"
          >
            ✕ Reset
          </button>
          <button
            type="button"
            className="cb-action-btn cb-action-export"
            disabled={!result.isReady}
            onClick={() => exportCableBreakerPDF(input, result)}
            title={result.isReady ? 'Export PDF Report' : 'Enter inputs first to export'}
          >
            📄 PDF
          </button>
          <button
            type="button"
            className="cb-action-btn cb-action-export"
            disabled={!result.isReady}
            onClick={() => exportCableBreakerXLSX(input, result)}
            title={result.isReady ? 'Export Excel Workbook' : 'Enter inputs first to export'}
          >
            📊 Excel
          </button>
          <div className="cb-header-badge">
            {currentBrand?.name ?? '—'}
          </div>
        </div>
      </header>

      {/* ============ Handoff Banner ============ */}
      {bannerLabel && (
        <div className="cb-prefill-banner" role="status">
          <span>
            ⚡ Imported from <strong>{bannerLabel}</strong> — semua nilai bebas Anda edit manual
          </span>
          <button
            type="button"
            className="cb-banner-close"
            onClick={() => setBannerLabel(null)}
            aria-label="Dismiss import notice"
          >
            ✕
          </button>
        </div>
      )}

      {/* ============ Main Layout ============ */}
      <div className="cb-main-layout">

        {/* -------- LEFT: Input Panel -------- */}
        <form className="cb-input-panel" onSubmit={handleApplyOk} noValidate>
          <h3 className="cb-panel-title">Input Parameters</h3>

          {/* System Mode Switch */}
          <div className="cb-mode-switch">
            {SYSTEM_MODE_OPTIONS.map(opt => (
              <button
                key={opt.id}
                type="button"
                className={`cb-mode-btn ${input.systemMode === opt.id ? 'active' : ''}`}
                onClick={() => handleSystemModeChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* -------- AC SYSTEM INPUTS -------- */}
          {!isDc ? (
            <>
              <InputRow label="Level &amp; Phases">
                <ToggleGroup<VoltageOption>
                  options={VOLTAGE_OPTIONS}
                  value={input.voltageOption}
                  onChange={handleVoltageOptionChange}
                />
                <ToggleGroup<'3' | '1'>
                  options={PHASE_OPTIONS}
                  value={String(input.phases) as '3' | '1'}
                  onChange={handlePhaseChange}
                  disabledIds={isMv ? ['1'] : undefined}
                />
              </InputRow>

              <InputRow label={isMv ? 'Medium Voltage (kV L-L)' : input.phases === 3 ? 'Line Voltage (V L-L)' : 'Phase Voltage (V L-N)'}>
                <div className="cb-inline-group">
                  <input
                    type="number"
                    min={0}
                    max={isMv ? 150 : 1500}
                    step={isMv ? 0.1 : 1}
                    value={
                      drafts.acVoltage !== undefined
                        ? drafts.acVoltage
                        : acDisplayVoltage > 0
                          ? acDisplayVoltage
                          : ''
                    }
                    placeholder={isMv ? '20' : input.phases === 3 ? '400' : '230'}
                    onChange={e =>
                      handleNumericDraftChange(
                        'acVoltage',
                        e.target.value,
                        val => set('acVoltageV', val),
                        isMv ? 1000 : 1,
                      )
                    }
                    onBlur={() => {
                      const rawDraft = drafts.acVoltage
                      if (rawDraft === undefined || rawDraft.trim() !== '') {
                        setInput(prev => {
                          const minV = prev.voltageOption === 'mv' ? 1000 : 100
                          const maxV = prev.voltageOption === 'mv' ? 150000 : 1500
                          const clamped = Math.max(minV, Math.min(prev.acVoltageV, maxV))
                          return clamped !== prev.acVoltageV ? { ...prev, acVoltageV: clamped } : prev
                        })
                      }
                      clearDraft('acVoltage')
                    }}
                    className="cb-input cb-input-md"
                  />
                  <span className="cb-unit-badge">{acUnitLabel}</span>
                </div>
                <div className="cb-chip-row">
                  {acPresets.map(p => (
                    <button
                      key={p.value}
                      type="button"
                      className={`cb-chip ${input.acVoltageV === p.value ? 'active' : ''}`}
                      onClick={() => {
                        clearDraft('acVoltage')
                        set('acVoltageV', p.value)
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </InputRow>

              <InputRow label="Load / Inverter Power">
                <div className="cb-inline-group">
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    step={0.1}
                    value={
                      drafts.powerKw !== undefined
                        ? drafts.powerKw
                        : input.powerKw > 0
                          ? input.powerKw
                          : ''
                    }
                    placeholder="0"
                    onChange={e =>
                      handleNumericDraftChange('powerKw', e.target.value, val => set('powerKw', val))
                    }
                    onBlur={() => clearDraft('powerKw')}
                    className="cb-input cb-input-md"
                  />
                  <span className="cb-unit">kW</span>
                </div>
              </InputRow>

              <InputRow label="Power Factor (cos φ)">
                <div className="cb-slider-inline">
                  <input
                    type="range"
                    min={0.6}
                    max={1.0}
                    step={0.01}
                    value={input.cosPhi}
                    onChange={e => set('cosPhi', parseFloat(e.target.value))}
                    className="cb-range"
                  />
                  <span className="cb-range-value">{input.cosPhi.toFixed(2)}</span>
                </div>
              </InputRow>

              <InputRow label="Breaker Mode">
                {isMv ? (
                  <div className="cb-static-note">1.25× MV HRC Fuse / VCB (Fixed)</div>
                ) : (
                  <ToggleGroup<BreakerLoadType>
                    options={BREAKER_LOAD_OPTIONS}
                    value={input.breakerLoadType}
                    onChange={v => set('breakerLoadType', v)}
                  />
                )}
              </InputRow>

              {!isMv && (
                <InputRow label="Isolasi Kabel LV">
                  <ToggleGroup<LvInsulationType>
                    options={LV_INSULATION_OPTIONS}
                    value={input.lvInsulation}
                    onChange={v => set('lvInsulation', v)}
                  />
                </InputRow>
              )}
            </>
          ) : (
            /* -------- DC PV SYSTEM INPUTS -------- */
            <>
              <InputRow label="Input Method">
                <ToggleGroup<DcInputMode>
                  options={DC_INPUT_OPTIONS}
                  value={input.dcInputMode}
                  onChange={v => set('dcInputMode', v)}
                />
              </InputRow>

              <InputRow label="Operating Voltage Vmp">
                <div className="cb-inline-group">
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    step={1}
                    value={
                      drafts.dcVoltage !== undefined
                        ? drafts.dcVoltage
                        : input.dcVoltageV > 0
                          ? input.dcVoltageV
                          : ''
                    }
                    placeholder="700"
                    onChange={e =>
                      handleNumericDraftChange('dcVoltage', e.target.value, val =>
                        set('dcVoltageV', val),
                      )
                    }
                    onBlur={() => {
                      const rawDraft = drafts.dcVoltage
                      if (rawDraft === undefined || rawDraft.trim() !== '') {
                        setInput(prev => {
                          const clamped = Math.max(12, Math.min(prev.dcVoltageV, 2000))
                          return clamped !== prev.dcVoltageV ? { ...prev, dcVoltageV: clamped } : prev
                        })
                      }
                      clearDraft('dcVoltage')
                    }}
                    className="cb-input cb-input-md"
                  />
                  <span className="cb-unit-badge">V DC (Vmp)</span>
                </div>
                <div className="cb-chip-row">
                  {DC_VOLTAGE_PRESETS.map(p => (
                    <button
                      key={p.value}
                      type="button"
                      className={`cb-chip ${input.dcVoltageV === p.value ? 'active' : ''}`}
                      onClick={() => {
                        clearDraft('dcVoltage')
                        set('dcVoltageV', p.value)
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </InputRow>

              <InputRow label="Protection Voltage Class">
                <ToggleGroup<'1000' | '1500'>
                  options={DC_VOC_OPTIONS}
                  value={String(input.dcVocClass) as '1000' | '1500'}
                  onChange={v => set('dcVocClass', v === '1000' ? 1000 : 1500)}
                />
              </InputRow>

              {input.dcInputMode === 'isc' ? (
                <>
                  <div className="cb-two-col">
                    <InputRow label="String Isc (A)">
                      <div className="cb-inline-group">
                        <input
                          type="number"
                          min={0}
                          max={200}
                          step={0.1}
                          value={
                            drafts.stringIsc !== undefined
                              ? drafts.stringIsc
                              : input.stringIsc > 0
                                ? input.stringIsc
                                : ''
                          }
                          placeholder="0"
                          onChange={e =>
                            handleNumericDraftChange('stringIsc', e.target.value, val =>
                              set('stringIsc', val),
                            )
                          }
                          onBlur={() => clearDraft('stringIsc')}
                          className="cb-input cb-input-full"
                        />
                        <span className="cb-unit">A</span>
                      </div>
                    </InputRow>

                    <InputRow label="Parallel Strings (Np)">
                      <div className="cb-inline-group">
                        <input
                          type="number"
                          min={1}
                          max={200}
                          step={1}
                          value={
                            drafts.stringCount !== undefined
                              ? drafts.stringCount
                              : input.stringCount > 0
                                ? input.stringCount
                                : ''
                          }
                          placeholder="1"
                          onChange={e =>
                            handleNumericDraftChange('stringCount', e.target.value, val =>
                              set('stringCount', Math.round(val)),
                            )
                          }
                          onBlur={() => clearDraft('stringCount')}
                          className="cb-input cb-input-full"
                        />
                        <span className="cb-unit">str</span>
                      </div>
                    </InputRow>
                  </div>

                  <InputRow label="Safety Factor">
                    <ToggleGroup<DcSafetyMode>
                      options={DC_SAFETY_OPTIONS}
                      value={input.dcSafetyMode}
                      onChange={v => set('dcSafetyMode', v)}
                    />
                  </InputRow>
                </>
              ) : (
                <>
                  <InputRow label="DC Power">
                    <div className="cb-inline-group">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step={0.1}
                        value={
                          drafts.powerKw !== undefined
                            ? drafts.powerKw
                            : input.powerKw > 0
                              ? input.powerKw
                              : ''
                        }
                        placeholder="0"
                        onChange={e =>
                          handleNumericDraftChange('powerKw', e.target.value, val =>
                            set('powerKw', val),
                          )
                        }
                        onBlur={() => clearDraft('powerKw')}
                        className="cb-input cb-input-md"
                      />
                      <span className="cb-unit">kW</span>
                    </div>
                  </InputRow>
                  <InputRow label="Safety Factor">
                    <div className="cb-static-note">1.25× DC Feeder (IEC 60364 / Continuous)</div>
                  </InputRow>
                </>
              )}
            </>
          )}

          <InputRow label="Length (one-way)">
            <div className="cb-inline-group">
              <input
                type="number"
                min={0}
                max={5000}
                step={1}
                value={
                  drafts.cableLength !== undefined
                    ? drafts.cableLength
                    : input.cableLength > 0
                      ? input.cableLength
                      : ''
                }
                placeholder="Opsional (m) untuk V-drop"
                onChange={e =>
                  handleNumericDraftChange('cableLength', e.target.value, val =>
                    set('cableLength', val),
                  )
                }
                onBlur={() => clearDraft('cableLength')}
                className="cb-input cb-input-md"
              />
              <span className="cb-unit">m</span>
            </div>
          </InputRow>

          {/* Explicit OK / Apply Button */}
          <div className="cb-apply-row">
            <button type="submit" className="cb-apply-btn">
              ✓ OK — Hitung Kabel &amp; Breaker
            </button>
            {appliedStamp > 0 && result.isReady && (
              <span key={appliedStamp} className="cb-apply-feedback">
                ✓ Nilai diterapkan
              </span>
            )}
          </div>

          <hr className="cb-divider" />

          {/* -------- COMMON CABLE & ENVIRONMENT -------- */}
          <InputRow label="Basis Rekomendasi Kabel">
            <ToggleGroup<'kha' | 'vdrop'>
              options={SIZING_BASIS_OPTIONS}
              value={input.autoUpsizeVdrop ? 'vdrop' : 'kha'}
              onChange={v => set('autoUpsizeVdrop', v === 'vdrop')}
            />
          </InputRow>

          <InputRow label="Cable Size">
            <select
              value={String(input.cableSizeOverride)}
              onChange={e => {
                const v = e.target.value
                set('cableSizeOverride', v === 'auto' ? 'auto' : parseFloat(v))
              }}
              className="cb-select"
            >
              <option value="auto">
                {input.autoUpsizeVdrop
                  ? 'Auto (KHA + Batas V-Drop)'
                  : 'Auto (Murni KHA Arus — PUIL)'}
              </option>
              {isManualOverrideUnknown && (
                <option value={String(input.cableSizeOverride)}>
                  {input.cableSizeOverride} mm² (Unavailable for {input.conductor.toUpperCase()})
                </option>
              )}
              {result.availableCableSizes.map(sz => (
                <option key={sz} value={String(sz)}>
                  {sz} mm²
                </option>
              ))}
            </select>
          </InputRow>

          <InputRow label="Max V-Drop Target">
            <div className="cb-chip-row">
              {VDROP_PRESETS.map(pct => (
                <button
                  key={pct}
                  type="button"
                  className={`cb-chip ${Math.abs(vdropTarget - pct) < 0.01 ? 'active' : ''}`}
                  onClick={() => {
                    setVdropCustomized(true)
                    set('maxVdropTarget', pct)
                  }}
                >
                  {pct.toFixed(1)}%
                </button>
              ))}
            </div>
          </InputRow>

          <InputRow label="Cable Brand">
            <div className="cb-brand-selector">
              {cableBrands.map(b => (
                <button
                  key={b.id}
                  type="button"
                  className={`cb-brand-btn ${input.cableBrand === b.id ? 'active' : ''}`}
                  onClick={() => set('cableBrand', b.id)}
                  title={b.desc}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </InputRow>

          <InputRow label="Conductor">
            <ToggleGroup<ConductorType>
              options={CONDUCTOR_OPTIONS}
              value={input.conductor}
              onChange={v => set('conductor', v)}
            />
          </InputRow>

          <InputRow label="Instalasi">
            <select
              value={input.installMethod}
              onChange={e => set('installMethod', e.target.value as InstallMethod)}
              className="cb-select"
            >
              {INSTALL_OPTIONS.map(o => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </InputRow>

          <InputRow label="Ambient Temp">
            <div className="cb-slider-inline">
              <input
                type="range"
                min={20}
                max={55}
                step={1}
                value={input.ambientTemp}
                onChange={e => set('ambientTemp', parseInt(e.target.value, 10))}
                className="cb-range"
              />
              <span className="cb-range-value">{input.ambientTemp}°C</span>
            </div>
          </InputRow>
        </form>

        {/* -------- RIGHT: Results Panel -------- */}
        <main className="cb-result-panel" ref={resultPanelRef}>
          {!result.isReady ? (
            <>
              <div className="cb-summary-grid">
                <div className="cb-summary-card cb-card-idle">
                  <div className="cb-card-label">Design Current (I<sub>n</sub>)</div>
                  <div className="cb-card-value">—</div>
                  <div className="cb-card-sub">Formula: {result.currentFormulaText}</div>
                </div>
                <div className="cb-summary-card cb-card-idle">
                  <div className="cb-card-label">Recommended Cable</div>
                  <div className="cb-card-value">—</div>
                  <div className="cb-card-sub">{result.cableType}</div>
                </div>
                <div className="cb-summary-card cb-card-idle">
                  <div className="cb-card-label">Voltage Drop &amp; Loss</div>
                  <div className="cb-card-value">—</div>
                  <div className="cb-card-sub">Target ≤ {vdropTarget.toFixed(1)}%</div>
                </div>
                <div className="cb-summary-card cb-card-idle">
                  <div className="cb-card-label">Recommended Protection</div>
                  <div className="cb-card-value">—</div>
                  <div className="cb-card-sub">{result.protectionDeviceLabel}</div>
                </div>
              </div>

              <div className="cb-empty-prompt">
                <div className="cb-empty-icon">{isDc ? '☀️' : '⚡'}</div>
                <div>
                  <h4 className="cb-empty-title">Siap Menghitung Ukuran Kabel &amp; Proteksi</h4>
                  <p className="cb-empty-desc">
                    Masukkan daya/arus &amp; panjang kabel, atau klik{' '}
                    <strong>{isDc ? '↻ Contoh DC (2×14A · 750V)' : '↻ Contoh AC (100kW · 400V)'}</strong>{' '}
                    di kanan atas.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Summary Cards */}
              <div
                key={`summary-${appliedStamp}`}
                className={`cb-summary-grid ${appliedStamp > 0 ? 'cb-summary-applied' : ''}`}
              >
                <div className={`cb-summary-card cb-card-${stClass(result.overallStatus)}`}>
                  <div className="cb-card-label">Design Current (I<sub>n</sub>)</div>
                  <div className="cb-card-value">
                    {nf(result.designCurrent, 1)} <span className="cb-card-unit">A</span>
                  </div>
                  <div className="cb-card-sub">
                    w/ SF {result.safetyFactorUsed}× → {nf(result.designCurrentSF, 1)} A
                  </div>
                </div>

                <div className={`cb-summary-card cb-card-${stClass(result.overallStatus)}`}>
                  <div className="cb-card-label">Recommended Cable</div>
                  <div className="cb-card-value">{cableRec}</div>
                  <div className="cb-card-sub">
                    KHA {nf(result.cableTotalAmpacity, 1)} A · {result.cableBrandLabel} ·{' '}
                    {result.conductorLabel}
                  </div>
                  {result.upsizedReason && (
                    <div className={`cb-reason-badge cb-reason-${result.upsizedReason}`}>
                      {result.upsizedReason === 'vdrop'
                        ? `↑ V-Drop ≤ ${vdropTarget.toFixed(1)}%`
                        : result.upsizedReason === 'breaker_coord'
                          ? '↑ Breaker Coord (Iz ≥ In)'
                          : result.upsizedReason === 'manual'
                            ? '✎ Manual Override'
                            : '✓ Sesuai KHA Arus'}
                    </div>
                  )}
                </div>

                <div
                  className={`cb-summary-card cb-card-${
                    result.voltageDropPercent <= vdropTarget ? 'ok' : 'warning'
                  }`}
                >
                  <div className="cb-card-label">Voltage Drop &amp; Loss</div>
                  <div className="cb-card-value">
                    {input.cableLength > 0 ? (
                      <>
                        {nf(result.voltageDropPercent, 2)} <span className="cb-card-unit">%</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="cb-card-sub">
                    {input.cableLength > 0
                      ? `${nf(result.voltageDrop, 2)} V · Loss ${formatPowerLoss(result.powerLossW)} (${nf(result.powerLossPct, 2)}%)`
                      : 'Isi panjang kabel (m) untuk ΔV'}
                  </div>
                </div>

                <div
                  className={`cb-summary-card cb-card-${
                    !isMv &&
                    result.recommendedBreaker > result.cableTotalAmpacity &&
                    result.recommendedBreaker < 100
                      ? 'warning'
                      : 'ok'
                  }`}
                >
                  <div className="cb-card-label">Recommended Protection</div>
                  <div className="cb-card-value">
                    {result.recommendedBreaker} <span className="cb-card-unit">A</span>
                  </div>
                  <div className="cb-card-sub">
                    {result.protectionDeviceLabel} · {nf(result.breakerMargin, 0)}% margin
                  </div>
                </div>
              </div>

              {/* Transformer Card (MV AC only) */}
              {isMv && (
                <div className="cb-summary-card cb-card-ok cb-trafo-card">
                  <div className="cb-card-label">Recommended Transformer (Trafo)</div>
                  <div className="cb-card-value" style={{ marginBottom: 4 }}>
                    {result.recommendedTransformerKVA} <span className="cb-card-unit">kVA</span>
                  </div>
                  <div className="cb-card-sub" style={{ fontSize: 12, marginBottom: 2 }}>
                    Load {nf(result.apparentPowerKVA, 1)} kVA ÷ 80% loading ={' '}
                    {nf(result.transformerRequiredKVA, 1)} kVA
                  </div>
                  <div className="cb-card-sub">
                    {mvKvLabel} kV · 3-phase · Distribusi PLN · SPLN No.50/1997
                  </div>
                </div>
              )}

              {/* System Info */}
              <div className="cb-sysinfo">
                <span>{result.voltageLabel}</span>
                <span className="cb-sysinfo-dot">·</span>
                <span>{isDc ? 'DC Two-Wire' : `${result.phases}-phase`}</span>
                <span className="cb-sysinfo-dot">·</span>
                <span>{result.cableType}</span>
                <span className="cb-sysinfo-dot">·</span>
                <span>{installLabel}</span>
                <span className="cb-sysinfo-dot">·</span>
                <span>Target ΔV ≤ {vdropTarget.toFixed(1)}%</span>
                {isMv && (
                  <>
                    <span className="cb-sysinfo-dot">·</span>
                    <span>Trafo {result.recommendedTransformerKVA} kVA</span>
                  </>
                )}
              </div>

              {/* Detail Table */}
              <div className="cb-detail-section">
                <button
                  type="button"
                  className="cb-detail-toggle"
                  onClick={() => setShowDetails(!showDetails)}
                >
                  {showDetails ? '▼' : '▶'} Detail Perhitungan
                </button>

                {showDetails && (
                  <table className="cb-detail-table">
                    <tbody>
                      <tr>
                        <td>System Voltage</td>
                        <td>{result.voltageLabel}</td>
                        <td className="st-ok">{isDc ? 'DC PV' : `${result.phases}-phase AC`}</td>
                      </tr>
                      <tr>
                        <td>{isDc ? 'Equivalent / DC Power' : 'Load Power'}</td>
                        <td>
                          {nf(result.powerKw, 2)} kW
                          {isDc && input.dcInputMode === 'isc'
                            ? ` (${nf(input.stringIsc, 1)} A × ${input.stringCount} str)`
                            : ''}
                        </td>
                        <td className="st-ok">—</td>
                      </tr>
                      {!isDc && (
                        <tr>
                          <td>Power Factor (cos φ)</td>
                          <td>{result.cosPhi.toFixed(2)}</td>
                          <td className="st-ok">—</td>
                        </tr>
                      )}
                      <tr>
                        <td>Design Current (I<sub>n</sub>)</td>
                        <td>{nf(result.designCurrent, 2)} A</td>
                        <td className="st-ok">{result.currentFormulaText}</td>
                      </tr>
                      <tr>
                        <td>Safety Factor (×{result.safetyFactorUsed})</td>
                        <td>{nf(result.designCurrentSF, 2)} A</td>
                        <td className="st-ok">
                          {isDc
                            ? input.dcSafetyMode === 'pv_156' && input.dcInputMode === 'isc'
                              ? 'IEC 62548 PV (1.56×)'
                              : 'IEC 60364 DC Feeder (1.25×)'
                            : 'PUIL 2011 §5.5 / IEC 60364'}
                        </td>
                      </tr>
                      <tr>
                        <td>Recommended Cable</td>
                        <td>
                          {cableRec} · {result.cableBrandLabel}
                        </td>
                        <td className={stClass(result.overallStatus)}>
                          {result.cableCurrentRatingPerCore > 0
                            ? `KHA ${result.cableCurrentRatingPerCore} A/core → ${nf(result.cableDeratedAmpacity, 1)} A × ${result.recommendedParallel} = ${nf(result.cableTotalAmpacity, 1)} A`
                            : 'Cable size unavailable'}
                        </td>
                      </tr>
                      <tr>
                        <td>Derating Factors</td>
                        <td>
                          Temp: {input.ambientTemp}°C · Install: {installLabel}
                        </td>
                        <td className="st-ok">IEC 60364-5-52</td>
                      </tr>
                      <tr>
                        <td>Ampacity Utilization</td>
                        <td>{nf(result.ampacityUtilization, 1)}%</td>
                        <td
                          className={
                            result.ampacityUtilization > 100
                              ? 'st-overload'
                              : result.ampacityUtilization > 85
                                ? 'st-warning'
                                : 'st-ok'
                          }
                        >
                          {result.ampacityUtilization > 100
                            ? 'OVERLOAD'
                            : result.ampacityUtilization > 85
                              ? 'Marginal'
                              : 'OK'}
                        </td>
                      </tr>
                      <tr>
                        <td>Voltage Drop &amp; Power Loss</td>
                        <td>
                          {nf(result.voltageDrop, 2)} V ({nf(result.voltageDropPercent, 2)}%) ·{' '}
                          {formatPowerLoss(result.powerLossW)} ({nf(result.powerLossPct, 2)}%)
                        </td>
                        <td
                          className={
                            result.voltageDropPercent > vdropTarget ? 'st-warning' : 'st-ok'
                          }
                        >
                          {result.voltageDropPercent > vdropTarget
                            ? `EXCEEDS ${vdropTarget.toFixed(1)}%`
                            : `≤ ${vdropTarget.toFixed(1)}%`}
                        </td>
                      </tr>
                      <tr>
                        <td>Recommended Protection</td>
                        <td>
                          {result.recommendedBreaker} A · {result.protectionDeviceLabel}
                        </td>
                        <td className={!isMv && result.recommendedBreaker > result.cableTotalAmpacity ? 'st-warning' : 'st-ok'}>
                          {!isMv && result.recommendedBreaker > result.cableTotalAmpacity
                            ? '⚠ Exceeds cable capacity!'
                            : `Margin: ${nf(result.breakerMargin, 0)}%`}
                        </td>
                      </tr>
                      {isMv && (
                        <>
                          <tr>
                            <td>Apparent Power</td>
                            <td>{nf(result.apparentPowerKVA, 1)} kVA</td>
                            <td className="st-ok">S = P / cosφ</td>
                          </tr>
                          <tr>
                            <td>Transformer Required</td>
                            <td>{nf(result.transformerRequiredKVA, 1)} kVA (load ÷ 80%)</td>
                            <td className="st-ok">SPLN No.50/1997</td>
                          </tr>
                          <tr>
                            <td>Recommended Trafo</td>
                            <td>
                              <strong>{result.recommendedTransformerKVA} kVA</strong> · {mvKvLabel} kV
                              · 3-phase
                            </td>
                            <td className="st-ok">IEC 60076 / SPLN</td>
                          </tr>
                        </>
                      )}
                      <tr>
                        <td>Cable Thermal (I²t)</td>
                        <td>{result.cableThermalCapacity.toExponential(2)} A²s</td>
                        <td className="st-ok">Adiabatic (IEC 60949)</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>

              {/* Messages */}
              <div className="cb-messages">
                <h4 className="cb-msg-heading">System Notes</h4>
                {result.messages.length === 0 ? (
                  <p className="cb-msg-empty">✓ Semua parameter dalam batas aman.</p>
                ) : (
                  <ul className="cb-msg-list">
                    {result.messages.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {/* Quick Reference */}
          <div className="cb-ref">
            <div className="cb-ref-item">
              <strong>Cable Standard Sizes (mm²):</strong>
              <span>
                {isDc
                  ? '2.5 · 4 · 6 · 10 · 16 · 25 · 35 · 50 · 70 · 95 · 120 · 150 · 185 · 240 · 300'
                  : '1.5 · 2.5 · 4 · 6 · 10 · 16 · 25 · 35 · 50 · 70 · 95 · 120 · 150 · 185 · 240 · 300 · 400'}
              </span>
            </div>
            <div className="cb-ref-item">
              <strong>References:</strong>
              <span>
                PUIL 2011 §5.5, IEC 60364-5-52, IEC 60364-7-712, IEC 60502, SPLN 42-10, IEC 60947-2,
                EN 50618
              </span>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
