import React, { createContext, useContext, useState, useCallback, useMemo } from 'react'
import {
  AppConfig, SiteConditions, ModuleSpec, InverterSpec,
  CableParams, PhysicalLayout, StringConfig, CalculationResult,
  SafetyChecks, WeatherData, ProjectData
} from '../engine/types'
import { calculateAll, runSafetyChecks, getIVCurveData } from '../engine/calculations'
import { modulePresets } from '../presets/modules'
import { inverterPresets } from '../presets/inverters'
import { getDefaultConfig, demoPresets } from '../presets/demos'
import { IVCurveData } from '../engine/types'

interface AppState {
  config: AppConfig
  result: CalculationResult | null
  checks: SafetyChecks | null
  ivCurve: IVCurveData | null
  weather: WeatherData | null
  projects: ProjectData[]
  selectedProject: string | null
}

interface AppContextType extends AppState {
  updateSite: (updates: Partial<SiteConditions>) => void
  updateModule: (idOrSpec: string | ModuleSpec) => void
  updateInverter: (idOrSpec: string | InverterSpec) => void
  updateCable: (updates: Partial<CableParams>) => void
  updateLayout: (updates: Partial<PhysicalLayout>) => void
  updateString: (updates: Partial<StringConfig>) => void
  loadDemo: (key: string) => void
  loadProject: (id: string) => void
  saveProject: (name: string) => void
  setWeather: (data: WeatherData) => void
  recalculate: () => void
}

const defaultConfig = getDefaultConfig()

const AppContext = createContext<AppContextType | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(defaultConfig)
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [checks, setChecks] = useState<SafetyChecks | null>(null)
  const [ivCurve, setIVCurve] = useState<IVCurveData | null>(null)
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [projects, setProjects] = useState<ProjectData[]>(() => {
    try {
      const saved = localStorage.getItem('helio-string-projects')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [selectedProject, setSelectedProject] = useState<string | null>(null)

  const recalculate = useCallback(() => {
    const calc = calculateAll(
      config.site, config.module, config.inverter,
      config.cable, config.layout, config.string
    )
    const safetyChecks = runSafetyChecks(
      calc, config.inverter, config.string, config.site, calc.cableVdropPct
    )
    const actualMaxStrings = Math.max(...config.string.mpptStrings, 1)
    const iv = getIVCurveData(
      config.module, config.string.mpptNs, actualMaxStrings,
      config.site.irradiance, calc.cellTempMax
    )
    setResult(calc)
    setChecks(safetyChecks)
    setIVCurve(iv)
  }, [config])

  const updateSite = useCallback((updates: Partial<SiteConditions>) => {
    setConfig(prev => ({ ...prev, site: { ...prev.site, ...updates } }))
  }, [])

  const updateModule = useCallback((idOrSpec: string | ModuleSpec) => {
    setConfig(prev => {
      if (typeof idOrSpec === 'string') {
        const preset = modulePresets[idOrSpec]
        if (preset) return {
          ...prev,
          module: { ...preset },
          layout: {
            ...prev.layout,
            modHeight: preset.height,
            modWidth: preset.width,
            modWeight: preset.weight,
          }
        }
        return prev
      }
      return {
        ...prev,
        module: { ...idOrSpec },
        layout: {
          ...prev.layout,
          modHeight: idOrSpec.height,
          modWidth: idOrSpec.width,
          modWeight: idOrSpec.weight,
        }
      }
    })
  }, [])

  const updateInverter = useCallback((idOrSpec: string | InverterSpec) => {
    setConfig(prev => {
      let newInv: InverterSpec
      if (typeof idOrSpec === 'string') {
        const preset = inverterPresets[idOrSpec]
        if (preset) newInv = { ...preset }
        else return prev
      } else {
        newInv = { ...idOrSpec }
      }
      // Adjust mpptStrings when switching to an inverter with fewer MPPTs
      let newMpptStrings = [...prev.string.mpptStrings]
      let newMpptNs = [...prev.string.mpptNs]
      if (newMpptStrings.length > newInv.mppts) {
        newMpptStrings = newMpptStrings.slice(0, newInv.mppts)
        newMpptNs = newMpptNs.slice(0, newInv.mppts)
      } else if (newMpptStrings.length < 1) {
        newMpptStrings = [1]
        newMpptNs = [18]
      }
      // Ensure mpptNs matches length
      while (newMpptNs.length < newMpptStrings.length) {
        newMpptNs.push(newMpptNs[newMpptNs.length - 1] || 18)
      }
      return {
        ...prev,
        inverter: newInv,
        string: { mpptNs: newMpptNs, mpptStrings: newMpptStrings }
      }
    })
  }, [])

  const updateCable = useCallback((updates: Partial<CableParams>) => {
    setConfig(prev => ({ ...prev, cable: { ...prev.cable, ...updates } }))
  }, [])

  const updateLayout = useCallback((updates: Partial<PhysicalLayout>) => {
    setConfig(prev => ({ ...prev, layout: { ...prev.layout, ...updates } }))
  }, [])

  const updateString = useCallback((updates: Partial<StringConfig>) => {
    setConfig(prev => ({ ...prev, string: { ...prev.string, ...updates } }))
  }, [])

  const loadDemo = useCallback((key: string) => {
    const demo = demoPresets[key]
    if (demo) {
      setConfig(JSON.parse(JSON.stringify(demo.config)))
    }
  }, [])


  const saveProject = useCallback((name: string) => {
    const project: ProjectData = {
      id: Date.now().toString(36),
      name,
      date: new Date().toISOString(),
      config: JSON.parse(JSON.stringify(config)),
      notes: ''
    }
    setProjects(prev => {
      const updated = [project, ...prev]
      localStorage.setItem('helio-string-projects', JSON.stringify(updated))
      return updated
    })
    setSelectedProject(project.id)
  }, [config])

  const loadProject = useCallback((id: string) => {
    const project = projects.find(p => p.id === id)
    if (project) {
      setConfig(JSON.parse(JSON.stringify(project.config)))
      setSelectedProject(id)
    }
  }, [projects])

  const value = useMemo(() => ({
    config, result, checks, ivCurve, weather, projects, selectedProject,
    updateSite, updateModule, updateInverter, updateCable, updateLayout, updateString,
    loadDemo, loadProject, saveProject, setWeather, recalculate
  }), [config, result, checks, ivCurve, weather, projects, selectedProject,
      updateSite, updateModule, updateInverter, updateCable, updateLayout, updateString,
      loadDemo, loadProject, saveProject])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextType {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
