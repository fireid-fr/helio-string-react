# HelioString v2.1 Upgrade & Bugfix Design Specification

- **Date:** 2026-12-25
- **Repository:** `C:\Users\firei\.gemini\antigravity\scratch\helio-string-react`
- **Live Target:** `https://fireid-fr.github.io/helio-string-react/`
- **Status:** Draft (Pending User Approval)

---

## 1. Intent & Why

**HelioString** is an integrated Solar PV Engineering Suite built in React + TypeScript for Indonesian PV engineers (referencing PUIL 2011, IEC 60364, IEC 62548, EN 50618, SPLN, and IEEE 1036).

A live audit of `https://fireid-fr.github.io/helio-string-react/` and its source code uncovered:
1. **Missing manual 3-phase voltage input** in **Cable & Breaker Sizing**: LV mode locks a slider to `220–230 V` (implicitly treating it as `V_L-N` so 3-phase is fixed around `380–398 V`) and MV mode hardcodes `20 kV`. Engineers cannot manually input standard 3-phase line-to-line (`V_L-L`) voltages such as `380 V`, `400 V`, `415 V`, `480 V`, `690 V`, or `800 V AC` (common on modern utility/C&I string inverters like Huawei SUN2000-185/330KTL and Sungrow SG250/350HX), nor custom MV voltages (`6.6 kV`, `11 kV`, `20 kV`, `33 kV`).
2. **Missing DC Cable & Protection Sizing**: The Home page advertises *"Sizing kabel DC/AC (Cu/Al)"*, yet `CableBreakerPage` only supports AC.
3. **Disconnected Calculators & No Export in Cable/Breaker**: Engineers configuring a system in **PV String Configurator** must manually re-type AC inverter power/voltage or DC string currents into **Cable & Breaker Sizing** and **Cable Tray Sizing**, and cannot export Cable & Breaker calculations to PDF/Excel.
4. **Critical Engineering & UX Bugs Across Existing Tabs**:
   - **PV String Configurator**: `runSafetyChecks` validates `Voc <= Max Vdc` against **operating hot `Voc`** (`m.vocString` at `~71°C`) instead of **cold `Voc` at `Min Ambient Temp`**, allowing dangerous cold-morning overvoltage configurations to pass; `tcVoc` is uneditable in UI; `Module Area (est.)` displays `Vmp * Imp / 1000` (`0.58 m²`) instead of actual physical area (`layout.modHeight * layout.modWidth / 1e6`); `MPPTMap` says `"cells total"` instead of `"modules total"`; KPI target `1.0 - 1.3` disagrees with checklist `1.0 - 1.35`; Greek letters `α` and `γ` turn into `Α` and `Γ` due to `text-transform: uppercase`; Weather & LocalStorage Project panels have misleading `"AI:"` prefixes.
   - **Cable & Breaker Sizing**: Zero-load (`0 kW`) recommends a `1 A` breaker and `1.5 mm²` cable with green status; `Detail Perhitungan` hardcodes `I = P / (√3·V·cosφ)` even in `1~` mode; MV mode recommends unrealistic `1–3 A` MV breakers instead of realistic MV protection minimums (e.g. MV vacuum/SF6 CB or MV fuse switch ≥ `16 A` / CT-operated protection note).
   - **String Sizing Quick Check**: Table column `V @ max MPPT` renders `vocCold` instead of `vmpCold`, and `Ns` validation ignores `vmpCold > inverter.maxVmppt` warning/check.
   - **Power Factor Correction**: Default `0` inputs render **`NaN`** for Corrected PF and `cos φ₂`; `1-phase` current reduction is omitted; sidebar bank list stops at `300 kVAR` while footer shows `600 kVAR`.
   - **PDC Verification**: Initial `G = 0, Ta = 0` shows `Est Tc = 0.21°C` before measurements are entered.
   - **Cable Tray Sizing**: Equal-area tie-breaker `a.w - b.w` recommends `50 × 100 mm` (narrow/deep) ahead of standard `100 × 50 mm` (`W ≥ H`).
   - **Global UI / Home**: Top `.main-nav` overflows horizontally on ~1024px viewports hiding tabs; Home page card buttons use `Open {firstWord}` causing duplicate `"Open Cable"` labels on *Cable & Breaker* and *Cable Tray*; DED QC Review card says `403` items with PDF text upload whereas the tab is a `406`-item preloaded Cleo Bojonegoro interactive audit (+ JSON import capability can be exposed or description aligned).

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Manual 3-Phase (`V_L-L`) & 1-Phase (`V_L-N`) Voltage Input in Cable & Breaker Sizing**:
   - Provide a free numeric input for system voltage in both LV and MV AC modes, paired with one-click quick-preset chips (`380`, `400`, `415`, `480`, `690`, `800 V` for `3~ LV`; `220`, `230`, `240 V` for `1~ LV`; `6.6`, `11`, `20`, `33 kV` for `MV`).
   - Explicitly label voltage reference (`V_L-L` for 3-phase, `V_L-N` for 1-phase) and use exact standard formulas (`I = P / (√3 · V_LL · cosφ)` for `3~`, `I = P / (V_LN · cosφ)` for `1~`, `ΔV% = ΔV / V_nominal × 100%`).
