# HelioString v2.1 Upgrade & Bugfix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade HelioString with manual 3-phase/1-phase AC & MV voltage inputs, a dedicated DC PV Cable & Fuse/MCCB Sizing mode, PDF/Excel export, one-click cross-calculator handoff from PV String Configurator, and suite-wide calculation and UI bugfixes.

**Architecture:** Extend `cableBreakerData.ts` and `cableBreakerCalc.ts` into a unified `AC | DC` calculation engine supporting free manual voltage inputs (`V L-L`, `V L-N`, `kV L-L`, `V DC`), IEC 60364-4-43 protection/voltage-drop auto-upsizing, and optional manual `mm²` overrides. Connect **PV String Configurator** to **Cable & Breaker Sizing** and **Cable Tray Sizing** via versioned prefill payloads (`{ seq: number, ... }`) in `App.tsx` so standalone usage stays decoupled, while fixing cold-temperature `Voc` checks and zero-input/UI bugs across the remaining tools.

**Tech Stack:** React 19, TypeScript ~6.0, Vite 8, Node.js v24 native test runner (`node:test` + `node:module` `registerHooks`), `jspdf` 4.2, `xlsx` 0.18, vanilla CSS (`src/styles/*.css`).

**Spec:** `docs/superpowers/specs/2026-12-25-heliostring-v2-1-upgrade-design.md`

## Global Constraints

