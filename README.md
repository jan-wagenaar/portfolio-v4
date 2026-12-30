# Portfolio v4

Static Astro and TypeScript site, currently establishing the privacy-safe Desk baseline.

## Local development

Requires Node.js 22.12 or newer and pnpm 11.

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm run test:unit
pnpm run test:e2e
pnpm run build
```

To exercise the production build at a project subpath, build and run browser checks with
`ASTRO_BASE=/portfolio-v4` and `E2E_PREVIEW=true` set in the environment. The CI workflow
runs both root and subpath checks. Future deployment intent is GitHub Pages after a merge
to `main`, but Pages configuration and publishing are intentionally deferred until the
owner initiates that work.

To capture the rebuilt Desk locally, run `pnpm run build`, start
`pnpm run preview -- --host 127.0.0.1 --port 4321`, then run `pnpm run baseline:capture`
in another terminal. It saves privacy-safe screenshots, a short motion recording, and
measurements under `docs/baseline/captures/`.

See [Desk baseline evidence](docs/baseline/desk.md) and the [existing static asset pilot
findings](docs/research/prebuilt-assets-pilot.md) for what has and has not been measured.
