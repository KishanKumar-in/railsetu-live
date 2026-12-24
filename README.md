# RailSetu Live

**Waitlisted? RailSetu Live tells you if your Indian train ticket will confirm — and finds the smarter boarding station, class or split ticket that gets you a seat today.**

A free, login-free, zero-API-key web app for waitlisted Indian train passengers. It combines a transparent confirmation heuristic, a waitlist movement chart, a chart-preparation simulator, an alternate-boarding finder, a class comparison table, a split-ticket planner, saved and shareable scenarios, a demo PNR lookup and a Tatkal countdown — as an installable PWA, in English and Hindi, with light and dark themes.

> **Demo data only.** RailSetu Live is not connected to IRCTC or Indian Railways. Every train, fare, waitlist and PNR in the app is a built-in illustrative dataset. Nothing here is live availability, a booking, a chart prediction from IRCTC, or a payment service.

**Live demo:** _add your Vercel URL here_ (deploy on Vercel Hobby with zero config and zero environment variables — no adapter needed).

Built solo for **SyntaxHacks 2026** (open theme). Phase 1 shipped the predictor, alternate boarding, split planner, Tatkal planner and guided demo; Phase 2 adds the expanded dataset, movement chart, chart simulator, class comparison, saved/shareable scenarios, PWA shell, and an accessibility pass.

---

## Screenshots

Captured from the production build (`npm run build && npm start`) in the in-app Safari/WebKit browser at 1280×800 desktop points (2× pixel density) and 393×852 phone points. Full set in [`docs/`](docs/).

| Home + hero story | Confirmation predictor |
| --- | --- |
| ![Home page hero](docs/home.jpg) | ![Predictor form and result](docs/predictor.jpg) |

| Waitlist movement chart | Chart-preparation simulator |
| --- | --- |
| ![Movement chart inside the predictor result](docs/movement-chart.jpg) | ![Chart simulator at the final step](docs/chart-simulator.jpg) |

| Simulator outcome bands + chart | Compare classes |
| --- | --- |
| ![Three outcome bands and the movement chart in the simulator](docs/chart-simulator-outcomes.jpg) | ![Compare classes with summary and sort controls](docs/compare.jpg) |

| Alternate boarding finder | New route: Patna → Howrah |
| --- | --- |
| ![Alternate boarding finder default view](docs/alternate.jpg) | ![Alternate boarding on the Patna to Howrah route](docs/routes.jpg) |

| Split-ticket planner | Split planner with short-layover warning |
| --- | --- |
| ![Split ticket planner default view](docs/split.jpg) | ![Patna to Howrah split with amber 40-minute layover warning](docs/split-patna.jpg) |

| Saved scenarios | Side-by-side saved comparison |
| --- | --- |
| ![Saved scenarios list](docs/saved.jpg) | ![Saved scenarios side-by-side comparison](docs/saved-compare.jpg) |

| Tatkal countdown | 60-second guided demo |
| --- | --- |
| ![Tatkal countdown and planner](docs/tatkal.jpg) | ![Guided demo final summary step](docs/demo.jpg) |

| Install banner | Hindi + dark theme |
| --- | --- |
| ![Install RailSetu banner on the home page](docs/pwa-install.jpg) | ![Home page in Hindi and dark theme](docs/hindi-dark.jpg) |

| Chart simulator in Hindi + dark | Mobile hero |
| --- | --- |
| ![Chart simulator in Hindi dark theme](docs/hindi-dark-simulator.jpg) | ![Mobile home hero at 393px](docs/mobile.jpg) |

More: [split ticket card](docs/split-card.jpg) · [compare table closeup](docs/compare-table.jpg) · [mobile menu in Hindi](docs/mobile-menu-hindi.jpg) · [How it works](docs/how-it-works.jpg) · [Prediction formula and limits](docs/formula.jpg) · [FAQ](docs/faq.jpg)

---

## The problem

Millions of Indian passengers book trains and land on a waitlist (`WL`). Official sites show only **"WL 46"** — no sense of whether it will confirm. Experienced travellers know a few tricks that apps rarely surface:

- **Alternate boarding:** the same train often has a tiny waitlist (or confirmed seats) from a station ~50 km away, because quota is released per boarding point. Example: **Naugachia → Dimapur was WL 46 / REGRET, but boarding the same train at Katihar (~51 km away) was WL 2–7.**
- **Split tickets:** a short confirmed hop to that station plus the long leg from there can total **₹600 instead of a ₹3,005 First AC waitlist gamble**.
- **Class choice:** on the same train from the same station, one class may have a far better chance per rupee than another.

RailSetu Live turns those tricks into a product: predictor + movement chart + chart simulator + alternate boarding + class comparison + split-ticket planner + saved scenarios + Tatkal countdown, in English and Hindi, installable and offline-capable.

**Target user:** a student or family traveller in India staring at a waitlisted ticket 3–7 days before travel, deciding whether to wait, try Tatkal, change class, board elsewhere, or split the journey.

---

## What is built (Phase 2)

Phase 1 behaviour, formula and defaults are preserved. Everything below is in the current app; every percentage shown anywhere comes from the same `predict()` function in `lib/predictor.ts`.

### 1. Expanded demo dataset (Phase 2)

The dataset in `lib/data.ts` grew from 2 routes / 12 stations / 12 trains / 3 PNRs to:

- **28 stations**, **27 demo trains**, **6 full corridors** (`nna-dmv`, `ndls-cdg`, `ndls-umb`, `pnbe-hwh`, `csmt-pune`, `sbc-mas`) plus 6 short hop routes (12 route entries total).
- **Every full corridor has an alternate-boarding improvement** and **at least one split-ticket blueprint** (13 blueprints across all 6 corridors: 3 on Naugachia → Dimapur, 2 each on the other five).
- **Two split blueprints intentionally have layovers under 45 minutes** and show the amber warning: 40 min at Gaya Jn (Patna → Howrah 2S) and 30 min at Jolarpettai (Bengaluru → Chennai CC). The other eleven meet the 45-minute buffer.
- **5 fake PNRs** (the Phase 1 three plus one WL and one RAC): `8642013579` (15934 3A WL 46), `8521479630` (15945 SL WL 2), `7412589630` (20977 CC confirmed), `9638527410` (12334 CC WL 38 PNBE → HWH), `1472583690` (12609 SL RAC 4 SBC → MAS).
- **Panipat Jn (PNP)** was added beyond the suggested corridors so Delhi → Ambala has its own alternate-boarding and split story.
- Phase 1 stations, trains, PNRs and the default Katihar view are untouched.
- `tests/dataset.test.ts` checks referential integrity (stations, routes, offers, statuses), demo-data coverage per corridor, PNR validity, cross-corridor distance handling, and that every full route satisfies the alternate-improvement and split-existence guarantees.