- Zero new npm dependencies; reuse existing `jspdf` and `xlsx` packages and Node v24 built-in test runner.
- On Windows PowerShell in this environment, invoke npm via `npm.cmd` (`npm.cmd run build`, `npm.cmd run lint`, `npm.cmd test`) because `npm.ps1` is blocked by execution policy.
- Standalone calculators (`Cable & Breaker`, `Cable Tray`, `PFC`, `String Sizing`, `PDC Verify`) must remain freely editable and never remain locked to `PV String Configurator` state after receiving a handoff prefill.
- Commit after every task so the repository stays buildable and quota-safe if the user stops near their 5% usage limit.
- Every TypeScript change must pass `npm.cmd run build` (`tsc -b && vite build`) and `npm.cmd run lint` cleanly (`erasableSyntaxOnly: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).

## Review Focus

1. **Toggling `3~` ↔ `1~` in AC LV mode while voltage is `400 V` vs custom `440 V`:** Switching `3~` (`400 V`) to `1~` should smart-switch default `380/400/415 V` presets to `230 V` (and `220/230/240 V` back to `400 V` when returning to `3~`) so an engineer doesn't accidentally calculate a 1-phase load at `400 V L-N`, while still letting them manually type any voltage afterward. (Tested in Task 2 / UI behavior in Task 3).
2. **Selecting Aluminium (`Al`) conductor with small manual override (`2.5` or `4 mm²`) or low current:** `alAir` is `0` for `< 10 mm²` LV and `< 16 mm²` DC/MV; auto-selection must skip `0`-ampacity rows and manual override on an unavailable `Al` size must flag `overload` cleanly without `Infinity` or division-by-zero. (Pinned in Task 2 `tests/cable-breaker.test.ts`).
3. **Asymmetric MPPT `Ns` strings under cold morning conditions (`-10°C`):** If MPPT #1 has `18s` (safe at `-10°C`) and MPPT #2 has `22s` (safe at `71°C` hot operating temp, but `> 1100 V` at `-10°C`), `runSafetyChecks` must fail `vocMax` specifically citing cold `Voc` on MPPT #2. (Pinned in Task 1 `tests/engines-bugfixes.test.ts`).
4. **PFC target power factor set to exact `1.00` (`unity`) or `currentPF >= targetPF` or `0` inputs:** `tanFromPF(1.0)` must equal `0` (`acos(1) = 0`, not clamped to `0.9999` producing residual phantom kVAR), and `powerKw = 0` must never produce `NaN` in `actualCorrectedPF`. (Pinned in Task 1 `tests/engines-bugfixes.test.ts`).
5. **DC Handoff when PV String Configurator has non-standard cable size or multiple MPPTs with different string counts:** Handoff to `CableBreakerPage` must pass worst-case MPPT parallel string count (`maxNp`) and cold `Voc` (`1500 V` class if `vocColdString > 1000 V`, else `1000 V`), and handoff to `CableTrayPage` must map `2 × totalStrings` cores to matching `H1Z2Z2-K` OD even if `config.cable.size` is `4`, `6`, `10`, or `16 mm²`. (Pinned in Task 4).

---

### Task 1: TypeScript Engine Test Harness & Core Suite Calculation Bugfixes

**Files:**
- Create: `scripts/ts-loader.mjs`
- Create: `tests/engines-bugfixes.test.ts`
- Modify: `package.json`
- Modify: `src/engine/types.ts`
- Modify: `src/engine/calculations.ts`
- Modify: `src/engine/stringSizingCalc.ts`
- Modify: `src/engine/pfcCalc.ts`
- Modify: `src/engine/cableTrayData.ts`

**Interfaces:**
- Produces:
  - `MpptResult` in `src/engine/types.ts` adds `vocColdString: number` and `vmpColdString: number`.
  - `NsOption` in `src/engine/stringSizingCalc.ts` adds `okVmpMax: boolean` (`vmpCold <= inverter.maxVmppt`).
  - `PFCResult` in `src/engine/pfcCalc.ts` adds `isReady: boolean` (`powerKw > 0 && currentPF >= 0.4 && targetPF > currentPF`).

- [ ] **Step 1: Create `scripts/ts-loader.mjs` and add `"test"` script to `package.json`**

Create `scripts/ts-loader.mjs` using `registerHooks` from `node:module` so extensionless relative imports (`./types`, `./cableBreakerData`) resolve to `.ts` / `.tsx` files under Node v24:

```js
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
      const parentDir = dirname(fileURLToPath(context.parentURL))
      for (const ext of ['', '.ts', '.tsx']) {
        const candidate = resolve(parentDir, specifier + ext)
        if (existsSync(candidate) && candidate.endsWith('.ts') || (existsSync(candidate) && candidate.endsWith('.tsx'))) {
          return nextResolve(pathToFileURL(candidate).href, context)
        }
      }
    }
    return nextResolve(specifier, context)
  },
})
```

In `package.json`, add `"test": "node --import ./scripts/ts-loader.mjs --test tests/*.test.ts"` to `"scripts"`.

- [ ] **Step 2: Write failing tests in `tests/engines-bugfixes.test.ts`**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateAll, runSafetyChecks } from '../src/engine/calculations'
import { calculateStringSizing } from '../src/engine/stringSizingCalc'
import { calculatePFC, tanFromPF } from '../src/engine/pfcCalc'
import { getRecommendedTrays } from '../src/engine/cableTrayData'
import { modulePresets } from '../src/presets/modules'
import { inverterPresets } from '../src/presets/inverters'

test('runSafetyChecks fails vocMax when cold Voc (-10C) exceeds maxVdc even if hot Voc (71C) is below maxVdc', () => {
  const mod = modulePresets['jinko-575'] // Voc ~51.1V, tcVoc ~-0.25%/C
  const inv = inverterPresets['huawei-115k'] // maxVdc 1100V, maxVmppt 1000V
  const site = { tempMethod: 'noct' as const, tempMin: -10, tempMax: 40, manualCellTemp: 70, irradiance: 1000, psh: 4.5, albedo: 0.2 }
  const cable = { material: 'copper' as const, size: 6, length: 30 }
  const layout = { orientation: 'portrait' as const, rows: 2, columns: 10, tilt: 10, modGap: 20, rowGap: 20, stringGap: 500, modHeight: 2278, modWidth: 1134, modWeight: 28 }
  // 20 modules in series: hot Voc @ ~71C < 1100V, cold Voc @ -10C = 20 * 51.1 * (1 + (-0.0025)*(-35)) = 1111.4V > 1100V!
  const str = { mpptNs: [18, 20], mpptStrings: [2, 2] }

  const calc = calculateAll(site, mod, inv, cable, layout, str)
  assert.ok(calc.mpptResults[1].vocColdString > 1100)
  assert.ok(calc.mpptResults[1].vocString < 1100) // hot Voc was < 1100V

  const checks = runSafetyChecks(calc, inv, str, site, calc.cableVdropPct)
  assert.equal(checks.vocMax.status, 'fail')
  assert.equal(calc.mpptResults[1].status, 'overvoltage')
})

test('calculateStringSizing populates okVmpMax using vmpCold against inverter.maxVmppt', () => {
  const mod = modulePresets['jinko-575']
  const inv = inverterPresets['huawei-115k'] // maxVmppt 1000V, maxVdc 1100V
  const res = calculateStringSizing({
    module: mod,
    inverter: inv,
    tempMethod: 'noct',
    tempAmbientMin: -10,
    tempAmbientMax: 40,
    manualTcHot: 70,
    manualTcCold: -10,
  })
  const opt23 = res.nsOptions.find(o => o.ns === 23)
  if (opt23) {
    assert.equal(opt23.okVmpMax, opt23.vmpCold <= inv.maxVmppt)
  }
  for (const opt of res.nsOptions) {
    assert.equal(typeof opt.okVmpMax, 'boolean')
  }
})

test('calculatePFC guards zero inputs without NaN, handles PF=1.00 unity exactly, and computes 1-phase current reduction', () => {
  const empty = calculatePFC({ powerKw: 0, currentPF: 0, targetPF: 0, voltage: 0, phases: 3 })
  assert.equal(empty.isReady, false)
  assert.equal(Number.isNaN(empty.actualCorrectedPF), false)
  assert.equal(empty.actualCorrectedPF, 0)
  assert.equal(empty.requiredKvar, 0)
  assert.equal(empty.selectedBankKvar, 0)

  assert.ok(Math.abs(tanFromPF(1.0)) < 1e-9)

  const singlePhase = calculatePFC({ powerKw: 20, currentPF: 0.75, targetPF: 0.95, voltage: 230, phases: 1 })
  assert.equal(singlePhase.isReady, true)
  assert.ok((singlePhase.currentReductionPct ?? 0) > 20)
})

test('getRecommendedTrays prefers standard wide tray (100x50) over narrow deep tray (50x100) of equal area', () => {
  const recs = getRecommendedTrays('perforated', 1600, 40, 8) // minArea = 4000 mm² -> 5000 mm² candidates
  assert.ok(recs.length >= 2)
  assert.equal(recs[0].w, 100)
  assert.equal(recs[0].h, 50)
})
```

- [ ] **Step 3: Run `npm.cmd test` to verify the new tests fail**

Run: `npm.cmd test`
Expected: FAIL (`checks.vocMax.status` is `'pass'` instead of `'fail'`, `empty.actualCorrectedPF` is `NaN`, `recs[0].w` is `50`).

- [ ] **Step 4: Fix engine bugs across `types.ts`, `calculations.ts`, `stringSizingCalc.ts`, `pfcCalc.ts`, and `cableTrayData.ts`**

