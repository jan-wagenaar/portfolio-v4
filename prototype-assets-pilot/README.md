# Run the asset pilot

From the repository root, run `pnpm run prototype:assets` and open `http://127.0.0.1:4173`. Click **Build pilot assets**, then **Run comparison**. Building and measuring are explicit actions; loading the page no longer writes generated assets or starts benchmarks automatically.

The fixture is a lightweight geometry reconstruction, not an export or copy of the private prototype. Generated assets are ignored under `prototype-assets-pilot/assets/`; detailed trials remain in `prototype-assets-pilot/results/`. Findings, method, and limitations are summarized in [`docs/research/prebuilt-assets-pilot.md`](../docs/research/prebuilt-assets-pilot.md).