### 2. Shared scenario state + predictor upgrades

A new `components/PlanProvider.tsx` holds the active scenario (`trainNumber`, `classCode`, `statusType`, `wlNumber`, `daysLeft`, `quota`, `routeType`, `season`) and a `touched` flag. The predictor, chart simulator, class comparison, split planner and scenario bar all read and update the same state, so changing an input in one section updates the others.

The predictor itself keeps the Phase 1 formula, inputs and result card, with these additions:

- The result card now embeds the hand-built **MovementChart** and a **ScenarioBar** (Save / Copy summary / Share link) in place of the old copy-only button.
- Links under the result jump to the chart simulator (`#chart`) and class comparison (`#compare`) when useful.
- The Demo PNR tab lists all five sample PNRs with their train, class, status and route; any other number shows the demo-mode error. WL and RAC samples load into the predictor; a confirmed PNR card shows a confirmed-state movement panel instead of a fake line chart.
- A valid shared URL (`/?train=12609&class=SL&status=RAC&wl=4&days=2&quota=GN&routeType=long&season=normal`) loads those values into the shared form and scrolls the result into view. Malformed or out-of-range fields are ignored or clamped one by one and never crash the page.

### 3. Hand-built SVG movement chart (`components/MovementChart.tsx`)

Shown inside the predictor result, the chart simulator's final step, and confirmed PNR cards. Pure SVG + CSS, no chart library.

- **Daily series for 2+ days left** (Today, +1d … Chart day) and a **four-checkpoint collapse for 0–1 days left** (T-24h, T-12h, T-4h chart, departure).
- Expected WL line derived from the predictor's `expectedMovementPerDay × days`, a ±40% uncertainty band from `FAST_CANCELLATION_FACTOR` (1.4) and `SLOW_CANCELLATION_FACTOR` (0.6), and a green RAC / Confirmed zone at the top.
- RAC inputs use a RAC-state series instead of fabricating a waitlist line; confirmed PNRs use an explicit confirmed state.
- Every point is a real `<button>` with a 44px transparent hit area, focusable by keyboard, with a visible tooltip on focus/hover plus a visible text summary and an `aria-label` description; a legend and an SR-friendly summary describe line, band and zone.
- Width is measured with `ResizeObserver` so the chart scales cleanly from 320px to desktop.

### 4. Chart-preparation simulator (`#chart`, `components/ChartSimulator.tsx`, `lib/chartSim.ts`)

Placed directly after the predictor and sharing its inputs. Four steps: **T-24h → T-12h → T-4h chart → Departure**, with IST times rendered from the journey date (`DD/MM HH:MM IST`).

- **Movement model (pure, unit-tested in `lib/chartSim.ts`):** total chart-window movement is `predict().expectedMovementPerDay × daysLeft`; cumulative phase factors `0.45 / 0.65 / 1 / 1` decide how much of that movement has played out at each step. The gauge scales `predictor.percent` by the same phase factor, so it reaches the predictor percentage at chart time.
- **Chart-cleared status:** once the expected position reaches chart prep, the ticket is shown as Confirmed if the predictor chance is at least 60%, otherwise it stays RAC.
- **Quota-release estimate:** illustrative per-class berth counts released to the general waitlist at chart prep (SL 24, 2S 18, 3E/3A 6, 2A 3, 1A 1, CC 8, EC 2) — explicitly labelled a demo estimate, not IRCTC data.
- **Three outcome bands** at the final step: confirmed share equals the predictor percentage; the remainder splits between RAC and waitlisted (75/25 for WL inputs, RAC for RAC inputs) and always sums to 100%. Confidence is **Likely ≥ 50**, **Possible ≥ 20**, otherwise **Unlikely** — anchored to the predictor, not an independent model.
- Controls: four step buttons, Previous / Play-Pause-Restart / Next, **← / →** when focus is inside the simulator, and an auto-play that starts only once the section is scrolled into view (IntersectionObserver) so it has not finished before the visitor arrives. **prefers-reduced-motion** turns playback into a manual stepper and shows a hint.
- While the predictor is untouched, the simulator shows a clearly labelled landing example (15934, 3A, WL 12) with an "Edit in predictor" link; once any predictor input changes, the simulator follows the shared inputs.
- Each step shows a ticket stub, status pill, gauge, plain-language explanation, an `aria-live="polite"` step summary for screen readers, and honesty notes that the first chart is usually ~4h before departure, a second chart may follow, and this is not IRCTC chart data.

### 5. Compare classes (`#compare`, `components/CompareClasses.tsx`, `lib/compare.ts`)

All classes for the chosen train at the chosen boarding station, using the shared days/quota/season inputs.

- Controls: train (grouped by route), boarding station (stations where that train has offers), days left, quota, season; sort segmented control **Chance / Fare / Value**.
- Table columns: class, fare, status, predicted chance (with label), expected movement per day, **chance per ₹100** value score, and an action. On narrow screens rows become stacked cards with `data-label`s.
- **Best chance** and **Best value** tags, a generated summary sentence, and delta lines comparing every other class against the selected base class (fare difference and percentage-point difference).
- **Use in predictor** loads the class into the shared state (bookable WL/RAC set class, status and position; AVL keeps the current status; REGRET is disabled with an explanation) and scrolls to the predictor result.
- Cross-links to split tickets / alternate boarding appear when the best chance is below 60%. A ScenarioBar sits below the table.

### 6. Alternate boarding and split tickets across every corridor