1. `src/engine/types.ts`: Add `vocColdString: number` and `vmpColdString: number` to `MpptResult`.
2. `src/engine/calculations.ts`:
   - In `calculateMpptResults`, compute `dT_cold = site.tempMin - 25` (or `0` when `site.tempMethod === 'stc'`, or `Math.min(site.tempMin, site.manualCellTemp) - 25` when `'manual'` — keep `dT_cold = site.tempMethod === 'stc' ? 0 : site.tempMin - 25` consistent with `calculateAll`), compute `vocColdString = mod.voc * (1 + (mod.tcVoc / 100) * dT_cold) * ns` and `vmpColdString = mod.vmp * (1 + (tcVmp / 100) * dT_cold) * ns`.
   - Flag `vocColdString > inv.maxVdc` as `'overvoltage'` in `calculateMpptResults` and push issue `Cold Voc ${vocColdString.toFixed(1)}V (@${site.tempMethod === 'stc' ? 25 : site.tempMin}°C) exceeds inverter max ${inv.maxVdc}V`.
   - In `runSafetyChecks`, validate `vocMax` against `m.vocColdString > inv.maxVdc` (worst cold Voc across MPPTs) and `vmpMax` against `m.vmpColdString > inv.maxVmppt` (`warning` if `vmpColdString > inv.maxVmppt` while `vocColdString <= inv.maxVdc`, or `'fail'` per existing check structure — keep `vmpHigh` checking `m.vmpColdString > inv.maxVmppt`).
3. `src/engine/stringSizingCalc.ts`: Add `okVmpMax = vmpCold <= inv.maxVmppt` to `NsOption`. Keep `ok = okVoc && okVmp` (hard safety/startup bounds) and set `issue` note if `!okVmpMax` (`Vmp cold ${vmpCold.toFixed(0)}V > MPPT max ${inv.maxVmppt}V (clipping dingin)`).
4. `src/engine/pfcCalc.ts`:
   - Update `tanFromPF(pf)` to clamp `pf` to `[0.01, 1.0]` (`Math.tan(Math.acos(Math.max(0.01, Math.min(1.0, pf))))`) so `PF = 1.0` returns `0`.
   - At top of `calculatePFC`, if `powerKw <= 0 || currentPF <= 0 || targetPF <= 0`, return a zeroed `PFCResult` with `isReady: false` and `messages: []`.
   - When `targetPF <= currentPF`, return `isReady: false`, `actualCorrectedPF: currentPF`, `multiplier: 0`, `requiredKvar: 0`, `selectedBankKvar: 0`, `messages: ['Target PF harus lebih besar dari Current PF.']`.
   - Compute `currentReductionPct` for **both** `phases === 3` and `phases === 1` whenever `(input.voltage ?? 0) > 0` (`((I1 - I2) / I1) * 100`, where `I = P / (k_phase * V * PF)` reduces identically to `(1 - pf1 / actualCorrectedPF) * 100` when `V > 0`).
5. `src/engine/cableTrayData.ts`:
   - In `getRecommendedTrays`, sort by `a.area - b.area || (a.w >= a.h ? 0 : 1) - (b.w >= b.h ? 0 : 1) || a.h - b.h || a.w - b.w` so wide trays (`100 × 50`) beat deep narrow trays (`50 × 100`).

- [ ] **Step 5: Run tests and TypeScript build, then commit**

Run: `npm.cmd test; npm.cmd run build`
Expected: All 4 tests in `tests/engines-bugfixes.test.ts` PASS and `vite build` succeeds with exit code 0.

Commit in `C:\Users\firei\.gemini\antigravity\scratch\helio-string-react`:
`git add package.json scripts/ts-loader.mjs tests/engines-bugfixes.test.ts src/engine/types.ts src/engine/calculations.ts src/engine/stringSizingCalc.ts src/engine/pfcCalc.ts src/engine/cableTrayData.ts docs/superpowers/`
`git commit -m "fix(engine): cold Voc safety check, PFC zero-input guard, tray sort & test harness"`

---

### Task 2: Unified AC/DC Cable & Breaker Engine with Manual 3-Phase Voltage

**Files:**
- Create: `tests/cable-breaker.test.ts`
- Modify: `src/engine/cableBreakerData.ts`
- Modify: `src/engine/cableBreakerCalc.ts`

**Interfaces:**
- Produces in `src/engine/cableBreakerData.ts`:
  - `pvDcCableRatings: CableRatingRow[]` (`2.5` to `300 mm²`, `90°C XLPE @ 30°C` terminal-safe base ampacity for tinned Cu `EN 50618 / H1Z2Z2-K` and `≥ 16 mm²` Al DC feeder).
  - `dcFuseAndBreakerSizes: number[]` (`[6, 10, 12, 15, 16, 20, 25, 30, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600]`).
  - `mvProtectionRatings: number[]` (`[6.3, 10, 16, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 630, 1250]`).
