import { Jan } from "./person.js";
import type { PersonPose, SceneMaterials } from "./types";

export const HUMAN = 1.35;

export function janAt(
  mats: SceneMaterials,
  x: number,
  z: number,
  ry: number,
  pose: PersonPose,
) {
  const jan = new Jan(mats, pose);
  jan.g.scale.setScalar(HUMAN);
  jan.g.position.set(x, 0, z);
  jan.g.rotation.y = ry;
  return jan;
}