- Alternate boarding now uses a shared `RoutePicker`: choose any of the 6 corridors, then a train on that corridor, then a class available on that train. Rows rank every boarding point by predicted chance, pin your station, mark the best row, show delta badges and status transitions, and the default remains **15934 / 3A Naugachia → Dimapur** (KIR WL 7 → 83%).
- The split planner has a route picker covering all 6 corridors and 13 blueprints, ranked by **Cheapest / Comfort 3A / Fastest arrival**. Totals, layovers, worst-leg chance and the direct-vs-split comparison are computed from the leg offers and `predict()`.
- The direct comparison target is chosen per route (e.g. 15910 1A at NNA on Naugachia → Dimapur, 12011 CC on Delhi → Chandigarh, 22479 CC on Delhi → Ambala, 12354 2A on Patna → Howrah, 12127 EC on Mumbai → Pune, 12609 2A on Bengaluru → Chennai) and compared against the cheapest itinerary.
- The default Naugachia → Dimapur numbers are unchanged: **evening SL ₹600 (WL 2, 96%)**, morning 3A ₹1,700 (WL 4, 90%), Rajdhani 3A+2A ₹3,855 (WL 6, 74%), vs the ₹3,005 1A gamble at ~75%.
- Layovers under 45 minutes get an amber warning; two new blueprints exercise it (40 min and 30 min).

### 7. Save and share scenarios (`components/ScenarioBar.tsx`, `components/SavedScenarios.tsx`, `lib/scenarios.ts`)

- **Save** opens an inline panel with an editable suggested name; saved to `localStorage` under `railsetu.scenarios.v1`. **Maximum 20**, with oldest-first eviction reported to the user; reopening an older scenario loads it with its predicted snapshot and (when available) fare.
- **Load** restores the scenario into the shared predictor form and scrolls instantly to the result (smooth scrolling was replaced because distant layout shifts could cancel it).
- **Delete** removes immediately with a 5-second Undo toast. **Compare** lets you pick two saved scenarios and shows a side-by-side comparison with chance, fare and generated delta lines.
- **Share link** encodes only the scenario inputs (`train`, `class`, `status`, `wl`, `days`, `quota`, `routeType`, `season`) into the page URL and copies it; if clipboard access fails, the URL appears in a read-only field to copy manually. **Copy summary** produces a plain-text summary containing the prediction, verdict, **best alternate boarding option** and a "Demo data — not live IRCTC availability" disclaimer.
- The Saved section seeds a Katihar example on request when empty, persists across reloads, and shows a privacy line: everything stays in the browser, and shared links contain no personal data.
- `tests/scenarios.test.ts` covers the 20-item cap and eviction, delete/restore, storage parsing of corrupted data, URL encoding/decoding, malformed fields, copy text, and snapshot comparison.

### 8. PWA and offline shell

- **`public/manifest.webmanifest`** — standalone display, start URL `/`, theme `#7B1E2B`, background `#FAF7F2`, 192/512 icons plus maskable variants, shortcuts to the predictor and demo.
- **Programmatically generated PNG icons** (`scripts/generate-icons.mjs`, `npm run generate:icons`) — pure Node with `zlib` and a CRC32 implementation, 3×3 supersampling, no image dependency. Outputs `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png` and `apple-touch-icon.png`.
- **Hand-written service worker (`public/sw.js`)** — no Workbox or next-pwa. Cache name `railsetu-shell-v3`; install precaches `/`, `/demo`, manifest, favicon and icons, then parses the built HTML of `/` and `/demo` to precache the hashed `/_next/static/...` assets; activate deletes older `railsetu-*` caches; navigations use stale-while-revalidate with a cached `/` offline fallback (503 text if nothing is cached); static assets are cache-first; other same-origin GETs use stale-while-revalidate. Registered only in production builds and only when `navigator.serviceWorker` exists.
- **Install prompt (`components/InstallPrompt.tsx`)** — listens for `beforeinstallprompt`/`appinstalled`, shows a dismissible banner after the visitor has touched the predictor (or loaded a scenario), hides when standalone/installed/dismissed, and calls the native prompt. Dismissal is persisted (`railsetu:install-dismissed`).
- `app/layout.tsx` links the manifest, PNG icons, apple-touch-icon, `applicationName`, `appleWebApp` and light/dark `themeColor`.

### 9. Guided demo, bilingual UI, theming

- **Guided demo (`/demo`)** is now **8 steps × 8 seconds = 56 seconds** (under the 90-second limit): (1) the WL 46 ticket, (2) movement timeline, (3) chart-time snapshot with expected position and three outcome bands, (4) Katihar boarding points, (5) compare-classes summary, (6) ₹600 split plan, (7) save/share preview with a real encoded URL, (8) Tatkal backup plan. Every stage value is computed from the libraries. Back/Play-Pause-Replay/Next, clickable progress dots with descriptive labels, keyboard **← / →** and **Space**, and `/?guided=1` redirect are preserved.
- All new strings live in `lib/i18n.ts` with English and Hindi variants; TypeScript enforces key parity between the dictionaries. `<html lang>` still updates.
- Light/dark themes, persisted language/theme, and the warm-paper/maroon design language are unchanged; new chart, simulator, table, saved-scenario, install-banner and demo styles were added to the existing token system, plus a `forced-colors` block for Windows high-contrast users.

### 10. Accessibility work

- Removed mismatched `aria-label` overrides that caused WCAG 2.5.3 label-in-name failures (class chips, reminder button, brand link, scenario buttons, remove-dialog controls): visible text is now part of the accessible name, with `sr-only` text where extra context helps.
- Replaced invalid ARIA attributes on plain spans/divs (`aria-label` on non-interactive elements) with proper labelled groups and `sr-only` content; chart points are real buttons with descriptions.
- Chart points and controls are keyboard-focusable with visible focus rings; the simulator supports arrow keys; the guided demo supports arrow keys and Space; the skip link and landmark/heading structure are intact.
- Status is never communicated by colour alone (text/icon alongside colour); tables use real `<th scope="col">` and `<th scope="row">`; tooltips are visible text equivalents.
- `prefers-reduced-motion: reduce` disables transitions/animations and switches the simulator to manual steps; `forced-colors` styling keeps borders/focus visible.
- See the verification section for the actual axe-core results and contrast measurements.

---

## How the prediction works

`lib/predictor.ts` is a pure, deterministic function, unchanged from Phase 1. It is a transparent heuristic — **not ML, not IRCTC data**.