- Produces in `src/engine/cableBreakerCalc.ts`:
  - `SystemMode = 'ac' | 'dc'`
  - `BreakerLoadType = 'continuous_pv' | 'general'`
  - `DcInputMode = 'isc' | 'power'`
  - `DcSafetyMode = 'pv_156' | 'feeder_125'`
  - `CableBreakerInput`:
    ```ts
    export interface CableBreakerInput {
      systemMode: SystemMode          // 'ac' | 'dc'
      // AC parameters
      voltageOption: VoltageOption    // 'lv' | 'mv'
      acVoltageV: number              // Manual V (e.g. 400, 380, 800 for 3~ LV; 220, 230 for 1~ LV; 20000 for MV)
      lvVoltage?: number              // Legacy alias fallback if provided
      powerKw: number                 // AC load/inverter kW, or DC kW when dcInputMode === 'power'
      cosPhi: number                  // 0.60–1.00 (AC only)
      phases: PhaseCount              // 3 | 1 (AC only)
      breakerLoadType: BreakerLoadType // 'continuous_pv' (1.25x) | 'general' (1.0x)
      // DC parameters
      dcInputMode: DcInputMode        // 'isc' | 'power'
      dcVoltageV: number              // Operating Vmp (V), e.g. 680, 1000, 1100
      dcVocClass: 1000 | 1500         // Protection voltage rating (1000V or 1500V DC)
      stringIsc: number               // Isc per string (A)
      stringCount: number             // Parallel strings Np
      dcSafetyMode: DcSafetyMode      // 'pv_156' (1.56x Isc) | 'feeder_125' (1.25x)
      // Common cable & installation parameters
      cableBrand: CableBrandId
      conductor: ConductorType
      cableLength: number             // one-way length (m)
      installMethod: InstallMethod
      ambientTemp: number             // 20–55 °C
      maxVdropTarget: number          // target % for auto-upsizing (e.g. 3.0 for AC, 2.0 for DC)
      cableSizeOverride: 'auto' | number // 'auto' or specific mm²
    }
    ```
  - `CableBreakerResult` extends previous fields with:
    - `isReady: boolean`
    - `systemMode: SystemMode`
    - `safetyFactorUsed: number`
    - `breakerFactorUsed: number`
    - `protectionDeviceLabel: string` (e.g. `'MCCB / MCB 400V AC'`, `'MV HRC Fuse / VCB 630A Trip'`, `'gPV DC String Fuse 1500V DC'`, `'DC MCCB 1500V DC'`)
    - `currentFormulaText: string` (`'I = P / (√3 · V_LL · cosφ)'`, `'I = P / (V_LN · cosφ)'`, `'I = N_str × I_sc'`, or `'I = P_dc / V_mp'`)
    - `powerLossW: number` and `powerLossPct: number`
    - `availableCableSizes: number[]`
    - `upsizedReason?: 'ampacity' | 'breaker_coord' | 'vdrop' | 'manual'`
  - `CableBreakerPrefill` (exported from `src/engine/cableBreakerCalc.ts` so pure engine tests never import `.tsx`/`.css`):
    ```ts
    export interface CableBreakerPrefill {
      seq: number
      sourceLabel: string
      patch: Partial<CableBreakerInput>
    }
    ```

- [ ] **Step 1: Write comprehensive failing tests in `tests/cable-breaker.test.ts`**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateCableBreaker, createDefaultCableBreakerInput } from '../src/engine/cableBreakerCalc'

test('AC 3-phase manual V_LL (400V and 800V) uses I = P / (sqrt(3) * V_LL * cosPhi)', () => {
  const base = createDefaultCableBreakerInput()
  // 100 kW @ 400V L-L, cosPhi 0.95, 3-phase, continuous_pv (1.25x breaker)
  const r400 = calculateCableBreaker({ ...base, systemMode: 'ac', voltageOption: 'lv', phases: 3, acVoltageV: 400, powerKw: 100, cosPhi: 0.95, cableLength: 40, breakerLoadType: 'continuous_pv' })
  assert.equal(r400.isReady, true)
  assert.ok(Math.abs(r400.designCurrent - 151.93) < 0.1)
  assert.equal(r400.recommendedBreaker, 200) // 151.93 * 1.25 = 189.9A -> 200A
  assert.ok(r400.cableTotalAmpacity >= r400.recommendedBreaker) // Iz >= In coordination

  // Same 100 kW with general load breaker (1.0x) -> 160A breaker
  const r400Gen = calculateCableBreaker({ ...base, systemMode: 'ac', voltageOption: 'lv', phases: 3, acVoltageV: 400, powerKw: 100, cosPhi: 0.95, cableLength: 40, breakerLoadType: 'general' })
  assert.equal(r400Gen.recommendedBreaker, 160)

  // Utility string inverter 300 kW @ 800V L-L, cosPhi 0.99
  const r800 = calculateCableBreaker({ ...base, systemMode: 'ac', voltageOption: 'lv', phases: 3, acVoltageV: 800, powerKw: 300, cosPhi: 0.99, cableLength: 60 })
  assert.ok(Math.abs(r800.designCurrent - 218.69) < 0.15)
  assert.match(r800.currentFormulaText, /√3/)
})

test('AC 1-phase manual V_LN (230V) uses I = P / (V_LN * cosPhi) and prints 1-phase formula', () => {
  const base = createDefaultCableBreakerInput()
  const r1p = calculateCableBreaker({ ...base, systemMode: 'ac', voltageOption: 'lv', phases: 1, acVoltageV: 230, powerKw: 10, cosPhi: 0.95, cableLength: 25 })
  assert.ok(Math.abs(r1p.designCurrent - 45.77) < 0.1)
  assert.doesNotMatch(r1p.currentFormulaText, /√3/)
})

test('AC MV custom voltage (11 kV and 20 kV) avoids unrealistic 2A MCB and sizes transformer', () => {
  const base = createDefaultCableBreakerInput()
  const rMv = calculateCableBreaker({ ...base, systemMode: 'ac', voltageOption: 'mv', phases: 3, acVoltageV: 11000, powerKw: 50, cosPhi: 0.85, cableLength: 100 })
  assert.ok(Math.abs(rMv.designCurrent - 3.09) < 0.05)
  assert.ok(rMv.recommendedBreaker >= 6.3)
  assert.equal(rMv.recommendedTransformerKVA, 100)
})

