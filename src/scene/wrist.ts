import { Vector3 } from "three";

export function wrist(to: Vector3, direction: Vector3, palm: Vector3, offset: readonly [number, number, number]): Vector3 {
  const y = direction.clone().normalize();
  const x = palm.clone().addScaledVector(y, -y.dot(palm)).normalize();
  const z = new Vector3().crossVectors(x, y);
  return to.clone()
    .addScaledVector(x, -offset[0])
    .addScaledVector(y, -offset[1])
    .addScaledVector(z, -offset[2]);
}
