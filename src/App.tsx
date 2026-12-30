import { useState, useEffect, useRef } from 'react'
import './styles/theme.css'
import { useApp, AppProvider } from './hooks/useCalculator'
import SiteConditionsPanel from './components/inputs/SiteConditionsPanel'
import ModuleSelector from './components/inputs/ModuleSelector'
import InverterSelector from './components/inputs/InverterSelector'
import CableAndLayoutPanel from './components/inputs/CableAndLayoutPanel'
import WeatherPanel from './components/inputs/WeatherPanel'
import ProjectManager from './components/inputs/ProjectManager'
import StatusBar from './components/common/StatusBar'
import KPIGrid from './components/kpi/KPIGrid'
import IVCurveCanvas from './components/viz/IVCurveCanvas'
import SafetyChecklist from './components/viz/SafetyChecklist'
import ElectricalProperties from './components/viz/ElectricalProperties'
import PhysicalSpecs from './components/viz/PhysicalSpecs'
import WiringSchematic from './components/viz/WiringSchematic'
import DimensionView from './components/viz/DimensionView'
import MPPTMap from './components/viz/MPPTMap'
import { generatePDF } from './services/pdfExport'
import type { AppConfig, CalculationResult } from './engine/types'
import type { CableBreakerPrefill } from './engine/cableBreakerCalc'
import {
  type CableTrayPrefill,
  buildAcCablePrefill,
  buildDcCablePrefill,
  buildDcTrayPrefill,
} from './engine/handoff'
import CableBreakerPage from './components/cable-breaker/CableBreakerPage'
import PFCPage from './components/pfc/PFCPage'
import LandingPage from './components/landing/LandingPage'
import StringSizingPage from './components/string-sizing/StringSizingPage'
import DedReviewPage from './components/ded-review/DedReviewPage'
import PdcVerifyPage from './components/pdc-verify/PdcVerifyPage'
import CableTrayPage from './components/cable-tray/CableTrayPage'
import AnnualYieldPage from './components/annual-yield/AnnualYieldPage'

type VizTab = 'iv-curve' | 'schematic' | 'dimension' | 'safety'
const TABS: { id: VizTab; label: string; icon: string }[] = [
  { id: 'iv-curve', label: 'I-V Curve — MPP Tracking', icon: '📈' },
  { id: 'schematic', label: 'Wiring & MPPT Map', icon: '🔌' },
  { id: 'dimension', label: 'Physical Layout', icon: '📐' },
  { id: 'safety', label: 'Safety Checklist', icon: '🛡️' },
]

interface AppContentProps {
  onSizeAcCable: (config: AppConfig, result: CalculationResult) => void
  onSizeDcCable: (config: AppConfig, result: CalculationResult) => void
  onSizeDcTray: (config: AppConfig, result: CalculationResult) => void
}

