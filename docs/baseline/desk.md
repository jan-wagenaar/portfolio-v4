# Desk baseline evidence

## Privacy and reference status

The owner approved the prototype material and the reference captures retained here. The
repository was verified private; its visibility and deployment settings were not changed.

The pinned prototype reference is
`3d409d9627cd98843f941be6e2d78e7cb3501218`. On 30 December 2026 the authorized project
account could read that revision. Desktop and mobile screenshots and motion recordings
were captured on that date. Initial and settled
screenshots, motion recordings and raw measurements are in [reference](reference/).

The rebuild includes the Desk scene, introduction and lighting motion, with a still
fallback. Floor navigation and the linked `#work` and `#coffee` destinations belong
to later tickets and are not yet present. The owner must review visual and motion
fidelity, including these intentional scope boundaries.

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
emulation. DOMContentLoaded and load are navigation timings. Frame rates are sampled with
`requestAnimationFrame` over two seconds without video recording: about eight seconds
after DOMContentLoaded for the prototype, and eight seconds after scene readiness for
the rebuild. The prototype included its font; the rebuild used its fallback font because
external requests were blocked.

| Viewport | Site | DOMContentLoaded | Load | Frames/s | 95th percentile frame interval |
|---|---|---:|---:|---:|---:|
| 1365 × 768 | Prototype | 295 ms | 302 ms | 2.6 | 383 ms |
| 1365 × 768 | Rebuild | 513 ms | 513 ms | 4.8 | 233 ms |
| 390 × 844 | Prototype | 371 ms | 379 ms | 4.4 | 233 ms |
| 390 × 844 | Rebuild | 376 ms | 376 ms | 8.7 | 133 ms |

These are single local observations, not performance budgets or representative GPU or
network benchmarks. Software rendering heavily constrains both sites; the rebuild only
renders Desk. LCP was not reported for the prototype, and load timing does not establish
when the animated scene is visually ready. The rebuild's observed first rendered frame was
at 2,365 ms desktop and 1,575 ms mobile. Reference recordings were captured separately
with video encoding enabled and other work running; their timing is not used for performance
measurements. Repeat on representative hardware, browsers and network conditions before
agreeing targets.

## Rebuild capture

The [rebuild captures](captures/) contain desktop and mobile screenshots, a separate
desktop intro recording, and raw measurements for the current Desk build. They were
recorded under the conditions above; mobile is a CSS viewport, not a mobile-device
benchmark. Only Chromium was exercised here; Edge, Firefox, Safari and physical mobile
hardware remain untested.

No loading or frame-rate threshold is set. Owner visual and motion review and agreement
on measured performance budgets remain open.
