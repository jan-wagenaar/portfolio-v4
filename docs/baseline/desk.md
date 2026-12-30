# Desk baseline evidence

## Privacy and reference status

The captures below record the original baseline, which used only a newly drawn, generic SVG
illustration and generic Desk/Portfolio labels, with no prototype source or media. The owner
has since approved prototype material, and the fallback now uses rendered stills from the
prototype's scenes (see the README). The repository was verified private; its visibility and
deployment settings were not changed.

The pinned prototype reference is
`3d409d9627cd98843f941be6e2d78e7cb3501218`. On 30 December 2026 the authorized project
account could read that revision. Desktop and mobile reference screenshots and motion recordings were captured on that
date. The owner approved retaining them in this private repository. Initial and settled
screenshots, motion recordings and raw measurements are in [reference](reference/).

The existing Desk is an original fallback, not a faithful reproduction. The reference
has a full-viewport three-dimensional scene, layered introduction and navigation, while
the rebuild has a two-column flat illustration and generic labels. The mobile reference
rearranges the introduction and navigation around the scene; the rebuild stacks its
heading and illustration. In the recorded normal-motion intro, the reference scene
brightens from a dark first view into a lit scene; the rebuild instead drifts a static
illustration. The rebuild also lacks the reference's introduction and navigation links.
Matching the reference still requires privacy-approved content, destinations and artwork,
implementation of the corresponding interactions, and owner visual and motion review.

## Existing performance evidence

The privacy-safe static-asset pilot and its scope, test setup, trial data, limitations, and
results are preserved in [the pilot research note](../research/prebuilt-assets-pilot.md).
Those isolated local measurements do not represent full-page startup, mobile hardware, or
the complete reference experience, so they are not treated as a performance budget.

## Reference and rebuild measurements

The reference was served as its self-contained HTML from localhost; the rebuild was
served from the production preview under `/portfolio-v4/`. One unthrottled run per
viewport and site used headless Chromium 161.0.8219.4 on Windows, an Intel i5-1345U,
15.6 GiB RAM, DPR 1, normal motion, and SwiftShader software WebGL. External requests
were blocked for both sites. Mobile is a CSS viewport, not a mobile device or touch
emulation. DOMContentLoaded and load are navigation timings; frame rates are sampled
with `requestAnimationFrame` over two seconds starting about eight seconds after
DOMContentLoaded, without video recording.

| Viewport | Site | DOMContentLoaded | Load | Frames/s | 95th percentile frame interval |
|---|---|---:|---:|---:|---:|
| 1365 × 768 | Prototype | 295 ms | 302 ms | 2.6 | 383 ms |
| 1365 × 768 | Rebuild | 100 ms | 169 ms | 60.0 | 16.7 ms |
| 390 × 844 | Prototype | 371 ms | 379 ms | 4.4 | 233 ms |
| 390 × 844 | Rebuild | 51 ms | 119 ms | 60.0 | 16.8 ms |

These are single local observations, not performance budgets or representative GPU or
network benchmarks. Software rendering heavily constrains the prototype; the two sites
do not render equivalent scenes. LCP was not reported for the prototype, and load timing
does not establish when the animated scene is visually ready. Reference recordings were
captured separately with video encoding enabled and other work running; their timing is
not used for performance measurements. Repeat on representative hardware, browsers and
network conditions before agreeing targets.

## Earlier rebuild capture

The committed captures and `measurements.json` in this directory record the rebuilt Desk
only. They are generated from the static production preview in Chromium 161 on Windows at
1365 × 768 and 390 × 844 CSS pixels, DPR 1, over unthrottled localhost. In that single run,
the desktop recorded 59 ms to DOMContentLoaded, 237 ms to load, 1,641 measurable transfer
bytes, and 61 animation frames/second; mobile recorded 27 ms, 111 ms, 1,641 bytes, and 61
frames/second. `measurements.json` records the capture timestamp, viewports, load timings,
resource count, image readiness, and browser version. Frame sampling ran without video
encoding; the separate short WebM records the rebuild's subtle CSS idle motion. Cross-origin
resource sizes may not be exposed by Resource Timing. None of these artifacts is a capture
of the private prototype or a mobile-device benchmark. Only Chromium was exercised here;
Edge, Firefox, Safari, and physical mobile hardware remain untested.

No loading or frame-rate threshold is set here. The owner must review visual and motion fidelity, any noticeable visual trade-offs, and
agree measured performance budgets. Physical-device, Edge, Firefox, and Safari coverage
remains outstanding.
