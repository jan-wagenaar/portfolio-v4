export function normalizeBasePath(configuredBase?: string): string {
  const segments = configuredBase?.trim().split("/").filter(Boolean) ?? [];
  return segments.length ? `/${segments.join("/")}` : "/";
}

export function siteAssetPath(path: string, configuredBase?: string): string {
  const basePath = normalizeBasePath(configuredBase);
  const assetPath = path.split("/").filter(Boolean).join("/");
  return `${basePath === "/" ? "" : basePath}/${assetPath}`;
}
