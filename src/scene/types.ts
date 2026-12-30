import type { Group, Material } from "three";
import type { Kit } from "./geometry";

export interface SceneMaterials {
  surface: Material;
  line: Material;
}

export type Point3 = readonly [number, number, number];

export interface SceneState {
  sel: number;
  open: number;
  tool: number;
  reducedMotion: boolean;
}

export interface FloorDefinition {
  n: number;
  key: string;
  name: string;
  wall: string;
  floor: string;
  stripe: string;
  shade: string;
  amb: number;
  sun: number;
  sunCol: string;
  sunDir: number[];
  win: number[];
  pane: number[];
  pools?: number[][];
  room: (kit: Kit, dynamic: Group, materials: SceneMaterials) =>
    void | ((time: number, state: SceneState, delta: number) => void);
  tile: (group: Group, materials: SceneMaterials) =>
    void | ((time: number, live: boolean, delta: number, pose: {
      free: number;
      away: boolean;
      rest: boolean;
    }) => number | void);
}

export interface PersonPose {
  hip: Point3;
  hL: Point3;
  hR: Point3;
  fL: Point3;
  fR: Point3;
  head?: Point3;
  lean?: number;
  twist?: number;
  helmet?: boolean;
  brow?: number;
  gripL?: number;
  gripR?: number;
  handL?: string;
  handR?: string;
  dL?: Point3;
  dR?: Point3;
  palmL?: Point3;
  palmR?: Point3;
  eL?: Point3;
  eR?: Point3;
  kL?: Point3;
  kR?: Point3;
  pL?: number;
  pR?: number;
  yL?: number;
  yR?: number;
}
