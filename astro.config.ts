import { defineConfig } from "astro/config";
import { normalizeBasePath } from "./src/lib/site-base";

export default defineConfig({
  site: "https://jan-wagenaar.github.io",
  base: normalizeBasePath(process.env.ASTRO_BASE),
  devToolbar: { enabled: process.env.ASTRO_DEV_TOOLBAR !== "false" },
  output: "static",
});