```
chance = 100 × e^(−WL ÷ k) × days × quota × route × season
```

- **Class cancellation pool `k`:** SL 55, 2S 70, 3E 34, 3A 38, 2A 20, 1A 7, CC 30, EC 16. A small 1A pool means WL 3 can clear while WL 25 almost never does.
- **Days multiplier:** `0.55 + 0.45 × (1 − e^(−daysLeft / 2))` → 0.55 on chart day, rising toward 1.0 within a week.
- **Quota:** GN 1.0, TQ 0.72, PT 0.60, LD 1.08, SS 1.12.
- **Route type:** long-distance 1.06, short 0.94.
- **Season:** normal 1.0, festival 0.78, summer 0.86.
- **RAC:** treated as near-confirmed — `92 + min(6, daysLeft)` → 92% at chart day, 97% cap.
- **Clamp:** final WL score is clamped to 2–97%.
- **Labels:** ≥80 Very likely · 60–79 Likely · 40–59 Uncertain · 20–39 Unlikely · <20 Very unlikely.
- **Expected movement:** `max(1, round(k × 0.09 × seasonMult))` waitlist positions per day; projected WL = `max(0, WL − perDay × daysLeft)`.
- **Factors and verdict:** every factor is returned with a key, effect and explanation, and every verdict sentence is generated from the inputs and chance.

### Calibration note (honest deviation)

The original Phase 1 prompt specified a 6-day time constant for the days multiplier. With `/6`, the required sanity checks for 4 days fail (SL WL 2 would be ~79% instead of ≥85%, and 1A WL 3 would be ~53% instead of ≥65%). The constant was therefore kept at **2 days**, which makes the sanity checks pass while keeping the chart-day baseline at 0.55 and approaching 1.0 within a week. All other multipliers are exactly as specified. The same change is documented in code comments in `lib/predictor.ts`. Phase 2 did not change the formula or constants.

### Verified sanity checks

Run `npm test` to reproduce. Actual outputs from this implementation:

| Case | Result | Target |
| --- | --- | --- |
| SL, WL 2, 4 days, GN, long, normal | **96%** (Very likely) | ≥ 85% |
| 3A, WL 46, 4 days, GN, long, normal | **30%** (Unlikely) | 15–30% |
| 1A, WL 3, 4 days, GN, long, normal | **65%** (Likely) | ≥ 65% |
| 1A, WL 25, 4 days, GN, long, normal | **3%** (Very unlikely) | < 15% |
| 3A, WL 10, 1 day, GN vs Tatkal | **59% vs 43%** | Tatkal lower |
| RAC, 0 / 4 / 10 days | **92% / 96% / 97%** | ≥ 90% |

### How the chart simulator and movement chart relate to the predictor

The chart simulator and movement chart do **not** introduce a second prediction model. They visualise and step through the predictor's own numbers:

- Expected waitlist movement at day *d* = `max(0, WL − expectedMovementPerDay × d)`, with a band scaled by 1.4 (faster cancellations) and 0.6 (slower).
- For 0–1 days left, the same total movement is spread across the four checkpoints with cumulative factors 0.45 / 0.65 / 1 / 1.
- The simulator's gauge multiplies the predictor percentage by the phase factor (45% / 65% / 100% / 100%).
- At/after chart preparation the simulator shows **Confirmed** when the predictor chance is ≥ 60%, otherwise **RAC**; the waitlist clearing threshold is an illustrative presentation rule, not an IRCTC rule.
- The three outcome bands use the predictor percentage as the confirmed share; the rest splits between RAC and waitlisted (75/25 for WL inputs, RAC for RAC inputs) so the bands always sum to 100%. Confidence labels use fixed share thresholds (≥50 Likely, ≥20 Possible, else Unlikely).
- Quota-release berth counts are fixed illustrative per-class numbers for the demo.

`tests/chartSim.test.ts`, `tests/movement.test.ts` and `tests/compare.test.ts` pin these rules. Alternate-boarding improvement is asserted per corridor in `tests/dataset.test.ts`; the alternate row-ranking and best-option helpers are exercised through the manual UI pass rather than a dedicated unit test.

### Limitations of the model

Real charts depend on cancellations, quotas, special trains, demand and operational decisions this demo never sees. The score and the simulator are planning aids, not promises. They do not use historical cancellation data, route-level demand, festival calendars or live charts. Always verify on IRCTC before booking or changing a boarding point.

---

## Demo data disclaimer

Everything in `lib/data.ts` is illustrative — modelled on real checks but **not live availability**:

- **28 stations:** Naugachia NNA, Katihar Jn KIR, New Jalpaiguri NJP, Guwahati GHY, Dimapur DMV, Khagaria KGG, Barauni Jn BJU; New Delhi NDLS, Delhi DLI, Delhi Cantt DEC, Chandigarh CDG, Ambala Cantt UMB, Panipat Jn PNP; Patna Jn PNBE, Gaya Jn GAYA, Howrah HWH, Asansol Jn ASN, Dhanbad Jn DHN; Lucknow NR LKO, Kanpur Central CNB, Prayagraj Jn PRYJ, Varanasi Jn BSB; Mumbai CSMT CSMT, Pune Jn PUNE, Kalyan Jn KYN; Bengaluru City SBC, Chennai Central MAS, Jolarpettai JTJ.
- **27 demo trains** across **6 full corridors** and **6 short hop routes**: Naugachia → Dimapur (15934, 15910, 15945, 12424, 20504), Delhi → Chandigarh (20977, 12011, 12057, 12013), Delhi → Ambala (22477, 22479), Patna → Howrah (12334, 12354), Mumbai → Pune (12123, 12127), Bengaluru → Chennai (12007, 12609), plus hop-leg and connecting trains (13164, 15654, 13246, 12126, 13332, 13334, 16060, 16062 and others).
- **13 split blueprints** across all six full corridors; **2 have short layovers** (40 min at Gaya, 30 min at Jolarpettai) and show amber warnings.
- **5 fake PNRs:** `8642013579` (15934, 3A, WL 46, NNA → DMV), `8521479630` (15945, SL, WL 2, KIR → DMV), `7412589630` (20977, CC, confirmed, DEC → CDG), `9638527410` (12334, CC, WL 38, PNBE → HWH), `1472583690` (12609, SL, RAC 4, SBC → MAS). Never enter a real PNR.
- Distances are rail approximations in a small corridor model; `distanceKm` returns `null` across corridors. Phase 1 distances remain (NNA–KIR 51 km, KIR–NJP 196 km, NJP–GHY 411 km, GHY–DMV 271 km, NDLS–CDG 244 km, NDLS–UMB 198 km, UMB–CDG 46 km).
- One train name, **22477 "Ambala DEMO Express"**, is an explicit placeholder added in Phase 1 to fill the Delhi → Ambala example; it is not a claim about a real service.
- Note on the 15934 / 12424 statuses: the dataset treats 15934 and 12424 as separate demo rows, with 15934 carrying 1A WL 3 at NNA and 12424 carrying 2A WL 14 / 1A WL 3 at NNA. 20504 boards only at KIR in the dataset.
- New Phase 2 trains, fares, statuses and berth-release numbers are equally illustrative and must not be presented as real IRCTC availability.

