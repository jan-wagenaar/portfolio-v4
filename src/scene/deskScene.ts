import * as THREE from "three";
import { Kit, V } from "./geometry.js";
import {
  clock,
  DESK,
  H,
  LX,
  LZ,
  roomDesk,
  shell,
  tileDesk,
  TX,
  TZ,
} from "./desk.js";
import { createDeskLantern } from "./lantern.js";
import {
  bakeContact,
  depthTarget,
  floorUniforms,
  lineMaterial,
  renderDepth,
  shared,
  surfaceMaterial,
} from "./materials.js";

const RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const UP = new THREE.Vector3(-1, 2, -1).normalize();
const DIRECTION = new THREE.Vector3(1, 1, 1).normalize();
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const AMSTERDAM_CLOCK = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Amsterdam",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});

function layout(width: number, height: number) {
  const narrow = width / height < 1.12 || (width < 760 && height > 520);
  const view = narrow
    ? THREE.MathUtils.clamp(
        (height / width) * 5,
        height < 720 ? 11.9 + Math.max(0, 664 - height) / 70 : 7.6,
        height < 720 ? 14 : 11,
      )
    : width / height < 1.5
      ? 10.2
      : 8.6;
  const pixelsPerUnit = height / view;
  return {
    narrow,
    view,
    pixelsPerUnit,
    right: narrow ? 2.92 : 2.97 - (0.235 * view * width) / height,
    up: narrow ? view / 2 - 2.79 - 84 / pixelsPerUnit : -0.72,
  };
}

function clockTime(hands: THREE.Object3D[], reducedMotion: boolean) {
  const now = new Date();
  const parts = AMSTERDAM_CLOCK.formatToParts(now);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, Number(value)]),
  );
  const seconds = values.hour * 3600 + values.minute * 60 + values.second;
  const fraction = Math.min(1, now.getMilliseconds() / 160);
  const secondHand =
    seconds - 1 + fraction + 0.5 * Math.sin(fraction * Math.PI) * (1 - fraction);
  hands[0].rotation.x = (-seconds / 43200) * Math.PI * 2;
  hands[1].rotation.x = (-seconds / 3600) * Math.PI * 2;
  hands[2].rotation.x = (-secondHand / 60) * Math.PI * 2;
  hands[2].visible = !reducedMotion;
}