2. **Add DC Cable & Fuse/MCB Sizing Mode** in `CableBreakerPage`:
   - Toggle between **`AC System`** and **`DC PV System`** (`EN 50618 / H1Z2Z2-K 1.5 kV DC` & `XLPE 0.6/1 kV DC`).
   - Support DC sizing by either **String Current (`Isc` / `Imp` × `N_strings`)** or **DC Power & Voltage (`P_dc`, `V_mp`)**, applying IEC 62548 / PUIL DC continuous/irradiance factor (`1.25 × 1.25 = 1.56 × Isc` for PV string/array cables, or `1.25 × I_design`), 2-wire loop voltage drop (`ΔV = 2 × I × L × R_dc / (1000 × n)`), DC V-drop threshold (`≤ 1.5%` optimal, `> 2.0%` warning, `> 3.0%` overload), and **gPV DC Fuse / DC MCCB** rating recommendation (`1000 V / 1500 V DC`).
3. **Export PDF & Excel for Cable & Breaker Sizing**:
   - Reuse existing `jspdf` and `xlsx` packages (zero new dependencies) to export a clean engineering calculation sheet (`.pdf` and `.xlsx`) covering inputs, derating factors, ampacity, voltage drop, and protection sizing.
4. **One-Click Cross-Calculator Handoff from PV String Configurator**:
   - Add action buttons in **PV String Configurator** to send:
     - **AC Inverter Output → Cable & Breaker Sizing** (AC mode, `3~`, `powerKw = inverter.acPwr`, `voltage = 800 V` for `≥ 150 kW` utility inverters or `400 V` default C&I, `cosPhi = 0.95`, editable immediately).
     - **DC String / Array → Cable & Breaker Sizing** (DC mode, prefilled with worst-case MPPT/string `Vmp`, `Voc_cold`, `Imp`, `Isc`, `strings`, and configured DC `cableLength`).
     - **PV DC Cables → Cable Tray Sizing** (prefills tray cable list with `2 × totalStrings` cores of selected PV cable size `H1Z2Z2-K` + `1 × NYAF 16 mm²` PE conductor and switches to Cable Tray tab).
5. **Fix All Identified Calculation & UI Bugs Across the Suite**.

### Non-Goals
- Adding external backend servers, databases, or new npm dependencies.
- Building a client-side PDF OCR parser for `DED QC Review` (instead, align Home card copy with the actual `406`-item interactive checklist + JSON import/export workflow, and add JSON import button if missing so custom audit JSONs like `test-import.json` work smoothly).

### Anti-Goals
- **Do not lock standalone calculators to PV String Configurator state**: Engineers must still be able to open *Cable & Breaker* or *Cable Tray* directly and type arbitrary standalone numbers without hidden overrides.
- **Do not regress existing TypeScript strictness or Vite production build (`npm run build`)**.

---

## 3. Constraints

- **Quota-Safe Incremental Execution**: User requested stopping if their account quota drops to 5%. Because the agent cannot read the host account quota percentage directly, work must be structured into clean, self-contained tasks committed incrementally so the repo stays buildable and deployable at every checkpoint.
- **Tech Stack**: React 19, TypeScript ~6.0, Vite 8, vanilla CSS modules/stylesheets (`src/styles/*.css`), `jspdf`, `xlsx`. No router library; top-level navigation lives in `src/App.tsx`.

