import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calculateAll } from '../src/engine/calculations'
import { buildAcCablePrefill, buildDcCablePrefill, buildDcTrayPrefill } from '../src/engine/handoff'
import { validateImportedData, loadReviewSession, saveReviewSession, clearReviewSession } from '../src/engine/dedReviewTypes'
import { modulePresets } from '../src/presets/modules'
import { inverterPresets } from '../src/presets/inverters'

test('handoff builders map PV String Configurator state to AC 400V/800V, DC 1000V/1500V, and 2*totalStrings PV tray items', () => {
  const config = {
    site: { tempMethod: 'noct' as const, tempMin: 10, tempMax: 38, manualCellTemp: 68, irradiance: 1000 },
    module: modulePresets['jinko-575'],
    inverter: inverterPresets['huawei-115k'], // 115 kW -> 400V AC
    cable: { material: 'copper' as const, size: 6, length: 65 },
    layout: { orientation: 'portrait' as const, rows: 2, columns: 9, tilt: 10, modGap: 20, rowGap: 20, stringGap: 500, modHeight: 2278, modWidth: 1134, modWeight: 28 },
    string: { mpptNs: [19, 19, 18], mpptStrings: [2, 2, 1] }, // 5 strings total, maxNp = 2
  }
  const result = calculateAll(config.site, config.module, config.inverter, config.cable, config.layout, config.string)

  const ac = buildAcCablePrefill(config, result, 1)
  assert.equal(ac.patch.systemMode, 'ac')
  assert.equal(ac.patch.phases, 3)
  assert.equal(ac.patch.acVoltageV, 400)
  assert.equal(ac.patch.powerKw, 115)
  assert.equal(ac.patch.breakerLoadType, 'continuous_pv')

  const dc = buildDcCablePrefill(config, result, 2)
  assert.equal(dc.patch.systemMode, 'dc')
  assert.equal(dc.patch.stringCount, 2)
  assert.equal(dc.patch.cableLength, 65)
  assert.equal(dc.patch.dcVocClass, result.vocColdString > 1000 ? 1500 : 1000)

  const tray = buildDcTrayPrefill(config, result, 3)
  // 5 strings * 2 poles (+ & -) = 10 PV cables + 1 grounding conductor
  const pvRow = tray.items.find(i => i.name.includes('6 mm²'))
  assert.ok(pvRow)
  assert.equal(pvRow.qty, 10)
  const gndRow = tray.items.find(i => i.name.includes('NYAF 1 x 16 mm²'))
  assert.ok(gndRow)
  assert.equal(gndRow.qty, 1)
})

test('handoff builders handle >=150kW 800V AC, 1500V DC class, and custom PV cable size fallback', () => {
  const config = {
    site: { tempMethod: 'noct' as const, tempMin: 5, tempMax: 35, manualCellTemp: 65, irradiance: 1000 },
    module: modulePresets['jinko-575'],
    inverter: inverterPresets['huawei-330k'], // 330 kW -> 800V AC, maxVdc 1500V
    cable: { material: 'copper' as const, size: 8, length: 40 }, // custom size 8 mm²
    layout: { orientation: 'portrait' as const, rows: 2, columns: 14, tilt: 10, modGap: 20, rowGap: 20, stringGap: 500, modHeight: 2278, modWidth: 1134, modWeight: 28 },
    string: { mpptNs: [28, 28], mpptStrings: [3, 2] }, // 5 strings, maxNp = 3
  }
  const result = calculateAll(config.site, config.module, config.inverter, config.cable, config.layout, config.string)

  const ac = buildAcCablePrefill(config, result, 4)
  assert.equal(ac.patch.acVoltageV, 800)
  assert.equal(ac.patch.powerKw, 330)

  const dc = buildDcCablePrefill(config, result, 5)
  assert.equal(dc.patch.dcVocClass, 1500)
  assert.equal(dc.patch.stringCount, 3)

  const tray = buildDcTrayPrefill(config, result, 6)
  const pvRow = tray.items.find(i => i.name.includes('8 mm²'))
  assert.ok(pvRow)
  assert.equal(pvRow.qty, 10)
  assert.ok(pvRow.od > 6.1 && pvRow.od < 7.1)
})

test('test-import.json in repo root validates cleanly with validateImportedData', () => {
  const raw = JSON.parse(readFileSync(new URL('../test-import.json', import.meta.url), 'utf8'))
  const check = validateImportedData(raw)
  assert.equal(check.valid, true)
})

test('loadReviewSession and saveReviewSession isolate overrides per datasetKey while keeping default key compatible', () => {
  const store = new Map<string, string>()
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage
  ;(globalThis as { localStorage: Storage }).localStorage = {
    get length() { return store.size },
    clear() { store.clear() },
    key(index: number) { return Array.from(store.keys())[index] ?? null },
    getItem(key: string) { return store.get(key) ?? null },
    setItem(key: string, value: string) { store.set(key, value) },
    removeItem(key: string) { store.delete(key) },
  }

  try {
    saveReviewSession({
      projectName: 'Default Project',
      updatedAt: '2026-12-25',
      items: { '1.1': { userStatus: 'fail', userNote: 'Default note' } },
    })
    assert.ok(store.has('hermes-ded-review-session'))
    assert.equal(loadReviewSession('default')?.items['1.1']?.userNote, 'Default note')
    assert.equal(loadReviewSession('import:Custom Solar'), null)

    saveReviewSession(
      {
        projectName: 'Custom Solar',
        updatedAt: '2026-12-25',
        items: { '1.1': { userStatus: 'pass', userNote: 'Imported note' } },
      },
      'import:Custom Solar',
    )
    assert.ok(store.has('hermes-ded-review-session:import:Custom Solar'))
    assert.equal(loadReviewSession('default')?.items['1.1']?.userNote, 'Default note')
    assert.equal(loadReviewSession('import:Custom Solar')?.items['1.1']?.userNote, 'Imported note')

    clearReviewSession('import:Custom Solar')
    assert.equal(loadReviewSession('import:Custom Solar'), null)
    assert.equal(loadReviewSession('default')?.items['1.1']?.userNote, 'Default note')
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage
    } else {
      ;(globalThis as { localStorage: Storage }).localStorage = prevStorage
    }
  }
})
