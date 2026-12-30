import { defineConfig } from "astro/config";
import { normalizeBasePath } from "./src/lib/site-base";

export default defineConfig({
  base: normalizeBasePath(process.env.ASTRO_BASE),
  output: "static",
});