---

## 4. Approaches Considered & Selected

### Approach 1: Unified AC/DC Engine + Lightweight Prop Handoff *(Selected by User)*
- Extend `cableBreakerCalc.ts` and `cableBreakerData.ts` to support `systemMode: 'ac' | 'dc'`, explicit manual `voltageV` (`V_L-L` for 3-phase AC, `V_L-N` for 1-phase AC, `V_mp` / `V_oc` for DC), and quick-preset voltage chips.
- Pass optional `initialPrefill` / `onSendToCable` / `onSendToTray` callbacks via `App.tsx` using a versioned handoff payload (`{ seq: number, ... }`) so `CableBreakerPage` and `CableTrayPage` apply incoming handoffs when triggered, while keeping local `useState` freely editable afterward.
- **Why chosen:** Preserves standalone calculator ergonomics, requires zero new dependencies, touches minimal files, and uses token quota efficiently.

### Approach 2: Global Shared React Context Across All 7 Tools + Split AC/DC Engines *(Rejected)*
- Hoist `AppProvider` across every page and bind all inputs to one global project object.
- **Why rejected:** Hurts standalone calculator usability (editing voltage/power in Cable Sizing mutates or conflicts with PV String state) and requires heavy refactoring across unrelated pages.

---

## 5. Detailed Technical Design (Decided How)

### 5.1 Cable & Breaker Sizing (`src/engine/cableBreakerData.ts`, `src/engine/cableBreakerCalc.ts`, `src/components/cable-breaker/CableBreakerPage.tsx`)

