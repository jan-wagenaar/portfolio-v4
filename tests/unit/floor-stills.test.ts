import { describe, expect, it } from "vitest";
import { FLOOR_IDS, resolveStill } from "../../src/lib/floor-stills";

describe("floor stills", () => {
  const files = {
    "../assets/stills/desk-wide.webp": "/_astro/desk-wide.abc.webp",
    "../assets/stills/desk-narrow.webp": "/_astro/desk-narrow.def.webp",
    "../assets/stills/work-wide.webp": "/_astro/work-wide.ghi.webp",
  };

  it("returns both framings of the requested floor", () => {
    expect(resolveStill("desk", files)).toEqual({
      wide: "/_astro/desk-wide.abc.webp",
      narrow: "/_astro/desk-narrow.def.webp",
    });
  });

  it("falls back when a floor is missing either framing", () => {
    expect(resolveStill("work", files)).toBeUndefined();
    expect(resolveStill("coffee", files)).toBeUndefined();
  });

  it("has a committed still for every floor", () => {
    const committed = import.meta.glob<string>("../../src/assets/stills/*.webp", {
      eager: true,
      query: "?url",
      import: "default",
    });

    expect(FLOOR_IDS.filter((floor) => !resolveStill(floor, committed))).toEqual([]);
  });
});