function AppContent({ onSizeAcCable, onSizeDcCable, onSizeDcTray }: AppContentProps) {
  const {
    config, result, checks, ivCurve, recalculate,
    updateString, loadDemo
  } = useApp()
  const [activeTab, setActiveTab] = useState<VizTab>('iv-curve')
  const [draftNs, setDraftNs] = useState<Record<number, string>>({})
  const [draftStr, setDraftStr] = useState<Record<number, string>>({})
  const initialized = useRef(false)

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true
      recalculate()
    }
  }, [recalculate])

  useEffect(() => {
    if (initialized.current) {
      recalculate()
    }
  }, [config.site, config.module, config.inverter, config.cable, config.layout, config.string, recalculate])

  const handleExportPDF = () => {
    if (!result || !checks) return
    try {
      const doc = generatePDF({
        result, checks,
        module: config.module,
        inverter: config.inverter,
        site: config.site,
        cable: config.cable,
        layout: config.layout,
        str: config.string,
        ivCurve,
      })
      doc.save(`helio-string-report-${Date.now()}.pdf`)
    } catch (e) {
      console.error('PDF export failed:', e)
    }
  }

  return (
    <div className="app-container">
      <div className="grid-bg" />
      <div className="radial-glow" />

      <header className="app-header">
        <div className="logo-area">
          <div className="logo-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="26" height="26">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          </div>
          <div className="logo-text">
            <h1>HelioString</h1>
            <span className="tagline">PV String Configurator — React + TypeScript</span>
          </div>
        </div>
        <div className="header-actions">
          <div className="preset-loader">
            <label>Demo: </label>
            <select onChange={e => e.target.value && loadDemo(e.target.value)}>
              <option value="">— Load Example —</option>
              <option value="small-roof">🏠 Small Roof (3.5kW)</option>
              <option value="commercial">🏢 Commercial (50kW)</option>
              <option value="utility">🏭 Utility (250kW)</option>
            </select>
          </div>
          <button className="btn btn-secondary" onClick={handleExportPDF} title="Export as PDF">
            📄 Export PDF
          </button>
        </div>
      </header>

      <div className="main-layout">
        <aside className="sidebar-panel">
          <SiteConditionsPanel />
          <ModuleSelector />
          <InverterSelector />
          <CableAndLayoutPanel />
          <WeatherPanel />
          <ProjectManager />
        </aside>

        <main className="dashboard-area">
          {result && checks && <StatusBar />}

          {result && (
            <section className="interactive-controls">
              <div className="mppt-assignment-section">
                <div className="mppt-assignment-header">
                  <h3>MPPT String Assignment</h3>
                  <span className="mppt-capacity">
                    {config.inverter.manufacturer} {config.inverter.name} — {config.inverter.mppts} MPPT · {config.inverter.inputsPerMppt} inputs/MPPT
                    <span className="mppt-limits-info">
                      Vmppt {config.inverter.minVmppt}–{config.inverter.maxVmppt}V · {config.inverter.maxI}A/MPPT · {config.inverter.maxInputA}A/input
                    </span>
                    <span style={{ marginLeft: 12, fontSize: 11, opacity: 0.7 }}>Ns per MPPT — ⚠ warning if diff {'>'} 2</span>
                  </span>
                </div>

                <div className="mppt-assignment-grid">
                  {config.string.mpptNs.map((ns, idx) => {
                    const strCount = config.string.mpptStrings[idx]
                    const mr = result.mpptResults[idx]
                    const isOver = mr?.status === 'overcurrent' || mr?.status === 'overvoltage'
                    // Per-input current check: each string feeds one input terminal
                    const impPerString = mr ? mr.imp / Math.max(strCount, 1) : 0
                    const inputOver = strCount > 1 && impPerString > config.inverter.maxInputA
                    return (
                      <div key={idx} className={`mppt-assignment-card ${isOver ? 'overcurrent' : ''} ${inputOver ? 'input-overcurrent' : ''}`}>
                        <div className="mppt-card-header">
                          <span className="mppt-label">MPPT #{idx + 1}</span>
                          {config.string.mpptNs.length > 1 && (
                            <button
                              className="mppt-remove-btn"
                              title="Remove this MPPT"
                              onClick={() => {
                                const newNs = config.string.mpptNs.filter((_, i) => i !== idx)
                                const newStr = config.string.mpptStrings.filter((_, i) => i !== idx)
                                if (newNs.length === 0) {
                                  updateString({ mpptNs: [18], mpptStrings: [1] })
                                } else {
                                  updateString({ mpptNs: newNs, mpptStrings: newStr })
                                }
                              }}
                            >✕</button>
                          )}
                        </div>
                        <div className="mppt-card-inputs">
                          <div className="mppt-input-group">
                            <span className="mppt-input-label">Ns</span>
                            <input
                              type="number"
                              className="mppt-strings-input"
                              value={draftNs[idx] !== undefined ? draftNs[idx] : ns}
                              min={result?.minNs ?? 1}
                              max={result?.maxNs ?? 100}
                              onChange={e => {
                                const raw = e.target.value
                                setDraftNs(prev => ({ ...prev, [idx]: raw }))
                                const num = parseInt(raw)
                                if (raw !== '' && !isNaN(num)) {
                                  const newNsArr = [...config.string.mpptNs]
                                  newNsArr[idx] = num
                                  updateString({ mpptNs: newNsArr })
                                }
                              }}
                              onBlur={() => {
                                setDraftNs(prev => {
                                  const next = { ...prev }
                                  delete next[idx]
                                  return next
                                })
                                // Clamp Ns to safety bounds on blur
                                if (result) {
                                  const currentNs = config.string.mpptNs[idx]
                                  const clampedNs = Math.max(result.minNs, Math.min(currentNs, result.maxNs))
                                  if (clampedNs !== currentNs) {
                                    const newNsArr = [...config.string.mpptNs]
                                    newNsArr[idx] = clampedNs
                                    updateString({ mpptNs: newNsArr })
                                  }
                                }
                              }}
                            />
                            <span className="mppt-input-label-sub">mod</span>
                          </div>
                          <div className="mppt-input-group">
                            <span className="mppt-input-label">Str</span>
                            <input
                              type="number"
                              className="mppt-strings-input"
                              value={draftStr[idx] !== undefined ? draftStr[idx] : strCount}
                              min={1}
                              max={config.inverter.inputsPerMppt}
                              onChange={e => {
                                const raw = e.target.value
                                setDraftStr(prev => ({ ...prev, [idx]: raw }))
                                const num = parseInt(raw)
                                if (raw !== '' && !isNaN(num)) {
                                  const clamped = Math.max(1, Math.min(num, config.inverter.inputsPerMppt))
                                  const newArr = [...config.string.mpptStrings]
                                  newArr[idx] = clamped
                                  updateString({ mpptStrings: newArr })
                                }
                              }}
                              onBlur={() => {
                                setDraftStr(prev => {
                                  const next = { ...prev }
                                  delete next[idx]
                                  return next
                                })
                              }}
                            />
                            <span className="mppt-input-label-sub">str</span>
                          </div>
                        </div>
                        {mr && (
                          <div className="mppt-card-details">
                            <span className={isOver ? 'text-danger' : ''}>
                              {mr.vocString.toFixed(0)}V · {mr.imp.toFixed(1)}A · {mr.powerKw.toFixed(2)}kW
                            </span>
                            <span style={{ marginLeft: 10, fontSize: 10, opacity: 0.6 }}>
                              max {result.maxNp} str/MPPT
                            </span>
                            {strCount > 1 && (
                              <span className="mppt-per-input" style={{ fontSize: 10, opacity: 0.7, display: 'block', marginTop: 2 }}>
                                {impPerString.toFixed(1)}A/input (limit: {config.inverter.maxInputA}A)
                                {inputOver && <span className="mppt-over-tag" title="Per-input current exceeds limit">⚠input</span>}
                              </span>
                            )}
                            {isOver && <span className="mppt-over-tag">⚠</span>}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="mppt-assignment-actions">
                  {config.string.mpptNs.length < config.inverter.mppts && (
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => {
                        const lastNs = config.string.mpptNs[config.string.mpptNs.length - 1] || 18
                        updateString({
                          mpptNs: [...config.string.mpptNs, lastNs],
                          mpptStrings: [...config.string.mpptStrings, 1]
                        })
                      }}
                    >
                      + Add MPPT
                    </button>
                  )}
                  <span className="mppt-summary">
                    {result.activeMppts} MPPT · {result.totalStrings} strings · {result.totalModules} modules · {result.systemOperatingPower.toFixed(2)} kW operating
                    <span style={{ marginLeft: 10, fontSize: 10 }}>Ns: {Math.min(...config.string.mpptNs)}–{Math.max(...config.string.mpptNs)}</span>
                    {Math.max(...config.string.mpptNs) - Math.min(...config.string.mpptNs) > 2 && (
                      <span className="mppt-warning-badge" style={{
                        marginLeft: 10, padding: '2px 8px', borderRadius: 4,
                        background: 'rgba(255,185,0,0.15)', color: 'var(--accent-solar)',
                        fontSize: 11, border: '1px solid rgba(255,185,0,0.3)',
                      }}>
                        ⚠ Ns diff {Math.max(...config.string.mpptNs) - Math.min(...config.string.mpptNs)} {'>'} 2
                      </span>
                    )}
                  </span>
                  <div className="mppt-handoff-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      style={{ position: 'relative', zIndex: 2 }}
                      onClick={() => onSizeAcCable(config, result)}
                      title="Open Cable & Breaker Sizing pre-filled with this inverter's AC output"
                    >
                      ⚡ Size AC Cable
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      style={{ position: 'relative', zIndex: 2 }}
                      onClick={() => onSizeDcCable(config, result)}
                      title="Open Cable & Breaker Sizing pre-filled with DC string parameters"
                    >
                      ☀️ Size DC Cable
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      style={{ position: 'relative', zIndex: 2 }}
                      onClick={() => onSizeDcTray(config, result)}
                      title="Open Cable Tray Sizing pre-filled with 2× total strings PV cables"
                    >
                      📐 Size DC Tray
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {result && <KPIGrid result={result} inverter={config.inverter} />}

          <section className="viz-section">
            <div className="viz-tabs">
              {TABS.map(tab => (
                <button
                  key={tab.id}
                  className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <div className="viz-content">
              <div className={`tab-panel ${activeTab === 'iv-curve' ? 'active' : ''}`}>
                <div className="chart-layout">
                  <IVCurveCanvas
                    ivCurve={ivCurve}
                    inverter={config.inverter}
                  />
                  {result && <ElectricalProperties result={result} />}
                </div>
              </div>

              <div className={`tab-panel ${activeTab === 'schematic' ? 'active' : ''}`}>
                {result && (
                  <div className="chart-layout">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                      <WiringSchematic
                        result={result}
                        module={config.module}
                        inverter={config.inverter}
                        str={config.string}
                        checks={checks}
                      />
                      <div style={{ background: 'rgba(0,0,0,0.15)', borderRadius: 'var(--border-radius-md)', padding: 20, border: '1px solid var(--border-color)' }}>
                        <MPPTMap result={result} inverter={config.inverter} str={config.string} />
                      </div>
                    </div>
                    <PhysicalSpecs result={result} />
                  </div>
                )}
              </div>

              <div className={`tab-panel ${activeTab === 'dimension' ? 'active' : ''}`}>
                {result && (
                  <div className="chart-layout">
                    <DimensionView result={result} layout={config.layout} str={config.string} />
                    <PhysicalSpecs result={result} />
                  </div>
                )}
              </div>

              <div className={`tab-panel ${activeTab === 'safety' ? 'active' : ''}`}>
                {checks && <SafetyChecklist checks={checks} calc={result!} />}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}

type AppPage = 'home' | 'string-calc' | 'cable-breaker' | 'cable-tray' | 'pfc' | 'string-sizing' | 'ded-review' | 'pdc-verify' | 'annual-yield'

const NAV_TABS: { id: AppPage; label: string; icon: string }[] = [
  { id: 'home',          label: 'Home',                     icon: '🏠' },
  { id: 'string-calc',   label: 'PV String Configurator',   icon: '☀️' },
  { id: 'annual-yield',  label: 'Annual Yield (Solargis)',  icon: '📊' },
  { id: 'cable-breaker', label: 'Cable & Breaker Sizing',   icon: '⚡' },
  { id: 'cable-tray',    label: 'Cable Tray Sizing',        icon: '📐' },
  { id: 'pfc',           label: 'Power Factor Correction',   icon: '🔋' },
  { id: 'string-sizing', label: 'String Sizing Quick Check', icon: '⚙️' },
  { id: 'ded-review',    label: 'DED QC Review',             icon: '📋' },
  { id: 'pdc-verify',    label: 'PDC Verification',           icon: '🔌' },
]

export default function App() {
  const [page, setPage] = useState<AppPage>('home')
  const [cablePrefill, setCablePrefill] = useState<CableBreakerPrefill | undefined>(undefined)
  const [trayPrefill, setTrayPrefill] = useState<CableTrayPrefill | undefined>(undefined)
  const handoffSeq = useRef(0)

  const navigateTo = (nextPage: AppPage) => {
    setCablePrefill(undefined)
    setTrayPrefill(undefined)
    setPage(nextPage)
  }

  const handleSizeAcCable = (config: AppConfig, result: CalculationResult) => {
    handoffSeq.current += 1
    setTrayPrefill(undefined)
    setCablePrefill(buildAcCablePrefill(config, result, handoffSeq.current))
    setPage('cable-breaker')
  }

  const handleSizeDcCable = (config: AppConfig, result: CalculationResult) => {
    handoffSeq.current += 1
    setTrayPrefill(undefined)
    setCablePrefill(buildDcCablePrefill(config, result, handoffSeq.current))
    setPage('cable-breaker')
  }

  const handleSizeDcTray = (config: AppConfig, result: CalculationResult) => {
    handoffSeq.current += 1
    setCablePrefill(undefined)
    setTrayPrefill(buildDcTrayPrefill(config, result, handoffSeq.current))
    setPage('cable-tray')
  }

  return (
    <div className="app-shell">
      <nav className="main-nav">
        <div className="main-nav-inner">
          <div className="main-nav-brand" style={{ cursor: 'pointer' }} onClick={() => navigateTo('home')}>
            <span className="main-nav-logo">☀️</span>
            <span className="main-nav-name">HelioString</span>
          </div>
          <div className="main-nav-tabs">
            {NAV_TABS.map(tab => (
              <button
                key={tab.id}
                className={`main-nav-tab ${page === tab.id ? 'active' : ''}`}
                onClick={() => navigateTo(tab.id)}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>
      {page === 'home' ? (
        <LandingPage onNavigate={(id) => navigateTo(id as AppPage)} />
      ) : page === 'string-calc' ? (
        <AppProvider>
          <AppContent
            onSizeAcCable={handleSizeAcCable}
            onSizeDcCable={handleSizeDcCable}
            onSizeDcTray={handleSizeDcTray}
          />
        </AppProvider>
      ) : page === 'cable-breaker' ? (
        <CableBreakerPage prefill={cablePrefill} />
      ) : page === 'cable-tray' ? (
        <CableTrayPage prefill={trayPrefill} />
      ) : page === 'pfc' ? (
        <PFCPage />
      ) : page === 'string-sizing' ? (
        <StringSizingPage />
      ) : page === 'ded-review' ? (
        <DedReviewPage />
      ) : page === 'pdc-verify' ? (
        <PdcVerifyPage />
      ) : page === 'annual-yield' ? (
        <AnnualYieldPage />
      ) : (
        <LandingPage onNavigate={(id) => navigateTo(id as AppPage)} />
      )}
    </div>
  )
}