1. **System Mode & Voltage Model (`CableBreakerInput`)**:
   - `systemMode: 'ac' | 'dc'` (default `'ac'`).
   - **When `systemMode === 'ac'`**:
     - `voltageOption: 'lv' | 'mv'` (LV: `100–1500 V AC`, MV: `1000–50000 V AC`, stored in `acVoltageV: number`).
     - `phases: 3 | 1` (in MV mode, lock or default to `3~` with clear note; if user switches `1~` ↔ `3~` in LV while on a default preset like `220/230 V` ↔ `380/400 V`, auto-switch default voltage sensibly: `3~ LV` defaults to `400 V` L-L; `1~ LV` defaults to `230 V` L-N; `MV` defaults to `20000 V` L-L, while always allowing manual numeric entry!).
     - **Manual Voltage Input UI**:
       - Numeric `<input type="number">` with draft-string handling (allowing smooth backspacing/typing, clamped on blur to `100–1500 V` for LV or `1000–150000 V` for MV) and explicit unit badge (`V L-L` when `3~`, `V L-N` when `1~`).
       - Quick-preset buttons right below the numeric input:
         - `3~ LV`: `380 V`, `400 V`, `415 V`, `480 V`, `690 V`, `800 V`
         - `1~ LV`: `220 V`, `230 V`, `240 V`
         - `MV` (input displayed in `kV` or `V` — builder call: input in **`V` with `kV` helper or `kV` in MV and `V` in LV** -> settled cleanly: in `LV` input is in **`V`** e.g. `400`, in `MV` input is in **`kV`** e.g. `20` converted to `20000 V`, with presets `6.6 kV`, `11 kV`, `20 kV`, `33 kV` so engineers can type `20` or `11` or `6.6` naturally!).
     - **AC Current & Voltage Drop Formulas**:
       - `3~` (both LV and MV, since voltage is now explicitly `V_L-L`):
         `I_n = (P_kW × 1000) / (√3 × V_LL × cosφ)`
         `ΔV = √3 × I_n × (L / 1000) × (R_ac · cosφ + X · sinφ) / n`
         `ΔV% = (ΔV / V_LL) × 100`
       - `1~` (voltage is `V_L-N`):
         `I_n = (P_kW × 1000) / (V_LN × cosφ)`
         `ΔV = 2 × I_n × (L / 1000) × (R_ac · cosφ + X · sinφ) / n`
         `ΔV% = (ΔV / V_LN) × 100`
       - `Detail Perhitungan` dynamically displays the exact formula matching `3~`, `1~`, or `DC`.
       - **MV Breaker Minimum**: Standard MV switchgear circuit breakers (VCB/SF6) start at `400 A` / `630 A` (with CT/relay trip setting matching `I_n`) or MV Load Break Switch + MV HRC Fuse (`6.3 A`, `10 A`, `16 A`, `25 A`, `40 A`, `63 A`, `100 A`, `125 A`, `160 A`, `200 A`). When `isMv`, size MV protection using standard MV fuse/trip ratings (`min 6.3 A` up to `630 A+`) and clearly label it `MV Fuse / Relay Trip Setting (VCB 630A frame)` so it never outputs an unrealistic `1 A` or `2 A` MCB.
       - **AC Breaker Sizing Mode *(Builder's Call)***: Provide a `breakerLoadType: 'continuous_pv' | 'general'` toggle (`1.25× Continuous / PV` vs `1.0× General Load`). Continuous PV inverter output sizes breaker `In_breaker >= 1.25 × I_n` (preventing thermal nuisance tripping at peak noon irradiance, auto-selected when handed off from *PV String Configurator*); general load sizes `In_breaker >= 1.0 × I_n`.

   - **Cable Selection Coordination & Manual Override *(Builder's Call)***:
     - Add `cableSizeOverride: 'auto' | number` (`Auto (Recommended)` or manual `mm²` dropdown + optional `parallelOverride: 'auto' | number`).
     - In `Auto` mode, select the smallest `(n, mm²)` pair satisfying **all three** IEC 60364-4-43 / RFP criteria:
       1. Derated ampacity `Iz_total >= I_design_SF`
       2. Protection coordination `Iz_total >= In_breaker` (for LV/DC direct overcurrent protection so the breaker protects the cable)
       3. Voltage drop target `ΔV% <= maxVdropTarget` (default `3.0%` for AC, `2.0%` for DC; user-adjustable `1.5% / 2.0% / 3.0% / 5.0%`), falling back to largest size + warning if run is too long.
     - Minimum PV DC cable size in `Auto` mode is **`4 mm²`** (matching `dedReviewData.ts` RFP §D.6 `"Panjang DC 0-240m min 4mm"` and `LandingPage.tsx`), while `2.5 mm²` remains selectable via manual override.

   - **When `systemMode === 'dc'`**:
     - `dcInputMode: 'isc' | 'power'` (default `'isc'` for PV string/combiner sizing, or `'power'` for DC feeder).
     - Inputs:
       - `dcVoltageV`: Nominal/operating DC voltage `V_mp` (manual numeric input + quick presets `400 V`, `600 V`, `800 V`, `1000 V`, `1100 V`, `1500 V`), plus optional `dcMaxVocV` class (`1000 V DC` vs `1500 V DC`) for protection voltage rating.
       - If `'isc'`: `stringIsc` (A per string), `stringCount` (`N_p`, default `1`). Operating/short-circuit reference: per IEC 62548 / NEC 690.8, `I_design = stringIsc × stringCount`, and continuous PV safety factor `SF = 1.56` (`1.25 × 1.25`) for PV cable & gPV fuse sizing (with toggle `1.56× (PV IEC 62548)` vs `1.25× (DC Feeder)`).
       - If `'power'`: `powerKw` (DC kW) → `I_design = (powerKw × 1000) / dcVoltageV`, `SF = 1.25`.
     - DC Cable Table (`pvDcCableRatings` in `cableBreakerData.ts`) *(Builder's Call)*:
       - For Copper (`Cu`): `EN 50618 (H1Z2Z2-K 1.5 kV DC)` tinned copper base ratings at `60°C` ambient (`Table A.3`: `4 mm² = 55 A`, `6 mm² = 70 A`, `10 mm² = 98 A`, etc.) paired strictly with **`EN 50618 Table A.4` ambient derating** (where `60°C = 1.00`, `40°C = 1.15` capped at `90°C` terminal rating / IEC 60364-5-52 `90°C XLPE @ 30°C` conservative terminal-limited mode — we use **IEC 60364-5-52 `90°C XLPE @ 30°C` conservative terminal-safe ampacity** e.g. `4 mm² = 44 A`, `6 mm² = 57 A`, `10 mm² = 79 A` with `tempDeratingXLPE` `@ 30°C = 1.00` so MC4/breaker `90°C` terminals are never overheated and `Cu`/`Al` share a consistent `30°C` reference temperature!).
       - For Aluminium (`Al`): `XLPE 0.6/1 kV (1.5 kV DC)` feeder ratings (`≥ 16 mm²`) using `tempDeratingXLPE` (`@ 30°C = 1.00`).
     - DC Voltage Drop:
       - `R_dc` at `90°C` operating temp (or ambient-adjusted): `ΔV = 2 × I_design × (L / 1000) × R_dc / n`, `ΔV% = (ΔV / dcVoltageV) × 100`.
       - Thresholds: `≤ 1.5%` OK (ideal PV DC), `1.5–3.0%` Warning, `> 3.0%` Overload/Fail.
     - DC Protection Recommendation:
       - For `stringCount <= 2` and single string (`I_sf <= 32 A`): gPV inline string fuse / DC MCB (`10, 12, 15, 16, 20, 25, 30, 32 A` at `1000V / 1500V DC`) with note when `N_p <= 2` that inline string fusing is optional unless backfeed exceeds module reverse current rating.
       - For combiner/array (`> 32 A`): DC MCCB (`40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600 A`).

   - **Zero-Input Guard**:
     - When calculated `designCurrent <= 0` or `cableLength <= 0`, show clean empty/ready state (`—`) on result cards instead of recommending `1 A` breaker and `1.5 mm²` cable, AND provide reasonable default example values or a `"Load Example"` quick button (`50 kW · 400 V 3~ · 50 m` for AC; `13.8 A Isc · 2 str · 680 V · 45 m` for DC) so the calculator is immediately demonstrative yet clean when cleared.

2. **PDF & Excel Export (`src/services/cableBreakerExport.ts`)**:
   - `exportCableBreakerPDF(input, result)` using `jsPDF` (matching `src/services/pdfExport.ts` dark/accent header styling) and `exportCableBreakerXLSX(input, result)` using `XLSX.utils.aoa_to_sheet` + `XLSX.writeFile`.
   - Export buttons (`📄 Export PDF`, `📊 Export Excel`) in `CableBreakerPage` header (disabled when `designCurrent <= 0`).

### 5.2 Cross-Calculator Handoff (`src/App.tsx`, `CableBreakerPage.tsx`, `CableTrayPage.tsx`)

1. Define `CableBreakerPrefill` and `CableTrayPrefill` interfaces with a `seq: number` counter in `App.tsx`.
2. In **PV String Configurator** (`AppContent` header / MPPT summary action bar), add a compact **"Quick Handoff"** action group:
   - `⚡ Size AC Cable` → navigates to `cable-breaker` with `{ systemMode: 'ac', voltageOption: 'lv', phases: 3, acVoltageV: config.inverter.acPwr >= 150 ? 800 : 400, powerKw: config.inverter.acPwr, cosPhi: 0.95, cableLength: 30 }`.
   - `☀️ Size DC Cable` → navigates to `cable-breaker` with `{ systemMode: 'dc', dcInputMode: 'isc', dcVoltageV: Math.round(result.operatingVmpString), dcVocColdV: Math.round(result.vocColdString), stringIsc: config.module.isc, stringCount: Math.max(...config.string.mpptStrings, 1), cableLength: config.cable.length }`.
   - `📐 Size DC Cable Tray` → navigates to `cable-tray` with PV DC cables (`2 × result.totalStrings` runs of `PV H1Z2Z2-K 1 x {4|6|10} mm²` matching `config.cable.size` + `1 × NYAF 1 x 16 mm²` grounding) and shows a toast banner confirming import from PV String Configurator.

### 5.3 Suite-Wide Bugfixes & Polish

1. **PV String Configurator**:
   - `src/engine/calculations.ts` & `src/engine/types.ts`:
     - Add `vocColdString` and `vmpColdString` to `MpptResult` (`vocModCold * ns`, `vmpModCold * ns`).
     - In `runSafetyChecks`, check `vocMax` against each MPPT's **`vocColdString`** (`<= inv.maxVdc`) and check `vmpMax` against each MPPT's **`vmpColdString`** (`<= inv.maxVmppt`), while `vmpMin` checks hot operating `vmpString` (`>= inv.minVmppt`). Also flag cold `vocColdString > inv.maxVdc` in `calculateMpptResults`.
   - `src/components/kpi/KPIGrid.tsx`: Align DC/AC target label to `Target: 1.0 - 1.35` and warning threshold `> 1.35` to match `runSafetyChecks`.
   - `src/components/inputs/ModuleSelector.tsx`:
     - Add editable **`β V_oc (%/°C)`** (`tcVoc`) numeric input field in the module grid!
     - Fix footer `Module Area` to compute from `config.layout.modHeight * config.layout.modWidth / 1_000_000` (`m²`).
   - `src/components/viz/MPPTMap.tsx`: Change `"cells total"` → `"modules total"`.
   - `src/styles/theme.css`: Prevent `text-transform: uppercase` from uppercasing Greek symbols (`α`, `β`, `γ`), and update `.main-nav-inner` / `.main-nav-tabs` to wrap cleanly or show subtle compact spacing/scroll indicators without clipping tabs unreachably at `1024px`.
   - `src/components/inputs/WeatherPanel.tsx` & `ProjectManager.tsx`: Replace misleading `"AI: Weather Import"` / `"AI: Project Manager"` labels with `"Location Weather Import"` and `"Saved Projects"`.

2. **String Sizing Quick Check** (`src/engine/stringSizingCalc.ts`, `src/components/string-sizing/StringSizingPage.tsx`):
   - Set realistic default temperatures (`ambMin = 15` or `10°C`, `ambMax = 35°C`, `manualHot = 70°C`, `manualCold = 10°C`) instead of `0°C / 0°C` while still allowing user clearing/editing.
   - Add `okVmpMax: vmpCold <= inv.maxVmppt` (soft warning or MPPT ceiling check) and fix the table columns to clearly display `Voc @ cold (≤ Max Vdc)`, `Vmp @ cold (≤ Max MPPT)`, and `Vmp @ hot (≥ Min MPPT)`.

3. **Power Factor Correction** (`src/engine/pfcCalc.ts`, `src/components/pfc/PFCPage.tsx`):
   - Guard `powerKw <= 0 || currentPF <= 0 || targetPF <= 0`: return `actualCorrectedPF = 0`, `multiplier = 0`, `requiredKvar = 0`, `selectedBankKvar = 0` with zero `NaN` anywhere, and display `—` in KPI cards until valid inputs are provided (plus a `"↻ Load Example"` button e.g. `100 kW, PF 0.75 → 0.95, 400 V 3~`).
   - Support `1-phase` current reduction calculation (`I = P / (V × PF)`) in addition to `3-phase`.
   - Align sidebar standard bank sizes reference with footer (`up to 600 kVAR`) and fix validation message layout wrapping.

4. **PDC Verification** (`src/components/pdc-verify/PdcVerifyPage.tsx`):
   - Show `—` for `Est Tc` when `irradiance <= 0` instead of `0.21°C`.

5. **Cable Tray Sizing** (`src/engine/cableTrayData.ts`):
   - Update `getRecommendedTrays` sort tie-breaker so standard wide trays (`w >= h`, e.g. `100 × 50 mm`) rank ahead of narrow tall trays (`50 × 100 mm`) of equal area.

6. **Home Landing Page & DED Review** (`src/components/landing/LandingPage.tsx`, `src/components/ded-review/DedReviewPage.tsx`):
   - Add explicit `ctaLabel` per tool card (`Open String Configurator`, `Open Cable & Breaker`, `Open Cable Tray`, `Open PFC Calculator`, `Open Quick Check`, `Open DED Review`, `Open PDC Verify`) eliminating duplicate `"Open Cable"`.
   - Update DED QC Review card item count (`406 checklist items`) and ensure JSON import button is available in `DedReviewPage` so external audit JSONs (`test-import.json`) can be loaded in the browser.

---

## 6. Left to the Builder

- Exact CSS class names and visual spacing of the voltage preset chips, AC/DC mode toggle, and handoff toolbar buttons, matching the existing dark solar glassmorphism theme (`--accent-solar`, `--accent-cyan`, `--bg-card`).
- Exact PDF table column widths and XLSX sheet formatting in `cableBreakerExport.ts`.
- Unit/verification script structure to test calculation edge cases (`3~ 400V`, `3~ 800V`, `1~ 230V`, `MV 20kV`, `DC 1500V`, cold `Voc` failure detection, `PFC` zero-input guard) alongside `npm run build` and `npm run lint`.
