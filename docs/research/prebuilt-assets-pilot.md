# Static asset prebuild pilot

## Finding

In this isolated browser test, prebuilt floor-label PNGs and a binary glTF were slower to initialize than their runtime-generated counterparts. A rendered PNG reproduced one fixed camera view exactly; the Three.js SVGRenderer case was larger, slower, and visually different. These measurements do not establish full-page startup performance. [Four-run summary](../../prototype-assets-pilot/results/benchmark-runs.json) · [Latest detailed run](../../prototype-assets-pilot/results/benchmark.json)

## Scope and method

The pilot compares six Canvas2D floor labels and a lightweight reconstruction of static first-floor furniture. It does not import the private prototype's scene source or art, and excludes its animated workstation, scene shell, custom shaders, and complete ride. The furniture geometry is in [`furniture.js`](../../prototype-assets-pilot/furniture.js); the comparison harness is in [`furniture-pilot.js`](../../prototype-assets-pilot/furniture-pilot.js).

Measurements were taken in Edge 159 on Windows at 879 x 824, DPR 1.25, using localhost with no throttling. Each reported run contains nine trials; paths were warmed and alternated. Timings include the measured runtime build or asset fetch/decode/parse/draw and rendering completion, but exclude prebuild/export time. This does not measure full-page startup, real network transfer, shader compilation, mobile hardware, or other browsers. The latest run contains large isolated timing spikes; the medians are directional, not a performance budget. [Latest trial details](../../prototype-assets-pilot/results/benchmark.json)

## Results

Four follow-up runs of nine trials each; timings below are the median of those four run medians.

| Case | Runtime | Prebuilt | Encoded size | Fidelity |
|---|---:|---:|---:|---|
| Floor labels | Canvas2D: 1.6 ms | PNG: 45.3 ms | 92,150 bytes total | 314 of 2,057,728 channels changed; max delta 1 |
| Furniture model | Geometry: 10.8 ms | GLB: 26.2 ms | 207,488 bytes; 56 meshes, 3,826 vertices | Pixel-identical in the tested browser |
| Fixed-view render | Geometry: 10.8 ms | PNG: 20.0 ms | 19,623 bytes | Pixel-identical at 720 x 360 and camera angle 120 degrees |
| Initial fixed-view vector render | Geometry: 10.8 ms | SVG: 46.4 ms | 293,021 bytes | About 706,500 of 1,036,800 channels changed; max delta 211-219 across runs |

The initial SVG visibly omitted furniture. Testing the floor separately showed that SVGRenderer's painter ordering let the floor cover some furniture; it also produced a floor sample of `[82, 150, 114]` instead of the WebGL reference `[83, 134, 108]`. The revised export renders the calibrated floor as a first pass, then renders flat-colored furniture paths above it. Across four corrected runs of nine trials each, the median of run medians was 30.1 ms for SVG fetch/decode/draw, versus 8.7 ms for runtime geometry; the SVG is 280,301 bytes. In the latest 720 x 360 comparison, 36,901 of 1,036,800 channels changed (max delta 165), and the foreground-object mask differed by 1,631 pixels overall and 291 pixels in the left region containing the chair. The previously omitted chair is visible. This is substantially closer but not pixel-identical: flat materials approximate lighting, and the still does not orbit or preserve dynamic lighting or shadows. The fixed-view PNG remains pixel-identical in this browser. [Corrected detailed run](../../prototype-assets-pilot/results/benchmark.json) · [Earlier runs and corrected check](../../prototype-assets-pilot/results/benchmark-runs.json)

The earlier four-run SVG timing and size summary above refers to the initial single-pass output. The corrected four-run summary is recorded separately. All tested prebuilt paths, including the corrected SVG, remain slower than runtime generation under these local conditions.

## Lighting and animation

Read-only inspection of the pinned prototype source at revision `3d409d9627cd98843f941be6e2d78e7cb3501218` (`src/main.js`, `src/shade.js`, and `src/floors.js`) found lighting tied to per-frame time, an intro fade, cabin-positioned lamp/lantern uniforms, moving shadow updates, and floor updates that depend on ride state. No source code was copied into this pilot.

An animated image or frame sequence could replay a predetermined camera and lighting path, but cannot adapt to a different camera, scroll/ride trajectory, floor state, or moving shadows. This pilot did not encode or benchmark an animated image; the assessment is based on those state dependencies. A still or animation is therefore not a substitute for the original interactive lighting.

## Reproduction

Run `pnpm run prototype:assets`, open `http://127.0.0.1:4173`, then click **Build pilot assets** and **Run comparison**. Generated images and models are ignored by Git; the measured trial data is saved in `prototype-assets-pilot/results/`.
