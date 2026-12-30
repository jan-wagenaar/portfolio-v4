import { describe, expect, it } from "vitest";
import { normalizeBasePath, siteAssetPath } from "../../src/lib/site-base";

describe("site subpath paths", () => {
  it("normalizes the root and project base without doubled separators", () => {
    expect(normalizeBasePath("/")).toBe("/");
    expect(normalizeBasePath("/portfolio-v4/")).toBe("/portfolio-v4");
    expect(normalizeBasePath("portfolio-v4")).toBe("/portfolio-v4");
  });

  it("resolves local assets under the configured project base", () => {
    expect(siteAssetPath("/desk.svg", "/")).toBe("/desk.svg");
    expect(siteAssetPath("/desk.svg", "/portfolio-v4/")).toBe("/portfolio-v4/desk.svg");
  });
});