test('DC PV String mode applies 1.56x Isc, >=4 mm2 auto floor, auto-upsizes long run for Vdrop, and sizes gPV/DC protection', () => {
  const base = createDefaultCableBreakerInput()
  // Single string 13.9A Isc, 700V Vmp, 1500V class, short 25m run -> min 4 mm2 (not 2.5 mm2!) and 25A gPV fuse
  const shortDc = calculateCableBreaker({
    ...base, systemMode: 'dc', dcInputMode: 'isc', dcVoltageV: 700, dcVocClass: 1500,
    stringIsc: 13.9, stringCount: 1, dcSafetyMode: 'pv_156', cableLength: 25, maxVdropTarget: 2.0,
  })
  assert.equal(shortDc.isReady, true)
  assert.ok(shortDc.selectedCableSize >= 4)
  assert.equal(shortDc.recommendedBreaker, 25) // 13.9 * 1.56 = 21.68A -> 25A gPV
  assert.match(shortDc.protectionDeviceLabel, /1500\s*V DC/)

  // Long 180m run at 2.0% max Vdrop target -> auto-upsizes above 4 mm2 so Vdrop <= 2.0%
  const longDc = calculateCableBreaker({
    ...base, systemMode: 'dc', dcInputMode: 'isc', dcVoltageV: 650, dcVocClass: 1500,
    stringIsc: 14.2, stringCount: 2, dcSafetyMode: 'pv_156', cableLength: 180, maxVdropTarget: 2.0,
  })
  assert.ok(longDc.selectedCableSize > 6)
  assert.ok(longDc.voltageDropPercent <= 2.0)
})