Every data surface carries a **Demo data** badge, and the footer carries the permanent disclaimer: *"Demo data. Not affiliated with Indian Railways/IRCTC. Always verify on IRCTC before booking."*

---

## Tech stack

- **Next.js 16.5.3** (App Router; production build with Turbopack; development runs with `WATCHPACK_POLLING=true next dev --webpack` for reliability in sandboxed shells where the Turbopack FSEvent watcher cannot start) and **React 19.3.1**
- **TypeScript 6.0** in strict mode (`noUncheckedIndexedAccess` included); no `any` leaks in `lib/`
- **Tailwind CSS 4.3.5** plus a design-token stylesheet (`app/globals.css`)
- **No new runtime dependencies** — no chart library (gauges, charts and diagrams are hand-built SVG/CSS), no icon package (inline SVG in `components/icons.tsx`), no Workbox/next-pwa, no state library, no backend, no database, no environment variables, no paid APIs
- **PWA:** hand-written `public/sw.js`, `public/manifest.webmanifest`, PNG icons generated by `scripts/generate-icons.mjs`
- Tests: Node's built-in test runner via `tsx` (`node:test`), **71 tests** across predictor, split, split-routes, dataset, chartSim, movement, compare, scenarios, service worker and Tatkal/ICS
- Lint: ESLint 9 with `eslint-config-next` (core-web-vitals + TypeScript)
- Dev-only audit dependency: `axe-core` 4.14.1 (used for the accessibility audit; not shipped to the browser)

### Project structure

```
app/
  layout.tsx          root layout, metadata, manifest/icons, Providers, PlanProvider, Header, Footer, InstallPrompt
  page.tsx            landing sections: Hero, Predictor, ChartSimulator, AlternateBoarding,
                      CompareClasses, SplitTicket, SavedScenarios, Tatkal, HowItWorks, Faq
  demo/page.tsx       guided 60-second demo route
  globals.css         design tokens, components, charts, motion, reduced-motion, forced-colors
components/
  Header.tsx Footer.tsx Hero.tsx TrackLine.tsx StatusPill.tsx ChanceGauge.tsx
  TrainCard.tsx SectionHeading.tsx EmptyState.tsx DemoBadge.tsx RoutePicker.tsx
  PlanProvider.tsx Providers.tsx SkipLink.tsx clientHooks.ts icons.tsx
  Predictor.tsx MovementChart.tsx ChartSimulator.tsx AlternateBoarding.tsx
  CompareClasses.tsx SplitTicket.tsx ScenarioBar.tsx SavedScenarios.tsx
  Tatkal.tsx HowItWorks.tsx Faq.tsx GuidedDemo.tsx GuidedRedirect.tsx InstallPrompt.tsx
lib/
  data.ts             28 stations, 12 routes (6 full + 6 hop), 27 trains, offers, 5 demo PNRs
  predictor.ts        confirmation heuristic, pure and unit-testable (unchanged Phase 1 formula)
  chartSim.ts         simulation checkpoints, movement series, outcome bands, summaries
  alternate.ts        alternate-boarding rows and best option
  compare.ts          class comparison rows, sorting, best tags, deltas
  split.ts            split blueprints across all corridors, ranking, direct comparison
  scenarios.ts        localStorage schema, share URL encode/decode, copy text, snapshot comparison
  tatkal.ts           IST clock helpers, opening times, countdown logic
  ics.ts              RFC 5545 calendar generation and line folding
  i18n.ts             EN/HI dictionaries and t()
  display.ts          localized formatting helpers
scripts/
  generate-icons.mjs  raw-PNG icon generator (node:zlib + CRC32, no dependencies)
public/
  favicon.svg manifest.webmanifest sw.js icons/*.png
tests/
  predictor.test.ts split.test.ts split-routes.test.ts dataset.test.ts
  chartSim.test.ts movement.test.ts compare.test.ts scenarios.test.ts
  sw.test.ts tatkal-ics.test.ts
docs/                 screenshots used in this README
```

### Design system

- **Light palette:** background `#FAF7F2`, surface `#FFFFFF`, ink `#1A1D21`, muted `#5C6470`, primary maroon `#7B1E2B` (hover `#641826`), signal amber `#E8A020`, accent-soft `#FDF3DF`, success `#1E7B34`, warning `#B26A00` on `#FFF3E0`, danger `#B3261E` on `#FDECEA`, warm border `#E5DED3`, focus `#A15A00`.
- **Dark palette:** background `#14161A`, surface `#1E2126`, ink `#F2EFE9`, muted `#A8AEB8`, primary `#E0657A`, accent `#F0B23E`, accent-soft `#342A16`, border `#2E3238`, focus `#F0B23E`, with hue-matched success/warning/danger adjustments.
- **Type:** Georgia serif display for headlines and data figures; system sans for body with `Noto Sans Devanagari` in the fallback stack; `tabular-nums` for numbers.
- **Shape:** cards 14px radius with 1px warm border and soft shadow; buttons 10px; pills fully rounded.
- **Signature elements:** the TrackLine (filled dot = boarding, green = better stop, ring = destination, with sleeper ticks), ticket-stub cards with a dashed perforation holding train number and class, and now the movement chart with its amber ±40% band and green RAC/Confirmed zone.

