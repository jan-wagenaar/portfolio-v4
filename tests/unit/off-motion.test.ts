import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { tileOff } from "../../src/scene/off.js";

describe("cycling scene", () => {
  it("does not animate while the scene clock is stopped", () => {
    const group = new THREE.Group();
    const materials = {
      surface: new THREE.MeshBasicMaterial(),
      line: new THREE.LineBasicMaterial(),
    };
    const animate = tileOff(group, materials);
    animate(0, false, 0.016);
    const pose = () => {
      const rotations: number[] = [];
      group.traverse((object) =>
        rotations.push(object.rotation.x, object.rotation.y, object.rotation.z),
      );
      return rotations;
    };
    const before = pose();
    for (let frame = 0; frame < 60; frame++) animate(0, false, 0.016);
    expect(pose()).toEqual(before);
  });
});
