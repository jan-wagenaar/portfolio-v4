import type { Material } from "three";

export interface SceneMaterials {
  surface: Material;
  line: Material;
}

export type Point3 = readonly [number, number, number];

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
  pL?: number;
  pR?: number;
}