test('Zero-input guard and unavailable Aluminium small manual override do not produce NaN or phantom 1A OK status', () => {
  const base = createDefaultCableBreakerInput()
  const zero = calculateCableBreaker({ ...base, powerKw: 0, cableLength: 0 })
  assert.equal(zero.isReady, false)
  assert.equal(zero.designCurrent, 0)
  assert.equal(zero.recommendedBreaker, 0)

  // Manual override 4 mm2 with Aluminium (alAir === 0) flags overload without NaN/Infinity
  const badAl = calculateCableBreaker({
    ...base, systemMode: 'ac', voltageOption: 'lv', phases: 3, acVoltageV: 400,
    powerKw: 15, cosPhi: 0.9, cableLength: 30, conductor: 'al', cableSizeOverride: 4,
  })
  assert.equal(badAl.overallStatus, 'overload')
  assert.equal(Number.isFinite(badAl.voltageDropPercent), true)
})
```

- [ ] **Step 2: Run `npm.cmd test` to verify `tests/cable-breaker.test.ts` fails**

Run: `npm.cmd test`
Expected: FAIL (`createDefaultCableBreakerInput is not a function`).

- [ ] **Step 3: Implement unified AC/DC data and calculation engine in `cableBreakerData.ts` and `cableBreakerCalc.ts`**

1. In `src/engine/cableBreakerData.ts`:
   - Add `pvDcCableRatings: CableRatingRow[]` (`90°C XLPE @ 30°C` terminal-safe base ratings for Cu `2.5..300 mm²` — `2.5: 33A, 4: 44A, 6: 57A, 10: 79A, 16: 105A, 25: 140A, 35: 174A, 50: 211A, 70: 269A, 95: 326A, 120: 378A, 150: 434A, 185: 497A, 240: 586A, 300: 673A` — and Al `≥ 16 mm²`).
   - Export `dcFuseAndBreakerSizes` and `mvProtectionRatings`.
   - Extend `R20_AL` lookup or guard so `conductor === 'al'` with `< 10 mm²` never misreports valid ampacity.
2. In `src/engine/cableBreakerCalc.ts`:
   - Export `createDefaultCableBreakerInput(): CableBreakerInput` (clean zeroed power/length ready state with sensible defaults: `systemMode: 'ac'`, `voltageOption: 'lv'`, `phases: 3`, `acVoltageV: 400`, `cosPhi: 0.95`, `breakerLoadType: 'continuous_pv'`, `dcInputMode: 'isc'`, `dcVoltageV: 700`, `dcVocClass: 1500`, `stringIsc: 0`, `stringCount: 1`, `dcSafetyMode: 'pv_156'`, `cableBrand: 'supreme'`, `conductor: 'cu'`, `cableLength: 0`, `installMethod: 'tray'`, `ambientTemp: 35`, `maxVdropTarget: 3.0`, `cableSizeOverride: 'auto'`).
   - Support legacy `lvVoltage` fallback if `acVoltageV` is omitted.
   - Implement `isReady` guard (`designCurrent > 0 && cableLength > 0`); when `!isReady`, return `recommendedBreaker: 0`, `selectedCableSize: 0`, `messages: []`, `overallStatus: 'ok'`.
   - Size protection device first:
     - `AC LV`: `breakerReq = designCurrent * (breakerLoadType === 'continuous_pv' ? 1.25 : 1.0)` against `standardBreakerSizes`.
     - `AC MV`: `breakerReq = designCurrent * 1.25` against `mvProtectionRatings` (minimum `6.3 A`).
     - `DC`: `breakerReq = designCurrent * (dcInputMode === 'isc' && dcSafetyMode === 'pv_156' ? 1.56 : 1.25)` against `dcFuseAndBreakerSizes` (minimum `10 A` for gPV string fuse).
   - Auto-select `(n, size)` across `1..MAX_PARALLEL`:
     - Enforce `size >= 4` in `DC` auto mode.
     - Require `deratedTotal >= designCurrentSF`, `deratedTotal >= (isMv ? designCurrentSF : recommendedBreaker)` (coordination `Iz >= In`), and `vdropPct <= maxVdropTarget`.
     - Track `upsizedReason`: compare smallest ampacity-only pass vs breaker-coordinated pass vs V-drop pass. If no cable up to `4×` parallel meets `maxVdropTarget`, pick the best ampacity-valid largest option and emit a warning message.
     - If `cableSizeOverride !== 'auto'`, evaluate the user-picked `mm²` directly (finding minimum `n` up to `MAX_PARALLEL` that meets ampacity or `n = 1` if single-core string, flagging `overload`/`warning` accurately if undersized).
   - Compute `powerLossW` (`3 * I² * R_eff` for `3~`, `2 * I² * R_eff` for `1~` / `DC`) and `powerLossPct`.

- [ ] **Step 4: Run tests and production build, then commit**

Run: `npm.cmd test; npm.cmd run build`
Expected: All tests in `tests/engines-bugfixes.test.ts` and `tests/cable-breaker.test.ts` PASS; `tsc -b` note: `CableBreakerPage.tsx` still passes legacy `DEFAULT_INPUT` until Task 3, so either make new fields optional in `CableBreakerInput` (`Partial` merged with `createDefaultCableBreakerInput()` inside `calculateCableBreaker`) OR update `CableBreakerPage.tsx` default object so `npm.cmd run build` stays green at Task 2 commit! (Pin: accept `Partial<CableBreakerInput>` or merge defaults in `calculateCableBreaker` AND keep full `CableBreakerInput` exported so `npm.cmd run build` succeeds immediately in Task 2).

Commit in `C:\Users\firei\.gemini\antigravity\scratch\helio-string-react`:
`git add tests/cable-breaker.test.ts src/engine/cableBreakerData.ts src/engine/cableBreakerCalc.ts`
`git commit -m "feat(cable-breaker): add manual 3-phase/MV voltage, DC PV sizing & V-drop auto-upsizing engine"`

---

### Task 3: Cable & Breaker Sizing UI Upgrade + PDF & Excel Export

**Files:**
- Create: `src/services/cableBreakerExport.ts`
- Modify: `src/components/cable-breaker/CableBreakerPage.tsx`
- Modify: `src/styles/cable-breaker.css`

**Interfaces:**
- Consumes: `CableBreakerInput`, `CableBreakerResult`, `CableBreakerPrefill`, `calculateCableBreaker`, `createDefaultCableBreakerInput` from `src/engine/cableBreakerCalc.ts`.
- Produces:
  - `exportCableBreakerPDF(input: CableBreakerInput, result: CableBreakerResult): void` in `src/services/cableBreakerExport.ts`
  - `exportCableBreakerXLSX(input: CableBreakerInput, result: CableBreakerResult): void` in `src/services/cableBreakerExport.ts`
  - `CableBreakerPage({ prefill }: { prefill?: CableBreakerPrefill })`

- [ ] **Step 1: Implement `src/services/cableBreakerExport.ts`**

Create `exportCableBreakerPDF` (using `jsPDF` with dark solar header banner, input summary table, cable/derating/voltage-drop/protection engineering breakdown, and standards footer) and `exportCableBreakerXLSX` (using `XLSX.utils.aoa_to_sheet`, formatted column widths, saving `helio-cable-breaker-${mode}-${Date.now()}.xlsx`).

- [ ] **Step 2: Upgrade `src/components/cable-breaker/CableBreakerPage.tsx` and `src/styles/cable-breaker.css`**

1. Header actions:
   - `↻ Contoh AC (100kW · 400V)` / `↻ Contoh DC (2×14A · 750V)` button (switches example matching active `systemMode`), `✕ Reset`, `📄 PDF`, `📊 Excel` (export buttons disabled when `!result.isReady`).
   - Dismissible banner when `prefill` was just applied (`"Imported from PV String Configurator: ... — semua nilai bebas Anda edit manual"`).
2. Input Panel:
   - Top mode segmented switch: **`⚡ AC System`** | **`☀️ DC PV System`**.
   - **In `AC System` mode**:
     - `Level & Phases`: `LV (≤1.5 kV)` / `MV (1–36 kV)` toggle + `3~ (Three-Phase)` / `1~ (Single-Phase)` toggle (in `MV`, lock phases to `3~`).
     - **Manual Voltage Input**:
       - Numeric `<input type="number">` with free-typing draft state (`V L-L` unit badge for `3~ LV`, `V L-N` for `1~ LV`, `kV L-L` for `MV` where user types e.g. `20` or `6.6` or `11` and `acVoltageV` stores `val * 1000`).
       - Quick-preset chips right under the input:
         - `3~ LV`: `380V`, `400V`, `415V`, `480V`, `690V`, `800V`
         - `1~ LV`: `220V`, `230V`, `240V`
         - `MV`: `6.6kV`, `11kV`, `20kV`, `33kV`
       - Smart phase toggle handler: when switching `3~` → `1~` in `LV`, if `acVoltageV >= 350`, set `acVoltageV = 230` (and updates `maxVdropTarget` untouched); when switching `1~` → `3~` in `LV`, if `acVoltageV <= 260`, set `acVoltageV = 400`.
     - `Load / Inverter Power (kW)`, `Power Factor (cos φ)` slider + numeric readout, and `Breaker Mode` toggle (`1.25× PV / Continuous` vs `1.0× General Load`).
   - **In `DC PV System` mode**:
     - `Input Method` toggle: `PV String (Isc × Np)` vs `DC Feeder (kW)`.
     - Manual `Operating Voltage Vmp (V)` numeric input + preset chips (`400V`, `600V`, `800V`, `1000V`, `1100V`, `1500V`).
     - `Protection Voltage Class`: `1000 V DC` | `1500 V DC`.
     - Either `String Isc (A)` + `Parallel Strings (Np)` + `Safety Factor` (`1.56× IEC 62548 PV` | `1.25× DC Feeder`), OR `DC Power (kW)`.
   - **Common Cable & Environment Controls**:
     - `Cable Size`: `<select>` with `Auto (Recommended — Vdrop + KHA)` + every `mm²` in `result.availableCableSizes`.
     - `Max V-Drop Target`: preset chips `1.5%`, `2.0%`, `3.0%`, `5.0%` (switching `AC` ↔ `DC` sets default `3.0%` for AC and `2.0%` for DC unless user customized).
     - `Cable Brand` (`Jembo`, `Supreme`, `KMI`), `Conductor` (`Cu`, `Al`), `Length (one-way, m)`, `Instalasi`, `Ambient Temp (°C)`.
3. Results Panel:
   - When `!result.isReady`, render clean placeholder KPI cards (`—`) and an actionable prompt (*"Masukkan daya/arus & panjang kabel, atau klik Contoh di kanan atas"*) instead of `1 A` breaker.
   - When `result.isReady`, display:
     - `Design Current` (`In` + `w/ SF`), `Recommended Cable` (with badge showing if auto-upsized for `V-Drop` or `Breaker Coord` or `Manual Override`), `Voltage Drop & Power Loss` (`%`, `V`, and `W` loss), `Recommended Protection` (`A` + `result.protectionDeviceLabel`).
     - Conditional `Recommended Transformer (Trafo)` in `AC MV` mode (showing actual `kV` voltage, not hardcoded `20 kV`).
     - `Detail Perhitungan` table displaying `result.currentFormulaText` dynamically (`√3·V_LL·cosφ`, `V_LN·cosφ`, `N_str·I_sc`, etc.).

- [ ] **Step 3: Verify lint and production build, then commit**

Run: `npm.cmd test; npm.cmd run lint; npm.cmd run build`
Expected: Zero TypeScript errors, zero ESLint errors, clean production bundle.

Commit in `C:\Users\firei\.gemini\antigravity\scratch\helio-string-react`:
`git add src/services/cableBreakerExport.ts src/components/cable-breaker/CableBreakerPage.tsx src/styles/cable-breaker.css`
`git commit -m "feat(cable-breaker-ui): manual 3-phase/DC voltage UI, preset chips & PDF/XLSX export"`

---

### Task 4: Cross-Calculator Handoff & Suite-Wide UI/UX Polish

**Files:**
- Create: `tests/handoff-and-ded.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/components/cable-tray/CableTrayPage.tsx`
- Modify: `src/components/inputs/ModuleSelector.tsx`
- Modify: `src/components/inputs/WeatherPanel.tsx`
- Modify: `src/components/inputs/ProjectManager.tsx`
- Modify: `src/components/kpi/KPIGrid.tsx`
- Modify: `src/components/viz/MPPTMap.tsx`
- Modify: `src/components/string-sizing/StringSizingPage.tsx`
- Modify: `src/components/pfc/PFCPage.tsx`
- Modify: `src/components/pdc-verify/PdcVerifyPage.tsx`
- Modify: `src/components/landing/LandingPage.tsx`
- Modify: `src/components/ded-review/DedReviewPage.tsx`
- Modify: `src/styles/theme.css`
- Modify: `src/styles/pfc.css`

**Interfaces:**
- Produces in `src/engine/handoff.ts` (pure helper functions testable under `node:test`):
  - `buildAcCablePrefill(config: AppConfig, result: CalculationResult, seq: number): CableBreakerPrefill`
  - `buildDcCablePrefill(config: AppConfig, result: CalculationResult, seq: number): CableBreakerPrefill`
  - `buildDcTrayPrefill(config: AppConfig, result: CalculationResult, seq: number): CableTrayPrefill`
  - `CableTrayPrefill`: `{ seq: number; sourceLabel: string; items: CableItem[] }`

- [ ] **Step 1: Write failing tests in `tests/handoff-and-ded.test.ts`**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calculateAll } from '../src/engine/calculations'
import { buildAcCablePrefill, buildDcCablePrefill, buildDcTrayPrefill } from '../src/engine/handoff'
import { validateImportedData } from '../src/engine/dedReviewTypes'
import { modulePresets } from '../src/presets/modules'
import { inverterPresets } from '../src/presets/inverters'

test('handoff builders map PV String Configurator state to AC 400V/800V, DC 1000V/1500V, and 2*totalStrings PV tray items', () => {
  const config = {
    site: { tempMethod: 'noct' as const, tempMin: 10, tempMax: 38, manualCellTemp: 68, irradiance: 1000, psh: 4.5, albedo: 0.2 },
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
})

test('test-import.json in repo root validates cleanly with validateImportedData', () => {
  const raw = JSON.parse(readFileSync(new URL('../test-import.json', import.meta.url), 'utf8'))
  const check = validateImportedData(raw)
  assert.equal(check.valid, true)
})
```

