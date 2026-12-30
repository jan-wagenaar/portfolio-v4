import { DESK, roomDesk, tileDesk } from "./desk.js";
import type { FloorDefinition } from "./types";

const WORK = {
  n: 4,
  key: "work",
  name: "Selected work",
  wall: "#2d5080",
  floor: "#3c6596",
  stripe: "#f0a98a",
  shade: "#2b3468",
  amb: 0.34,
  sun: 0.9,
  sunCol: "#fff0bd",
  sunDir: [0.46, 0.8, -0.38],
  win: [-3.6, 5.4, -4.2, 2.8],
  pane: [2.25, 0.5],
  pools: [
    [3.9, 5.2, 5.3, 3, 0.55],
    [2.5, 5, -4.2, 3, 0.55],
    [7.0, 4.6, 1.4, 2.8, 0.45],
  ],
};

const COFFEE = {
  n: 0,
  key: "coffee",
  name: "Coffee",
  wall: "#22355a",
  floor: "#2e4570",
  stripe: "#8fb3b0",
  shade: "#1e2050",
  amb: 0.36,
  sun: 0.22,
  sunCol: "#b9cdf0",
  sunDir: [0.42, 0.72, -0.55],
  win: [-6, 4, -3, 3],
  pane: [2, 0.5],
  pools: [[4.3, 5.2, 5.2, 3.2, 1.0], [2.6, 5, -5.2, 3, 0.7]],
};

const scenes = [
  { palette: DESK, load: async () => ({ room: roomDesk, tile: tileDesk }) },
  {
    palette: WORK,
    load: async () => {
      const { roomWork, tileWork } = await import("./work.js");
      return { room: roomWork, tile: tileWork };
    },
  },
  {
    palette: {
      n: 3,
      key: "how",
      name: "How I work",
      wall: "#8c581b",
      floor: "#a56c25",
      stripe: "#1f5f63",
      shade: "#6d3a55",
      amb: 0.36,
      sun: 0.78,
      sunCol: "#ffe0a0",
      sunDir: [0.5, 0.62, -0.62],
      win: [-5.4, 4.2, -1.4, 4.2],
      pane: [1.6, 0.7],
      pools: [
        [5.4, 5.4, 4.6, 3.2, 0.5],
        [1.6, 5, -5.4, 3, 0.35],
      ],
    },
    load: async () => {
      const { roomHow, tileHow } = await import("./how.js");
      return { room: roomHow, tile: tileHow };
    },
  },
  {
    palette: {
      n: 2,
      key: "experience",
      name: "Experience",
      wall: "#8b3528",
      floor: "#a34733",
      stripe: "#e2a15a",
      shade: "#4d2f63",
      amb: 0.33,
      sun: 0.95,
      sunCol: "#ffbe7a",
      sunDir: [0.56, 0.42, -0.7],
      win: [-7.4, 3.0, 0.2, 5.0],
      pane: [2.6, 0.5],
      pools: [
        [1.6, 6.2, -4.4, 3.2, 0.5],
        [1.8, 5, 2.6, 3, 0.3],
      ],
    },
    load: async () => {
      const { roomExp, tileExp } = await import("./experience.js");
      return { room: roomExp, tile: tileExp };
    },
  },
  {
    palette: {
      n: 1,
      key: "off",
      name: "Off the clock",
      wall: "#5a3154",
      floor: "#6d3f61",
      stripe: "#dd7f5c",
      shade: "#2e2f66",
      amb: 0.36,
      sun: 0.75,
      sunCol: "#ff9a76",
      sunDir: [0.66, 0.27, -0.7],
      win: [-7.8, 2.2, 2.3, 6.2],
      pane: [3.2, 0.42],
      pools: [
        [5.4, 6, 6.2, 3.6, 0.42],
        [1.4, 5, -5.2, 3, 0.5],
      ],
    },
    load: async () => {
      const { roomOff, tileOff } = await import("./off.js");
      return { room: roomOff, tile: tileOff };
    },
  },
  {
    palette: COFFEE,
    load: async () => {
      const { roomCoffee, tileCoffee } = await import("./coffee.js");
      return { room: roomCoffee, tile: tileCoffee };
    },
  },
];

export function loadFloorScenes(): Promise<FloorDefinition[]> {
  return Promise.all(
    scenes.map(async ({ palette, load }) => ({
      ...palette,
      ...(await load()),
    })),
  );
}
