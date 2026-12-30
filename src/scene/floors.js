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

const scenes = [
  { palette: DESK, load: async () => ({ room: roomDesk, tile: tileDesk }) },
  {
    palette: WORK,
    load: async () => {
      const { roomWork, tileWork } = await import("./work.js");
      return { room: roomWork, tile: tileWork };
    },
  },
];

export function loadFloorScenes() {
  return Promise.all(
    scenes.map(async ({ palette, load }) => ({ ...palette, ...(await load()) })),
  );
}