export async function startDeskScene(canvas: HTMLCanvasElement): Promise<void> {
  let contextLost = false;
  let frame: number | null = null;
  canvas.addEventListener("webglcontextlost", () => {
    contextLost = true;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    delete canvas.dataset.ready;
    document.documentElement.classList.remove("desk-scene-loading");
    console.error("Desk graphics context lost; showing the still.");
  });
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    stencil: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
  const uniforms = floorUniforms({ ...DESK, index: 0, base: 0 });
  const materials = {
    surface: surfaceMaterial(uniforms),
    line: lineMaterial(uniforms),
  };

  const architecture = shell(DESK);
  const hands = clock(architecture.kit, materials, -1.02, 3.25);
  const shellMesh = architecture.kit.mesh(materials);
  scene.add(shellMesh, ...hands);

  const room = new Kit();
  for (const side of [-1, 1])
    room.box(
      0.07,
      H - 0.9,
      0.09,
      LX,
      0,
      LZ + side * (TZ / 2 + 0.13),
      "#3a2c22",
      { ao: 1 },
    );
  roomDesk(room);
  const roomMesh = room.mesh(materials);
  scene.add(roomMesh);

  const lift = new THREE.Group();
  lift.position.set(LX, 0, LZ);
  const plate = new Kit();
  plate.box(TX - 0.03, 0.12, TZ - 0.03, 0, -0.118, 0, "#d8a84f", { ao: 1 });
  plate.box(TX - 0.34, 0.004, TZ - 0.34, 0, 0.002, 0, "#cf9c44", { ao: 1 });
  lift.add(plate.mesh(materials));
  const desk = new THREE.Group();
  const animatePerson = tileDesk(desk, materials);
  lift.add(desk);
  const media = matchMedia(REDUCED_MOTION);
  const lantern = createDeskLantern(materials, TX, TZ, 4.5);
  lift.add(lantern.group);
  scene.add(lift);

  const sunTarget = depthTarget(2048);
  const dynamicTarget = depthTarget(1536);
  shared.tDyn.value = dynamicTarget.depthTexture;
  shared.uDynFloor.value = 0;
  shared.uLamp.value.set(LX, 4.6, LZ, 1.05);
  shared.uLantern.value.set(LX, 1.5, LZ, 0);

  shellMesh.visible = false;
  hands.forEach((hand: THREE.Object3D) => {
    hand.visible = false;
  });
  lift.visible = false;
  renderDepth(
    renderer,
    scene,
    sunTarget,
    uniforms.uSunDir.value,
    V(3.6, 1.6, -0.6),
    11.5,
    uniforms.uSunM.value,
  );
  uniforms.tSun.value = sunTarget.depthTexture;
  uniforms.tAoF.value = bakeContact(renderer, scene, "y", 0);
  uniforms.tAoW.value = bakeContact(renderer, scene, "x", 0);
  shellMesh.visible = true;
  hands.forEach((hand: THREE.Object3D) => {
    hand.visible = true;
  });
  lift.visible = true;

  function resize() {
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    const view = layout(width, height);
    const pixelRatio = Math.min(
      devicePixelRatio || 1,
      view.narrow ? 2 : 1.75,
      Math.sqrt(5.2e6 / (width * height)),
    );
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    shared.uPx.value = view.pixelsPerUnit * pixelRatio;
    shared.uCell.value = Math.max(1, Math.round(pixelRatio * 1.05));
    camera.left = -width / view.pixelsPerUnit / 2;
    camera.right = -camera.left;
    camera.top = view.view / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const unit = 1 / (view.pixelsPerUnit * pixelRatio);
    const target = new THREE.Vector3()
      .addScaledVector(RIGHT, Math.round(view.right / unit) * unit)
      .addScaledVector(UP, Math.round(view.up / unit) * unit);
    camera.position.copy(target).addScaledVector(DIRECTION, 90);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    lantern.group.position.y = view.narrow ? -0.7 : 0;
    shared.uLamp.value.y = view.narrow ? 3.9 : 4.6;
  }
  resize();
  let elapsed = 0;
  let previous = performance.now();
  function scheduleRender() {
    if (frame === null && !document.hidden && !contextLost)
      frame = requestAnimationFrame(render);
  }
  function render(now: number) {
    frame = null;
    const delta = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    if (!media.matches) elapsed += delta;
    const power = media.matches
      ? 1
      : THREE.MathUtils.smoothstep(Math.min(elapsed / 1.7, 1), 0, 1);
    shared.uPower.value = THREE.MathUtils.lerp(0.12, 1, power);
    shared.uTime.value = elapsed;
    animatePerson(elapsed, !media.matches);
    clockTime(hands, media.matches);
    shellMesh.visible = roomMesh.visible = false;
    lantern.rope.visible = false;
    renderDepth(
      renderer,
      scene,
      dynamicTarget,
      uniforms.uSunDir.value,
      V(4.2, 1.4, 0),
      7.5,
      shared.uDynM.value,
    );
    shellMesh.visible = roomMesh.visible = true;
    lantern.rope.visible = true;
    renderer.render(scene, camera);
    canvas.dataset.ready = "true";
    document.documentElement.classList.remove("desk-scene-loading");
    if (!media.matches) scheduleRender();
  }
  shared.uPower.value = media.matches ? 1 : 0.12;
  await renderer.compileAsync(scene, camera);
  if (contextLost) return;
  addEventListener("resize", () => {
    resize();
    scheduleRender();
  });
  document.addEventListener("visibilitychange", () => {
    previous = performance.now();
    scheduleRender();
  });
  media.addEventListener("change", () => {
    previous = performance.now();
    scheduleRender();
  });
  scheduleRender();
}
