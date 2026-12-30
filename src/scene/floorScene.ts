import * as THREE from "three";
import { Kit } from "./geometry";
import { clock, D, H, LX, LZ, shell, SLAB, TZ } from "./desk";
import { floorUniforms, lineMaterial, surfaceMaterial } from "./materials";
import type { FloorDefinition } from "./types";

export function setLayer(object: THREE.Object3D, layer: number) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData.ghost) child.layers.enable(layer);
  });
}

function buildFloor(f: FloorDefinition, i: number, scene: THREE.Scene) {
  const base = -i * H;
  const u = floorUniforms({ ...f, index: i, base });
  const mats = { surface: surfaceMaterial(u), line: lineMaterial(u) };
  const g = new THREE.Group();
  g.position.y = base;
  const sh = shell(f);
  const hands = clock(sh.kit, mats, f.n === 2 ? -1.25 : -1.02, 3.25);
  const arch = sh.kit.mesh(mats);
  const room = new Kit();
  for (const s of [-1, 1])
    room.box(0.07, H - SLAB, 0.09, LX, 0, LZ + s * (TZ / 2 + 0.13), "#3a2c22", { ao: 1 });
  const dyn = new THREE.Group();
  dyn.add(...hands);
  const update = f.room(room, dyn, mats);
  const fixed = room.mesh(mats);
  const leaves = sh.leaves.map(({ kit, s }) => {
    const m = kit.mesh(mats);
    m.position.set(LX, -0.004, 0);
    m.userData.s = s;
    g.add(m);
    return m;
  });
  setLayer(fixed, 2);
  setLayer(dyn, 3);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.5).rotateY(Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  sign.position.set(D + 0.012, -SLAB / 2, 0);
  sign.visible = false;
  g.add(arch, fixed, dyn, sign);
  scene.add(g);
  return {
    floor: {
      f, i, base, y: base, u, mats, g, fixed, dyn, leaves, update, sign,
      says: -1, saysNarrow: false, sunM: new THREE.Matrix4(),
    },
    hands,
  };
}

export async function createFloors(definitions: FloorDefinition[], scene: THREE.Scene) {
  const floors: ReturnType<typeof buildFloor>["floor"][] = [];
  const hands: ReturnType<typeof buildFloor>["hands"][] = [];
  for (const [i, definition] of definitions.entries()) {
    const floor = buildFloor(definition, i, scene);
    floors.push(floor.floor);
    hands.push(floor.hands);
    await new Promise<void>((resolve) => setTimeout(resolve));
  }
  return { floors, hands };
}
