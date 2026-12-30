import * as THREE from "three";
import { V } from "./geometry";
import { bakeContact, depthTarget, renderDepth, shared } from "./materials";
import type { createFloors } from "./floorScene";

type Floors = Awaited<ReturnType<typeof createFloors>>["floors"];

export const DIM = 0.12;

function layerCamera(layer: number, render: () => void) {
  const prototype = THREE.OrthographicCamera.prototype;
  const update = prototype.updateMatrixWorld;
  prototype.updateMatrixWorld = function (force) {
    this.layers.set(layer);
    update.call(this, force);
  };
  try {
    render();
  } finally {
    prototype.updateMatrixWorld = update;
  }
}

export async function createSceneLighting(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  lift: THREE.Group,
  floors: Floors,
) {
  for (const floor of floors) {
    await new Promise<void>((resolve) => setTimeout(resolve));
    lift.visible = false;
    floors.forEach((f) => { f.g.visible = f.i === floor.i; });
    const target = depthTarget(2048);
    layerCamera(2, () => {
      renderDepth(renderer, scene, target, floor.u.uSunDir.value,
        V(3.6, floor.base + 1.6, -0.6), 11.5, floor.u.uSunM.value);
      floor.u.tSun.value = target.depthTexture;
      floor.u.tAoF.value = bakeContact(renderer, scene, "y", floor.base);
      floor.u.tAoW.value = bakeContact(renderer, scene, "x", floor.base);
    });
    floor.sunM = floor.u.uSunM.value.clone();
  }
  const dynamicTarget = depthTarget(1536);
  shared.tDyn.value = dynamicTarget.depthTexture;
  lift.visible = true;
  floors.forEach((floor) => { floor.g.visible = true; });
  return {
    renderDynamic(floor: Floors[number]) {
      layerCamera(3, () => renderDepth(renderer, scene, dynamicTarget,
        floor.u.uSunDir.value, V(4.2, floor.y + 1.4, 0), 7.5, shared.uDynM.value));
    },
  };
}