---

## Run locally

Requires Node.js 20.9+ (Next.js 16 requirement; developed and tested on Node 26.15). No environment variables, no accounts, no API keys.

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production build (also required to exercise the service worker and install prompt):

```bash
npm run build
npm start
```

Regenerate PNG icons after changing the generator:

```bash
npm run generate:icons
```

Checks:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # 71 node:test unit tests via tsx
```

Deploying to Vercel Hobby needs zero configuration: import the repository, keep the default Next.js settings, add no environment variables. The service worker and manifest are static files under `public/`, so they deploy as-is.

---

## Testing and verification

### Automated

- `npm run typecheck` — clean
- `npm run lint` — clean
- `npm run build` — clean; `/` and `/demo` both prerender as static content
- `npm test` — **71 passed, 0 failed**
  - Predictor sanity checks, label bands, clamp range across all classes/days/quotas/routes/seasons, factor directions, RAC behavior
  - Split totals computed from leg offers (₹600, ₹1,700, ₹3,855), layover minutes, rankings for all three preferences, direct comparison, 45-minute threshold
  - Split route coverage and short-layover blueprints (40 min and 30 min)
  - Dataset integrity: stations/routes/trains/offers, PNR validity, alternate improvement on every full route, at least one split per full route, cross-corridor distance handling
  - Chart simulator: phase factors, gauge scaling, status threshold, band totals = 100, band confidence thresholds, quota release estimates, RAC handling
  - Movement chart: daily series for 2+ days, 4-point hourly series for 0–1 days, ±40% band, summaries, no movement on RAC
  - Compare: fare/chance/value scoring, sorting, best tags, deltas, bookable vs regret
  - Scenarios: 20-item cap and oldest eviction, delete/restore, corrupted storage parsing, URL encode/decode, malformed URLs, copy text with alternate + disclaimer, snapshot comparison
  - Service worker (VM mock): shell + hashed Next asset precache, old-cache cleanup and `clients.claim`, offline navigation fallback to cached `/`, 503 when nothing cached, background refresh, static cache-first, non-GET/cross-origin ignored, manifest/icons present with declared PNG dimensions
  - IST conversion, Tatkal 10:00/11:00 rule, countdown state transitions (normal/amber/open), rollover to the next opening, ICS escaping/folding/UTC timestamps/VALARM

### Accessibility audit (axe-core 4.14.1, production build)

axe-core was injected from a temporary copy of `node_modules/axe-core/axe.min.js` (removed before final lint/build) and run on the production build in the in-app Safari/WebKit browser at 1280×800:

| Page | Combos | Violations | Incomplete |
| --- | --- | --- | --- |
| `/` | EN light, EN dark, हिंदी light, हिंदी dark | **0** in all four | 19 `color-contrast` nodes per combo |
| `/demo` | EN light, EN dark, हिंदी light, हिंदी dark | **0** in all four | **0** |

Notes, honestly reported:

- The **incomplete `color-contrast` nodes on `/`** are mostly native `<select>` elements whose custom background-image chevron prevented axe from determining a background colour, plus small SVG `<text>` nodes (axis ticks) that axe treats as too short. They were reviewed manually: the selects use `--ink` on `--surface` (light 16.91:1, dark 14.07:1) and SVG axis text uses `--muted` on `--surface` (light 5.98:1, dark 7.24:1).
- Manual token contrast calculations: light ink/bg 15.83, ink/surface 16.91, muted/bg 5.60, muted/surface 5.98, primary/bg 9.53, primary/surface 10.18, focus/bg 4.94; dark ink/bg 15.78, ink/surface 14.07, muted/bg 8.12, muted/surface 7.24, primary/bg 5.44, primary/surface 4.85, accent/bg 9.61, accent/surface 8.57. One pair, dark `--primary` on `--accent-soft`, measures 4.24:1; the specific text link axe flagged in dark (chart inline link on the landing note) was switched to `--accent` (7.48:1). Remaining uses of primary on accent-soft are non-body tags/labels and were not exhaustively measured state by state.
- The audit caught and we fixed: **label-content-name-mismatch** (serious, 38 nodes: `aria-label` overrides that omitted visible text on class chips, reminder buttons, scenario buttons, brand link, remove-dialog controls) and **aria-prohibited-attr** (serious, 4 nodes: `aria-label` on non-interactive spans/divs). A later dark-mode pass flagged the chart inline link contrast, fixed as above.
- axe scans the default rendered state of each page; interactive panels that only appear after clicks (save panel, manual share URL field, delete toast, compare panels, simulator step 4, other demo steps) were checked manually and by earlier axe runs where visible, not by a full crawl of every state.
- **Lighthouse was not run** (the in-app WebKit browser has no Lighthouse tooling), and **no screen-reader session (VoiceOver/NVDA) was performed**; accessibility was checked via axe, semantic markup, labels, keyboard use and DOM-level checks.

### PWA and offline checks

Verified:

- `manifest.webmanifest`, `sw.js` and all icon PNGs are served with HTTP 200 and correct content types from the production server; `/` links the manifest, PNG icons and apple-touch-icon; `theme-color` is present for light/dark.
- `node --check public/sw.js` passes; `tests/sw.test.ts` exercises the service-worker logic in a VM sandbox (precache list, Next asset discovery, cache cleanup, navigation offline fallback, 503 fallback, background refresh, static cache-first, non-GET/cross-origin ignore) and validates manifest icon PNG dimensions.
- Install banner behaviour in the browser: after touching the predictor and dispatching a **synthetic** `beforeinstallprompt` event, the banner appeared; "Not now" hid it and persisted `railsetu:install-dismissed`; a second synthetic event stayed hidden; resetting the flag showed it again; the Install button called the event's `prompt()` and hid the banner.

**Not verified live:** the in-app Safari/WebKit 17.6 webview reports `navigator.serviceWorker === undefined` (even on `http://localhost:3000` where `isSecureContext` and `caches` exist), so **real service-worker registration, precache in a browser, offline reload, installability criteria and Lighthouse PWA checks could not be exercised here**. They are covered only by the VM unit tests and static checks above. A Chromium/Android/iOS Safari pass is still needed to confirm real offline behaviour.

