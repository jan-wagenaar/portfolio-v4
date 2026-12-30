# Integrated experience verification

## Status

This is evidence for review, not a readiness or WCAG conformance claim. The owner has
agreed to the budgets below, but has not approved visual or motion fidelity or trade-offs.
Measurements below were made on integration commit `d07ef5f7a59c0bc582b594aed155b86672bbbb31`;
repeat them when the integrated experience changes. The fixed prototype and its
previously approved reference captures are described in [Desk baseline](desk.md).

## Loading and motion

One run per condition used the production build on localhost, Windows, an Intel
i5-1345U with Intel UHD graphics, Chromium 161.0.8219.4, DPR 1 and normal motion.
External requests were blocked, so the rebuild used its fallback font; mobile is a
390 × 844 CSS viewport, not a physical mobile device. No network or CPU throttling
was applied. Measurements are not comparable to field percentiles.

| Renderer and viewport | DOMContentLoaded | First scene frame | Animation callbacks/s | Callback interval p95 |
|---|---:|---:|---:|---:|
| Headed Intel GPU, 1365 × 768 | 819 ms | 4,662 ms | 60.0 | 16.8 ms |
| Headed Intel GPU, 390 × 844 | 12,975 ms | 25,299 ms | 59.7 | 16.8 ms |
| Headless SwiftShader, 1365 × 768 | 350 ms | 4,552 ms | 2.3 | 450 ms |
| Headless SwiftShader, 390 × 844 | 1,365 ms | 5,306 ms | 3.8 | 283 ms |

Scene readiness is the time until `canvas[data-ready]`; callbacks were sampled for
at least three seconds after an eight-second settling period. The unusually slow
headed mobile load is a single local observation and needs repetition; the viewport
is not evidence of mobile hardware performance. A separate headed desktop run
instrumented actual WebGL draws: 30.2 drawn frames/s at rest and 47.0 drawn
frames/s during a four-second Desk-to-Coffee sample, with a 33.4 ms p95 interval
during that sample. Instrumentation counted frames calling standard WebGL draw
and instanced-draw methods; extension-specific draws were not instrumented. The
renderer deliberately skips some idle frames, so callback rates are not drawn-frame
rates.

The headless software-rendered run produced far fewer callbacks than the
hardware-backed run, consistent with rendering contributing to slow live-scene
tests. The samples also show substantial local timing variability and do not
isolate host load or other headed/headless differences. During
the idle sample, Chromium reported approximately 2 ms or less of layout work and
47–52 ms of script work in the software runs; these counters do not measure all
GPU or rendering cost and do not rule out expensive work during a ride. The scene
loads all six floor modules before it is ready, and a dynamic shadow pass runs in
rendered frames. Profile those costs on representative devices before changing
loading or rendering behavior or making a fidelity trade-off.

The corresponding older prototype measurements were 2.6 desktop and 4.4 mobile
callbacks/s with SwiftShader, not hardware GPU results. See [Desk baseline](desk.md)
for the different capture conditions and limitations. The complete integrated
build transferred approximately 550 KB desktop and 569 KB mobile locally,
including the document and same-origin resources, with external font requests
blocked; this is not a cold-network transfer budget measurement.

The primary direct tools are Astro, Three.js, TypeScript, Vitest and Playwright;
ESBuild is not a direct dependency or script. A source search found no common
analytics integration; the permitted Google Fonts stylesheet makes external
requests when available. The site uses native links, disclosure elements, CSS
and browser APIs alongside the Three.js scene. Their cross-browser and
assistive-technology behavior remains subject to the checks below.

## Agreed budgets — verification pending

The owner adopted these targets. Representative devices, browsers and network
profiles still need to be identified, and unmeasured targets remain unverified.

| Measure | Agreed target | Current evidence |
|---|---|---|
| Core Web Vitals | Field p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 | Not measured in representative field sessions. |
| Scene ready | p75 ≤ 5 s desktop and ≤ 8 s mobile, across at least five cold-cache runs per representative physical device and agreed network profile | One local desktop GPU run was 4.7 s; the emulated mobile viewport was 25.3 s. Neither establishes a p75. |
| Ride rendering | At least 45 drawn frames/s desktop and 30 mobile over a representative ride; p95 frame interval ≤ 50 ms desktop and ≤ 67 ms mobile | One desktop GPU sample was 47.0 fps and 33.4 ms p95; physical mobile is unmeasured. |

## Review gates

- At `d07ef5f`, the supplied earlier root production-preview run passed
  42 of 45 browser tests; the three timeouts passed individually with a larger
  timeout. This was not a clean headless full-suite pass. After the test correction,
  the root production-preview suite passed 45 of 45 in headed Chromium. Unit tests
  passed 6 of 6 and the root production build passed in this verification session.
- The project-subpath production build passed. A headed Chromium suite passed
  43 of 45 tests; both failures assumed the browser's outer viewport excluded the
  15 px scrollbar. After changing the assertions to use the content viewport,
  both cases passed separately in headed and headless Chromium, and the complete
  headed suite passed 45 of 45 on rerun.
- After merging floor-menu commit `f708e5f`, the root build and all six unit tests
  passed. Its menu suite passed 9 of 9 headless and 7 of 9 headed: two mobile
  geometry assertions expected a 390 px content viewport despite the 15 px Windows
  scrollbar. The subpath build passed, along with 9 of 9 headless menu checks and
  11 of 11 headed lift checks. After the assertions were corrected in `22fe1a0`,
  all 9 menu checks passed on the subpath in both headed and headless Chromium.
  The complete headed subpath suite then passed 54 of 54 on that revision; a
  complete root or headless suite on it has not been run.
- An axe-core 4.14.1 WCAG-tagged scan of all six fragments in headless Chromium
  with WebGL unavailable and reduced motion found no automated violations. It
  reported 44 color-contrast items requiring manual review; the same full document
  was scanned at each fragment. This does not cover the live scene or establish
  conformance.
- Compare the current desktop and mobile captures and motion with the pinned
  prototype under matched font and device conditions; the owner must review the
  result. Earlier captures used a fallback font for the rebuild and the prototype's
  bundled font, so text wrapping differs. Desk stills show broadly similar scene
  composition but different wrapping; the owner reported a floor-menu difference.
  A separate fix has since been integrated but awaits owner review. Desktop and
  mobile integrated intro-and-ride recordings were captured locally, but the
  available reference recordings cover the intro under different rendering
  conditions, not a matched ride. Motion fidelity and the other floors therefore
  remain unverified.
- Test current Chrome, Edge, Firefox and Safari on representative desktop and
  physical mobile devices. Chromium CSS mobile emulation is not a substitute.
- Complete live-scene automated accessibility checks and manual keyboard and
  screen-reader review, including contrast, focus visibility, states, announcements
  and reduced motion. Existing browser tests exercise some of these but cannot
  establish WCAG 2.2 AA.
- On `df83c7d` (TypeScript scene split and load-to-3D transition), the complete
  headed production-preview suite passed 65 of 65 at the root and on the project
  subpath, and all 6 unit tests passed. No headless full suite was run on it, and
  the measurements above were not repeated, so they predate these changes.
- Do not treat workflow configuration as proof of a successful CI run. The integration
  workflow declares main pushes and pull requests, but the authorized GitHub API
  reported zero registered workflows and zero runs on 30 December 2026; actual CI
  execution is not yet verified.
- Owner review of visual and motion fidelity remains required. GitHub Pages setup
  and deployment remain out of scope.
- No new prototype assets, screenshots or recordings are included in this change.
  A comprehensive renewed privacy review of all pre-existing content and assets
  was not performed in this verification pass.
