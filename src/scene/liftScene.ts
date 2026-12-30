import * as THREE from "three";
import { Kit } from "./geometry";
import { TX, TZ } from "./desk";
import { setLayer } from "./floorScene";
import { createLantern } from "./lantern";
import { floorUniforms, lineMaterial, silhouetteMaterial, surfaceMaterial } from "./materials";
import type { FloorDefinition } from "./types";

export async function createLift(definitions: FloorDefinition[], scene: THREE.Scene, paper: THREE.Material) {
  const uniforms = floorUniforms({ ...definitions[0], index: 0, base: 0 });
  const mats = { surface: surfaceMaterial(uniforms), line: lineMaterial(uniforms) };
  const group = new THREE.Group();
  scene.add(group);
  const plate = new Kit();
  plate.box(TX - 0.03, 0.12, TZ - 0.03, 0, -0.118, 0, "#d8a84f", { ao: 1 });
  plate.box(TX - 0.34, 0.004, TZ - 0.34, 0, 0.002, 0, "#cf9c44", { ao: 1 });
  group.add(plate.mesh(mats));
  const tiles: {
    g: THREE.Group;
    up: ReturnType<FloorDefinition["tile"]>;
    ghosts: THREE.Mesh[];
    out?: number | void;
  }[] = [];
  for (const { tile } of definitions) {
    await new Promise<void>((resolve) => setTimeout(resolve));
    const g = new THREE.Group();
    const up = tile(g, mats);
    const meshes: THREE.Mesh[] = [];
    g.traverse((m) => {
      if (m instanceof THREE.Mesh && !(m instanceof THREE.InstancedMesh) && !m.userData.plain) meshes.push(m);
    });
    const ghosts = meshes.map((m) => {
      const ghost = new THREE.Mesh(m.geometry, silhouetteMaterial);
      ghost.renderOrder = 5;
      ghost.userData.ghost = true;
      m.add(ghost);
      return ghost;
    });
    group.add(g);
    tiles.push({ g, up, ghosts });
  }
  const lantern = createLantern(mats, paper, TX, TZ);
  group.add(lantern.group);
  setLayer(group, 3);
  lantern.rope.layers.disable(3);
  lantern.hidden.layers.disable(3);
  return { group, uniforms, tiles, lantern };
}