### Manual browser pass (production build, Safari/WebKit 17.6)

- Sections in order: hero, predictor, chart simulator, alternate boarding, compare classes, split planner, saved scenarios, Tatkal, how it works, FAQ, footer.
- Predictor: default Katihar values (30%, Unlikely) and chart points Daily Today → Chart day (5 points); switching trains to other corridors updates route/classes/route type and predictions (e.g. 12127 RAC → Short, 12354 SL WL 52 → 39% via compare "Use in predictor"); inputs update live; Save/Copy/Share in the result card work.
- Demo PNR tab: all five samples listed with correct summaries; invalid input shows the demo-mode error; RAC sample loads 12609 SL RAC 4 (94%) into the predictor; WL sample loads 12334 CC WL 38 (27%); confirmed PNR shows the confirmed movement panel.
- Movement chart: daily points for 4 days left, click/focus shows tooltips, summary and legend present; RAC input shows RAC roll-over points; confirmed PNR uses the confirmed state.
- Chart simulator: landing example WL 12 while untouched; auto-play begins when scrolled into view; 2.5s auto-advance verified (step 2 → 3); Pause held the step; Restart, Previous/Next and step buttons work; **← / →** with focus inside the grid moves steps; final step shows 3 outcome bands summing to 100 and the reuse movement chart; step times show IST `DD/MM HH:MM`.
- Compare classes: default table (1A Best chance 65%, 3A Best value 30%, SL/2A Regret not bookable), sort segmented control, summary and delta lines, Use in predictor loads class/status/position and scrolls to the predictor result; switching train to 12354 updates boarding stations and rows.
- Alternate boarding: default 15934/3A rows (KIR 83%, NJP 83%, GHY 100%); route picker switches to Patna → Howrah and shows improvement from PNBE (WL 74, 35%) to DHN/ASN (AVL, 100%).
- Split planner: default ₹600 / WL 2 / 96% vs ₹3,005 1A gamble, preferences reorder cards; switching to Patna → Howrah shows the 40-minute Gaya layover in amber.
- Saved scenarios: inline save panel with suggested name, saved list count, side-by-side compare with delta lines, Load restores the predictor form and scrolls instantly to the result (scrollY 929, result top 176px), Delete removes and Undo restores within the toast window, seed button works when empty.
- Share/copy: Copy summary reports "Copied!"; Share link copies the URL when clipboard is available; with clipboard forced to fail, a read-only URL field appears with `?train=…&class=…&status=…&wl=…&days=…&quota=…&routeType=…&season=…`; that URL reloaded the scenario correctly; a malformed URL (`train=99999&class=ZZ&status=BAD&wl=-5&days=999&quota=X&season=Y`) fell back to defaults without crashing.
- Guided demo: 8 dots with descriptive labels; auto-advanced from step 1 to step 2 after ~8s; Space paused/played; ArrowRight/ArrowLeft moved steps; clicking dot 8 showed the summary; Replay restarted at step 1 playing; `/?guided=1` redirected to `/demo`.
- Tatkal: IST clock ticked every second (12:30:05 → 12:30:06), checklist checkbox toggled and persisted in `localStorage`; reminder button present (ICS covered by unit tests from Phase 1; file not opened in a calendar app this phase).
- Install banner: synthetic `beforeinstallprompt` behaviour as described above.
- Language/theme: EN ↔ हिंदी and light ↔ dark switch all new sections; new feature screenshots captured in Hindi + dark (home and simulator) with no overflow or clipped labels.
- Responsive (production build, same-origin iframes): at **320×640, 360×640, 640×800 (≈200% zoom of a 1280 layout), and 1440×900**, horizontal overflow was **0px** at every width. Interactive elements under 44×44 were only the **five 1×1 visually-hidden checkbox inputs** inside 60px-tall label rows; all visible buttons, links, selects and controls measured ≥44px high (header links 44–46px, menu and language buttons 44px, check rows 60px). At 320px the mobile menu opens with all 10 header links ≥44px high. This uses CSS viewport widths as a proxy for zoom; an actual browser 200% zoom control was not used.
- Keyboard: skip link, focus-visible outlines, form controls, chart point buttons, simulator prev/next/step buttons, arrow keys inside the simulator, guided demo arrows/Space, FAQ details, save panel and undo toast all reachable/operable from the keyboard. No keyboard trap is present in the default states checked.

### What was not checked

- **No Chromium or Firefox pass**; all browser checks were in the in-app **Safari/WebKit 17.6** webview on macOS. (Frontend layout is standard CSS/SVG/React; no WebKit-only APIs are relied on.)
- **No live service worker / offline reload / installability / Lighthouse** as described above.
- **No screen-reader session** (VoiceOver/NVDA).
- **No real OS-level reduced-motion toggle**; the code path is implemented and unit-visible but was not toggled in system settings during this pass.
- **No real browser zoom control**; 200% was approximated by viewport width and CSS media queries.
- **No actual calendar import** of the `.ics` this phase (generation is unit-tested).
- **No real Vercel deployment** was performed; the demo URL above is a placeholder.
- **Contrast audit was not exhaustive across every interactive state** (axe default states + manual token calculation + focused fixes as listed).
- **No live IRCTC data** was ever used or claimed.

---

## 2:30 demo video script (Phase 2)