- [ ] **Step 2: Run `npm.cmd test` to verify `tests/handoff-and-ded.test.ts` fails**

Run: `npm.cmd test`
Expected: FAIL (`Cannot find module '../src/engine/handoff'`).

- [ ] **Step 3: Create `src/engine/handoff.ts` and wire cross-tab handoff in `App.tsx` & `CableTrayPage.tsx`**

1. Create `src/engine/handoff.ts` implementing `buildAcCablePrefill` (`800 V` when `inverter.acPwr >= 150`, else `400 V`; `breakerLoadType: 'continuous_pv'`), `buildDcCablePrefill` (`dcVoltageV = Math.round(result.operatingVmpString)`, `dcVocClass = result.vocColdString > 1000 ? 1500 : 1000`, `stringIsc = config.module.isc`, `stringCount = Math.max(...config.string.mpptStrings, 1)`, `cableLength = Math.max(1, config.cable.length)`), and `buildDcTrayPrefill` (`2 * result.totalStrings` cores matched against `CABLE_DB` `H1Z2Z2-K` entry for `config.cable.size` — falling back to `6 mm²` OD `6.1 mm` or interpolated OD if custom size — plus `1 × NYAF 1 x 16 mm²`).
2. Update `src/App.tsx`:
   - Hold `cablePrefill` and `trayPrefill` state in `App`.
   - Pass callbacks into `AppContent` and render compact handoff buttons in `AppContent` (`⚡ Size AC Cable`, `☀️ Size DC Cable`, `📐 Size DC Tray`) in the MPPT Assignment / Header action bar.
