# Portfolio v4

Static Astro and TypeScript site with owner-approved Desk, Selected work, How I work,
Experience, Off the clock and Coffee scenes and still fallbacks.

## Code and styling conventions

- Use plain CSS: scoped Astro styles for small components and CSS modules for larger
  component or scene styles. Keep responsive, state and reduced-motion rules with
  the styles they affect.
- When a component's scoped CSS reaches roughly 150 lines, review whether a CSS
  module or a component split would make it easier to navigate. This is a review
  trigger, not a hard limit; split by responsibility, not line count.
- Keep shared design tokens and intentional site-wide defaults in an imported global
  stylesheet. Use descriptive local class names; reserve `style` attributes for
  genuinely dynamic values, preferably through CSS custom properties.
- Give Astro components and TypeScript modules clear responsibilities and small
  interfaces. Extract reusable components, functions and tokens when they serve a
  real shared need, rather than coupling unrelated features.
- Keep behavior testable, separating calculations and state from DOM effects where
  useful. Preserve semantic content without JavaScript, visible focus, reduced
  motion, and the approved visual and animation fidelity.

## Local development

Requires Node.js 22.12 or newer and pnpm 12.

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run test:unit
pnpm run test:e2e
pnpm run build
```

To exercise the production build at a project subpath, build and run browser checks with
`ASTRO_BASE=/portfolio-v4` and `E2E_PREVIEW=true` set in the environment. The CI workflow
runs unit, build and browser checks in separate jobs, verifies both root and subpath builds,
and uploads Playwright diagnostics as workflow artifacts. The GitHub Pages workflow
deploys the production build to `https://jan-wagenaar.github.io/portfolio-v4/` after
pushes to `main`; pull requests are validated by CI but are not deployed. In repository
Settings > Pages, set the build and deployment source to GitHub Actions. Set `E2E_PORT`
to use a different local port for browser checks.

To capture the rebuilt Desk locally, run `pnpm run build`, start
`pnpm run preview -- --host 127.0.0.1 --port 4321`, then run `pnpm run baseline:capture`
in another terminal. It saves screenshots, a motion recording, and measurements under
`docs/baseline/captures/`. For a subpath build, set `BASELINE_URL` to
`http://127.0.0.1:4321/portfolio-v4/` when capturing.

## Fallback backdrop

The page is the fallback for visitors without JavaScript or WebGL, or when the scene fails.
A floor uses a full-page still when both `src/assets/stills/<floor>-wide.webp` (1600×1000)
and `<floor>-narrow.webp` (780×1688, portrait viewports) exist, otherwise the generic
`public/desk.svg` illustration. Owner-approved stills are committed for `desk`, `work`,
`how`, `experience`, `off` and `coffee`; all six floors are wired in.

The temporary loading images in `src/assets/startup-stills/` are captured from this
site's dim first scene frame. After changing scene geometry, rebuild and start the
production preview, then run `pnpm exec node scripts\capture-startup-stills.mjs`.
Set `STARTUP_CAPTURE_URL` for a different preview URL. Review the generated images
before staging them; the ordinary stills remain the no-JavaScript and failure fallback.

## Adding a floor

Add its navigation entry to `src/lib/floors.ts`, then render `Floor` in
`src/pages/index.astro` with the matching entry and index. Place semantic content in its
default slot and optional decorative content in its `scene` slot. Add its wide and narrow
stills under `src/assets/stills/` using the existing floor ID.

Register a matching, ordered scene in `src/scene/floors.ts`. Its lazy loader supplies
`room(kit, dynamicGroup, materials)` and `tile(group, materials)` builders; they may
return animation callbacks. The room callback receives `(time, state, delta)`;
the tile callback receives `(time, live, delta, pose)`, where `pose` contains `free`,
`away`, and `rest` values. The renderer checks that scene and content IDs match. Keep
essential content independent of the scene so the still and no-JavaScript paths work.
Scene setup lives in `officeScene.ts`; `sceneNavigation.ts` controls scroll and rides,
and `sceneRenderer.ts` draws the current scene.

See [integrated verification](docs/baseline/integrated-verification.md), [Desk baseline
evidence](docs/baseline/desk.md), and the [static asset pilot findings](docs/research/prebuilt-assets-pilot.md)
for measurements and open review gates.