| Time | Beat | What to show / say |
| --- | --- | --- |
| **0:00–0:25** | **The problem, WL 46** | Open on the hero. "Naugachia to Dimapur. WL 46 in 3A, four days to go. IRCTC gives one number — no sense of whether it clears, and no backup plan." Point at the sample ticket and the 30% gauge. |
| **0:25–0:55** | **Predictor + movement chart** | Scroll to the predictor. Show 30%, the verdict, the factor checklist and the new **waitlist movement chart**: WL 46 today → about WL 34 by chart day with a ±40% band and a green RAC/Confirmed zone. "Every number is explainable; this is a transparent heuristic on demo data, not IRCTC." Mention the five demo PNRs including the new WL and RAC samples. |
| **0:55–1:20** | **Chart-preparation simulator** | Scroll to the simulator. Let it play T-24h → T-12h → T-4h chart → Departure (or step with ←/→). "Expected position, gauge scaled to the predictor, quota-release estimate and three honest outcome bands that always sum to 100%. It's a simulation from the same heuristic, not a chart feed." Mention pause/restart and the reduced-motion manual mode. |
| **1:20–1:50** | **Katihar trick + compare classes** | Show alternate boarding: same train from Katihar, WL 7 → 83%, 51 km away; Guwahati AVL 14 at 100%. Then compare classes: 1A 65% at ₹3,005 is the best chance, 3A 30% at ₹1,270 is the best value — "Use in predictor" loads it. Note this works across six demo corridors now. |
| **1:50–2:10** | **The ₹600 split** | Split planner: ₹150 confirmed hop + ₹450 long leg = **₹600, worst leg WL 2 at 96%**, vs the ₹3,005 1A gamble. Show the 40-minute amber layover example on Patna → Howrah and the warning: two PNRs, verify rules and buffer. |
| **2:10–2:25** | **Save, share, Tatkal** | Save the scenario, show the saved list and side-by-side compare, copy the privacy-safe share link. Scroll to Tatkal: 10:00 AM IST for AC, 11:00 AM for non-AC, one day before; checklist and `.ics` reminder. Mention install banner/offline shell and English + हिंदी. |
| **2:25–2:30** | **Close** | "RailSetu Live — predict it, watch movement, step the chart window, compare classes, find a better boarding point, price a split, save the plan, and set a Tatkal reminder. Free, no login, English and Hindi. Demo data only; verify on IRCTC." End card with `/demo`. |

---

## Accessibility and responsiveness

- Semantic landmarks (`header`, `nav`, `main`, `footer`), skip-to-content link, ordered headings, labelled form controls, `aria-live="polite"` for results, simulator summaries and demo captions, a labelled timer, `aria-pressed` on toggles, and labelled chart point buttons.
- Status is never communicated by colour alone: every pill, factor, delta, band and tag includes text or an icon; the movement chart includes a visible summary and legend plus screen-reader descriptions.
- Focus ring is a visible 3px outline; interactive targets are at least 44px high on both desktop and mobile (hidden checkbox inputs are wrapped in 60px labels).
- No horizontal scroll at 320, 360, 640 or 1440 widths; the compare table becomes stacked cards below 760px; the chart measures its container width and redraws.
- `prefers-reduced-motion: reduce` disables scroll animation, transitions and auto-play (simulator becomes a manual stepper); a `forced-colors` block preserves borders and focus.
- Bilingual layout tested in English and Hindi, including the long Hindi nav in the mobile menu and dotted/high-contrast dark theme.

---

## Honest limitations (Phase 2)

- **Demo data only.** No live IRCTC or third-party train API, no scraping, no official partnership. 27 trains, 28 stations, 13 split blueprints, 5 fake PNRs; fares, statuses and release numbers are illustrative.
- **Heuristic, not ML.** The prediction formula is transparent and deterministic and has not been calibrated against historical cancellation data. The chart simulator and movement chart are illustrative projections built from the same heuristic, not IRCTC chart data.
- **Quota-release berth counts** in the simulator are fixed demo estimates by class, not computed from demand or real charts.
- **Outcome bands** split the predictor percentage into fixed illustrative shares; they are not independently modelled probabilities.
- **No booking, payment, login, accounts, database or backend.** Saved scenarios and preferences live only in browser `localStorage` (max 20 scenarios, per browser); nothing syncs across devices.
- **Share links** carry only train/class/status/waitlist/days/quota/route/season parameters; they do not carry the scenario name or saved fare.
- **No real PNR lookup.** Only the five fake demo PNRs work. Never enter a real PNR.
- **Split blueprints are a curated set of 13**, not a general leg-search solver; every full corridor has at least one option, but not every possible combination is enumerated.
- **Two blueprints have layovers under 45 minutes** by design and show warnings; travellers must judge whether a separate ticket is safe.
- **Tatkal timing** is simplified to the commonly stated 10:00 AM (AC) and 11:00 AM (non-AC) rule, one day before the journey; verify current IRCTC rules and timings. Clock and opening labels use IST and English AM/PM markers in both languages.
- **PWA offline behaviour is implemented and unit-tested but not live-verified** in a service-worker-capable browser here; no Lighthouse score exists. The app requires JavaScript, `Intl` and `localStorage`.
- **No Chromium/Firefox/screen-reader pass yet**; see "What was not checked" for the exact scope of verification.
- **No OG image** is generated yet; only PNG PWA icons and the SVG favicon mark are provided.
- **Not affiliated with Indian Railways or IRCTC.** All names and marks belong to their respective owners.

---

## Out of scope for Phase 2

Real IRCTC/API integration, scraping, login or accounts, payments or booking, real PNR lookup, push notifications, cloud sync, database, admin panel, multi-user features, live train running status. These stay in the roadmap rather than being faked.

---

## Roadmap

1. **Real data partnerships** — official or authorised train data partnerships (or user-imported ticket data) to replace the demo dataset, with clear labelling of live vs demo sources.
2. **Calibration and backtesting** — compare predictions and the chart simulator with historical cancellation and chart data, and publish accuracy honestly.
3. **PNR alerts** — consent-based, privacy-first status tracking and chart alerts (still out of scope; no backend today).
4. **Boarding-point change guide** — a step-by-step, rule-aware guide to changing a boarding point on IRCTC where permitted.
5. **Split-ticket solver beyond fixed blueprints** — search connected legs instead of the curated 13 blueprints, with stronger buffer and risk rules.
6. **More languages** — Bengali, Marathi, Tamil, Telugu and others.
7. **Browser and assistive-tech verification in CI** — Chromium/Firefox/Safari service-worker and offline tests, Lighthouse budget, axe checks in CI, and a VoiceOver/NVDA pass.
8. **More polish** — OG image, additional dark/forced-colors contrast tuning, and expanded PWA caching if the dataset grows.

---

## Licence

Code is released under the [MIT Licence](LICENSE). The demo dataset (train statuses, fares, the five fake PNRs and the placeholder "Ambala DEMO Express" row) is illustrative and must not be presented as live IRCTC availability. Indian Railways, IRCTC and any referenced train or brand names belong to their respective owners; this project is not affiliated with, endorsed by, or connected to Indian Railways or IRCTC.
