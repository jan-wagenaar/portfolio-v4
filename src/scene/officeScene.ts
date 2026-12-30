import * as THREE from "three";
import {
  shared,
  lanternMaterial,
  grainMask,
  warmUp,
} from "./materials.js";
import { H } from "./desk.js";
import { loadFloorScenes } from "./floors";
import { officeLayout } from "./officeLayout";
import { createClockTicker } from "./clockTicker";
import { createFloors } from "./floorScene";
import { createLift } from "./liftScene";
import { createSceneLighting, DIM } from "./sceneLighting";
import { startSceneLoop } from "./sceneLoop";
import { createSceneNavigation } from "./sceneNavigation";
import { createSceneRenderer } from "./sceneRenderer";

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): T => {
    const element = r.querySelector<T>(s);
    if (!element) throw new Error(`Missing scene element: ${s}`);
    return element;
  },
  $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];

const { lerp, smoothstep } = THREE.MathUtils;
export async function startOfficeScene(canvas: HTMLCanvasElement, onReady: () => void) {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const params = new URLSearchParams(location.search);
  const state = {
    sel: -1,
    open: -1,
    tool: $$(".tools button").findIndex((button) => button.getAttribute("aria-pressed") === "true"),
    reducedMotion: still.matches,
  };
  document.addEventListener("how-selection", (event) => {
    if (event instanceof CustomEvent && typeof event.detail === "number") state.tool = event.detail;
  });
  const FLOORS = await loadFloorScenes(),
    N = FLOORS.length;
  const copies = $$(".floor").map((s) => ({ s, el: $(".copy", s), id: s.id, top: 0 }));
  if (N < 2 || copies.length !== N || FLOORS.some((floor, i) => floor.key !== copies[i].id || !copies[i].el)) {
    throw new Error("Floor content and scene registrations must match in order.");
  }
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    stencil: true,
    powerPreference: "high-performance",
  });
  let contextLost = false;
  function failScene(message: string, error: unknown) {
    const activeLink = document.querySelector<HTMLAnchorElement>(".shaft a[aria-current]");
    const activeFloor = root.classList.contains("live")
      ? copies.find(({ id }) => `#${id}` === (activeLink?.hash || location.hash))?.s
      : null;
    contextLost = true;
    delete canvas.dataset.ready;
    root.classList.remove("live", "desk-scene-loading");
    for (const copy of $$(".floor .copy")) {
      copy.style.removeProperty("transform");
      copy.style.removeProperty("visibility");
      copy.style.removeProperty("opacity");
    }
    activeFloor?.scrollIntoView({ behavior: "instant" });
    console.error(message, error);
    dispatchEvent(new Event("scroll"));
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    failScene("Office graphics context lost; showing the stills.", event);
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true;
  const lanU = { closed: { value: 0 }, on: { value: 1 } },
    paper = lanternMaterial(lanU);
  warmUp(renderer, paper);
  await Promise.race([
    document.fonts.load('600 40px "Familjen Grotesk"'),
    new Promise<void>((r) => setTimeout(r, 1500)),
  ]);
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
  cam.layers.enable(1);
  /* ---------- floors ---------- */
  const { floors, hands } = await createFloors(FLOORS, scene);

  /* ---------- lift ---------- */
  const liftScene = await createLift(FLOORS, scene, paper);
  const { group: lift, tiles } = liftScene;

  /* ---------- baked light ---------- */
  const lighting = await createSceneLighting(renderer, scene, lift, floors);

  /* ---------- view ---------- */
  scene.add(grainMask);
  let headH = 70,
    W = 0,
    HT = 0,
    px = 100,
    cR = 0,
    cU = 0,
    lampH = 4.5,
    narrow = false,
    dpr = 1;

  let workHeight = copies[1].el.offsetHeight,
    barHeight = 0;
  const projectSize = new ResizeObserver(() => {
    workHeight = copies[1].el.offsetHeight;
  });
  projectSize.observe(copies[1].el);

  function resize() {
    const w = root.clientWidth,
      h = innerHeight;
    if (w === W && Math.abs(h - HT) < 90 && narrow) return;
    W = w;
    HT = h;
    let view, leg;
    ({ narrow, view, px, cR, cU, leg } = officeLayout());
    const wide = w / px;
    dpr = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.75);
    const cap = params.has("maxpx") ? 4e7 : 5.2e6;
    if (params.has("maxpx")) dpr = devicePixelRatio;
    if (w * h * dpr * dpr > cap) dpr = Math.sqrt(cap / (w * h));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    shared.uPx.value = px * dpr;
    shared.uCell.value = Math.max(1, Math.round(dpr * 1.05));
    cam.left = -wide / 2;
    cam.right = wide / 2;
    cam.top = view / 2;
    cam.bottom = -view / 2;
    cam.updateProjectionMatrix();
    lampH = narrow ? 3.8 : 4.5;
    headH = $("header").offsetHeight;
    barHeight = $(".shaft").offsetHeight;
    copies.forEach((c) => {
      c.top = parseFloat(getComputedStyle(c.el).top) || 0;
    });
    navigation.setLeg(leg);
  }

  const navigation = createSceneNavigation({
    root, still, copies, tileOut: (i) => tiles[i].out || 0,
    contextLost: () => contextLost, floorHeight: H,
  });
  const tick = createClockTicker(hands, still);
  const render = createSceneRenderer({
    root, renderer, scene, cam, floors, definitions: FLOORS, liftScene, lighting,
    lanU, still, state, copies, navigation,
    viewport: () => ({ headH, HT, px, cR, cU, lampH, narrow, dpr, workHeight, barHeight }),
  });

  /* ---------- frame ---------- */
  let power = still.matches || params.has("p") ? 1 : 0,
    clockT = 0;
  function frame(now: number): boolean {
    if (contextLost) return false;
    const result = navigation.step(now, power);
    if (!result) return true;
    const { dt, shot } = result;
    clockT += still.matches ? 0 : dt;
    shared.uTime.value = clockT;
    tick();
    if (power < 1) power = Math.min(1, power + dt / 1.7);
    // The lights come up in one even fade.
    shared.uPower.value =
      power >= 1 ? 1 : lerp(DIM, 1, smoothstep(power, 0, 1));
    render(shot, clockT, dt);
    return true;
  }

  const projects = $$<HTMLDetailsElement>("#work details.project");
  state.open = projects.findIndex((project) => project.open);
  state.sel = state.open;
  document.addEventListener("project-selection", (event) => {
    if (contextLost) return;
    if (!(event instanceof CustomEvent) || typeof event.detail?.open !== "number" || typeof event.detail?.selected !== "number") return;
    state.open = event.detail.open;
    state.sel = event.detail.selected;
    navigation.wake();
  });

  addEventListener("resize", () => {
    if (contextLost || !root.classList.contains("live")) return;
    resize();
    navigation.resize();
  });
  resize();
  await renderer.compileAsync(scene, cam);
  if (contextLost) return;
  root.classList.add("live");
  W = 0;
  resize();
  navigation.initialize();
  if (root.classList.contains("scene-startup-timeout")) power = 1;
  shared.uPower.value = power >= 1 ? 1 : DIM;
  tick();
  render(navigation.initialPose(), 0, 0.016);
  if (contextLost) return;
  root.classList.add("live");
  root.classList.remove("desk-scene-loading");
  onReady();
  canvas.dataset.ready = "true";
  if (!params.has("freeze"))
    setTimeout(
      () => {
        navigation.start(performance.now());
        startSceneLoop(frame, failScene, () => contextLost);
      },
      still.matches ? 0 : 260,
    );
}
