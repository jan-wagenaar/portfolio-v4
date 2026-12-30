# Desk baseline evidence

## Privacy and reference status

The captures below record the original baseline, which used only a newly drawn, generic SVG
illustration and generic Desk/Portfolio labels, with no prototype source or media. The owner
has since approved prototype material, and the fallback now uses rendered stills from the
prototype's scenes (see the README). The repository was verified private; its visibility and
deployment settings were not changed.

The pinned prototype reference is
`3d409d9627cd98843f941be6e2d78e7cb3501218`. The configured project account
`@janwagenaar-ah` could not resolve the private target or prototype repository during
this task. No access or visibility settings were changed. The original desktop/mobile
views, motion, and full-page loading measurements therefore could not be captured or
compared through the authorized project account.
The Desk artwork here is an original fallback baseline, not a claim of visual fidelity to
that prototype. No prototype asset or code was copied.

## Existing performance evidence

The privacy-safe static-asset pilot and its scope, test setup, trial data, limitations, and
results are preserved in [the pilot research note](../research/prebuilt-assets-pilot.md).
Those isolated local measurements do not represent full-page startup, mobile hardware, or
the complete reference experience, so they are not treated as a performance budget.

## Current Desk capture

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

No loading or frame-rate threshold is set here. Agree measurable budgets and visual/motion
fidelity only after the owner enables safe access to the pinned reference and reviews the
comparison.
