export const FLOOR_IDS = ["desk", "work", "how", "experience", "off", "coffee"] as const;

export type FloorId = (typeof FLOOR_IDS)[number];

export const STILL_SIZES = {
  wide: { width: 1600, height: 1000 },
  narrow: { width: 780, height: 1688 },
} as const;

// A floor uses a still only when both framings exist, so no viewport gets the wrong crop.
export function resolveStill(floor: FloorId, files: Record<string, string>) {
  const find = (framing: keyof typeof STILL_SIZES) =>
    Object.entries(files).find(([file]) => file.endsWith(`/${floor}-${framing}.webp`))?.[1];
  const wide = find("wide");
  const narrow = find("narrow");
  return wide && narrow ? { wide, narrow } : undefined;
}
