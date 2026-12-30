import { DESK, roomDesk, tileDesk } from "./desk.js";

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
    palette: COFFEE,
    load: async () => {
      const { roomCoffee, tileCoffee } = await import("./coffee.js");
      return { room: roomCoffee, tile: tileCoffee };
    },
  },
];

export function loadFloorScenes() {
  return Promise.all(
    scenes.map(async ({ palette, load }) => ({ ...palette, ...(await load()) })),
  );
}