3. Update `src/components/cable-tray/CableTrayPage.tsx` to accept `{ prefill?: CableTrayPrefill }` and apply `prefill.items` + auto-pick tray + toast message whenever `prefill?.seq` increments.

- [ ] **Step 4: Apply remaining suite-wide UI & copy fixes**

1. `src/components/inputs/ModuleSelector.tsx`:
   - Add editable `β V_oc (%/°C)` (`config.module.tcVoc`) numeric input (`step="0.001"`).
   - Compute `Module Area` from `(config.layout.modHeight * config.layout.modWidth / 1_000_000).toFixed(2) m²`.
   - Wrap Greek symbols (`α`, `β`, `γ`) in `<span className="no-uppercase">` so CSS `text-transform: uppercase` never turns `α`/`γ` into `Α`/`Γ`.
2. `src/components/kpi/KPIGrid.tsx`: Change `Target: 1.0 - 1.3` → `Target: 1.0 - 1.35` and `warning` threshold from `> 1.4` → `> 1.35` so KPI card and Safety Checklist agree 100%.
3. `src/components/viz/MPPTMap.tsx`: Fix `{np * mr.ns} cells total` → `{np * mr.ns} modules total`, and also highlight `mr?.status === 'overvoltage'` alongside `'overcurrent'`.
4. `src/components/inputs/WeatherPanel.tsx` & `ProjectManager.tsx`: Change `"AI: Weather Import"` → `"Location Weather Import"` and `"AI: Project Manager"` → `"Saved Projects"`.
5. `src/components/string-sizing/StringSizingPage.tsx`:
   - Initialize `ambMin = 15`, `ambMax = 35`, `manualHot = 70`, `manualCold = 15` (typical Indonesian tropical/highland baseline instead of `0°C / 0°C`).
   - Fix table headers and cells to show: `Ns`, `Voc @ cold (≤ Max Vdc)`, `Vmp @ cold (≤ Max MPPT)`, `Vmp @ hot (≥ Min MPPT)`, `String Pmp`, `Status`.
6. `src/components/pfc/PFCPage.tsx` & `src/styles/pfc.css`:
   - Add `↻ Load Example` (`100 kW, PF 0.75 → 0.95, 400 V, 3~`) and `✕ Clear` buttons in header.
   - When `!result.isReady`, render `—` in KPI cards instead of `0.0667` / `2.5 kVAR` / `NaN`.
   - Update sidebar reference bank list to include full `STANDARD_BANK_SIZES` (`up to 600 kVAR`) and place `.pfc-err-text` cleanly below the input row so it never wraps awkwardly beside the input box.
7. `src/components/pdc-verify/PdcVerifyPage.tsx`: Render `irradiance > 0 ? `${tc.toFixed(2)}°C` : '—'` for `Est Tc`.
8. `src/components/landing/LandingPage.tsx`:
   - Add `ctaLabel` field to `ToolCard` (`Open String Configurator`, `Open Cable & Breaker`, `Open Cable Tray`, `Open PFC Calculator`, `Open Quick Check`, `Open DED Review`, `Open PDC Verify`).
   - Update `cable-breaker` and `ded-review` descriptions (`406 checklist items`, interactive status/notes + JSON & XLSX import/export).
9. `src/components/ded-review/DedReviewPage.tsx`:
   - Add hidden `<input type="file" accept=".json">` + `📥 Import JSON` button (calling `validateImportedData` → `saveImportedData` → `setImportedData`, plus `↺ Default Dataset` button when custom JSON is active).
10. `src/styles/theme.css`:
    - Add `.no-uppercase { text-transform: none; }`.
    - Make `.main-nav-inner` and `.main-nav-tabs` wrap cleanly (`flex-wrap: wrap; row-gap: 4px;`) on medium screens (`≤ 1280px`) with compact tab padding so all 8 tabs are visible and clickable at `1015px–1440px` without clipping offscreen.

- [ ] **Step 5: Run full verification (`test`, `lint`, `build`) and commit**

Run: `npm.cmd test; npm.cmd run lint; npm.cmd run build`
Expected: All unit & handoff tests PASS, zero lint errors, production Vite build succeeds.

Commit in `C:\Users\firei\.gemini\antigravity\scratch\helio-string-react`:
`git add src/ tests/`
`git commit -m "feat(suite): cross-tool handoff, DED JSON import, responsive nav & UI bugfixes"`
