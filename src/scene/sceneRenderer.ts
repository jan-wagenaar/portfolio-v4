import * as THREE from "three";
import { V } from "./geometry";
import { H, LX, LZ, TZ } from "./desk";
import { grainMask, grainSide, hiddenMaterial, shared } from "./materials";
import { rideEase } from "./rideGeometry";
import { DIM } from "./sceneLighting";
import { createViewMotion } from "./viewMotion";
import type { ScenePose } from "./rideGeometry";
import type { FloorDefinition, SceneState } from "./types";
import type { createFloors } from "./floorScene";
import type { createLift } from "./liftScene";
import type { createSceneLighting } from "./sceneLighting";
import type { createSceneNavigation } from "./sceneNavigation";

interface FloorCopy {
  id: string;
  el: HTMLElement;
  top: number;
}

interface Viewport {
  headH: number;
  HT: number;
  px: number;
  cR: number;
  cU: number;
  lampH: number;
  narrow: boolean;
  dpr: number;
  workHeight: number;
  barHeight: number;
}

interface RendererOptions {
  root: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  cam: THREE.OrthographicCamera;
  floors: Awaited<ReturnType<typeof createFloors>>["floors"];
  definitions: FloorDefinition[];
  liftScene: Awaited<ReturnType<typeof createLift>>;
  lighting: Awaited<ReturnType<typeof createSceneLighting>>;
  lanU: { closed: THREE.IUniform<number>; on: THREE.IUniform<number> };
  still: MediaQueryList;
  state: SceneState;
  copies: FloorCopy[];
  navigation: ReturnType<typeof createSceneNavigation>;
  viewport: () => Viewport;
}

const { clamp, lerp, smoothstep } = THREE.MathUtils;

export function createSceneRenderer({
  root, renderer, scene, cam, floors, definitions: FLOORS, liftScene, lighting,
  lanU, still, state, copies, navigation, viewport,
}: RendererOptions) {
  const N = FLOORS.length;
  const { group: lift, uniforms: liftU, tiles, lantern } = liftScene;
  const howIndex = copies.findIndex((copy) => copy.id === "how");
  const projectSpots = [[-1, -3.1], [4.7, 1.4], [4, -2.7]];
  const updateViewMotion = createViewMotion();
  const R = V(1, 0, -1).normalize();
  const U = V(-1, 2, -1).normalize();
  const DIR = V(1, 1, 1).normalize();
  let active = -1;
  let aimed = -1;
  const stops = [...root.querySelectorAll<HTMLAnchorElement>(".shaft a")];
  const car = (() => {
    const element = root.querySelector<HTMLElement>(".shaft .car");
    if (!element) throw new Error("Missing scene element: .shaft .car");
    return element;
  })();
  // The next floor is announced on the cut edge of the slab above it.
  const labels = FLOORS.map((f) => {
    const c = document.createElement("canvas"),
      x = c.getContext("2d"),
      font = '600 96px "Familjen Grotesk"',
      label = `${f.n}   ${f.name}`;
    if (!x) throw new Error("Unable to create floor label canvas.");
    x.font = font;
    c.width = Math.ceil(x.measureText(label).width) + 20;
    c.height = 128;
    x.font = font;
    x.fillStyle = "#efe6d2";
    x.textBaseline = "middle";
    x.fillText(label, 6, 68);
    const map = new THREE.CanvasTexture(c);
    map.anisotropy = 8;
    return { map, w: (0.5 * c.width) / c.height };
  });
  function say(f: (typeof floors)[number], i: number, opacity: number, narrow: boolean) {
    f.sign.visible = i < N && opacity > 0.01;
    if (!f.sign.visible) return;
    if (f.says !== i || f.saysNarrow !== narrow) {
      f.says = i;
      f.saysNarrow = narrow;
      const l = labels[i];
      f.sign.material.map = l.map;
      f.sign.material.needsUpdate = true;
      f.sign.scale.z = l.w;
      f.sign.position.z = narrow ? 4.4 : 2.25 - l.w / 2;
    }
    f.sign.material.opacity = opacity;
  }

  const K = V(0, 0, 0),
    col = new THREE.Color(),
    col2 = new THREE.Color(),
    pools = floors.map((f) => [...f.u.uPoolI.value]),
    shift = new THREE.Matrix4();
  function place(f: (typeof floors)[number], y: number) {
    if (f.y === y) return;
    f.y = y;
    f.g.position.y = y;
    f.u.uBase.value = y;
    f.u.uSunM.value
      .copy(f.sunM)
      .multiply(shift.makeTranslation(0, f.base - y, 0));
    dirtyLift = true;
  }
  const dims = getComputedStyle(root),
    dim = new THREE.Color(dims.getPropertyValue("--dim").trim() || "#10201d");

  function act(s: ScenePose, T: number, live: boolean, dt: number) {
    const t = tiles[s.tile],
      free = s.tile === s.up ? 1 - rideEase(s.t, 0.02, 0.15) : rideEase(s.t, 0.88, 1);
    t.out = t.up?.(T, live, dt, {
      free,
      away: !!s.away,
      rest: navigation.calm || still.matches,
    });
    navigation.markActive();
  }
  function showFloors(s: ScenePose, narrow: boolean) {
    const y1 = s.y0 - H,
      blend = s.old >= 0;
    // The floors in this shot; everything else is out of the picture.
    const shown = new Map([
      [s.up, s.y0],
      [s.lo, y1],
    ]);
    if (s.camY < y1 + 7 && s.lo + 1 < N) shown.set(s.lo + 1, y1 - H);
    if (blend) shown.set(s.old, s.oldUp ? s.y0 : y1);
    const fresh = s.oldUp ? s.up : s.lo;
    floors.forEach((f) => {
      const y = shown.get(f.i);
      f.g.visible = y !== undefined;
      if (y === undefined) return;
      place(f, y);
      grainSide(
        f.mats,
        blend ? (f.i === s.old ? -1 : f.i === fresh ? 1 : 0) : 0,
      );
    });
    grainMask.visible = blend;
    grainMask.material.uniforms.uMix.value = s.mix;
    floors.forEach((f) => {
      if (f.g.visible)
        f.i === s.up
          ? say(
              f,
              s.renames && s.mix < 0.5 ? s.old : s.says,
              s.renames ? Math.abs(1 - 2 * s.mix) : 1,
              narrow,
            )
          : say(
              f,
              f.i + 1,
              blend && (f.i === s.old || f.i === fresh)
                ? f.i === s.old
                  ? 1 - s.mix
                  : s.mix
                : 1,
              narrow,
            );
    });
    return { shown, blend, fresh };
  }

  function updateLift(s: ScenePose, T: number, dt: number, view: Viewport) {
    lift.position.set(LX, s.cabin, LZ);
    const full = 4.1,
      hgt = lerp(0.42, full, s.close),
      low = lerp(
        view.lampH + (view.narrow && FLOORS[s.tile].key === "coffee" ? 0.6 : 0),
        0.03,
        s.close,
      );
    lantern.setPose(low, hgt);
    lanU.closed.value = s.close;
    const fu = floors[s.tile].u;
    tiles.forEach((t, i) => {
      t.g.visible = i === s.tile;
    });
    const live = !still.matches && s.close < 0.6;
    act(s, T, live, dt);
    const ghost = s.close > 0.02;
    tiles[s.tile].ghosts.forEach((g) => {
      g.visible = ghost;
    });
    if (liftU.uIndex.value !== s.tile || dirtyLift) {
      for (const k of ["uIndex", "uBase", "uAmb", "uSun"] as const)
        liftU[k].value = fu[k].value;
      liftU.uSunDir.value.copy(fu.uSunDir.value);
      liftU.uSunCol.value.copy(fu.uSunCol.value);
      liftU.uShade.value.copy(fu.uShade.value);
      liftU.uWin.value.copy(fu.uWin.value);
      liftU.uPane.value.copy(fu.uPane.value);
      liftU.tSun.value = fu.tSun.value;
      liftU.uSunM.value = fu.uSunM.value;
      liftU.uPools.value = fu.uPools.value;
      liftU.uPoolI.value = fu.uPoolI.value;
      dirtyLift = false;
    }
    const rel = s.cabin - s.y0;
    lantern.hidden.visible = rel < -0.15 && rel > -13;
    hiddenMaterial.uniforms.uSlab.value.set(s.y0, smoothstep(-rel, 4.6, 6));
    shared.uLamp.value.set(LX, s.cabin + low + 0.1, LZ, 1.05 * (1 - s.close));
    shared.uLantern.value.set(LX, s.cabin + 1.5, LZ, s.close);
  }

  function updateRooms(s: ScenePose, T: number, dt: number) {
    floors.forEach((f) => {
      if (!f.g.visible) return;
      const above = f.y - s.cabin,
        shut =
          f.y > s.cabin + 0.01
            ? smoothstep(above, 4.6, 6)
            : f.y < s.cabin - 0.01
              ? 1
              : 0;
      f.leaves.forEach((l) => {
        l.visible = shut > 0.001;
        l.position.z = l.userData.s * (TZ / 4 + (1 - shut) * (TZ / 2 + 0.02));
        if (shut < 1) l.position.y = -0.012;
        else l.position.y = -0.002;
      });
      const near = clamp(1.35 - Math.abs(above) / 7, 0.25, 1);
      const iP = f.u.uPoolI.value;
      for (let j = 0; j < 4; j++) {
        const pick =
          f.f.key === "work" && state.sel >= 0
            ? state.sel === j
              ? 1.75
              : 0.35
            : 1;
        iP[j] += (pools[f.i][j] * near * pick - iP[j]) * Math.min(1, dt * 7);
      }
      state.reducedMotion = still.matches;
      f.update?.(T, state, dt);
    });
  }

  function renderShadows(s: ScenePose, blend: boolean) {
    const near = s.cabin > s.y0 - H / 2 ? s.up : s.lo;
    shared.uDynFloor.value = near;
    const af = floors[near];
    const vis = floors.map((f) => f.g.visible);
    floors.forEach((f) => {
      f.g.visible = f.i === near;
    });
    grainMask.visible = false;
    lighting.renderDynamic(af);
    floors.forEach((f, i) => {
      f.g.visible = vis[i];
    });
    grainMask.visible = blend;
  }

  function renderCamera(s: ScenePose, dt: number, view: Viewport, rideTarget: number | null, position: number) {
    const { HT, px, cR, cU, dpr, workHeight, barHeight, narrow } = view;
    const howCopy = copies[howIndex];
    const howPanTarget = howCopy && narrow && rideTarget === null && Math.abs(position - howIndex) < 0.2
      ? clamp(howCopy.top + howCopy.el.offsetHeight + 58 - (HT / 2 - (0.45 - cU) * px), 0, 64) / px
      : 0;
    const spot = narrow && rideTarget === null && Math.abs(position - 1) < 0.2 && projectSpots[state.open];
    const middle = (copies[1].top + workHeight + HT - barHeight) / 2;
    const pan = updateViewMotion({
      how: howPanTarget,
      r: spot ? spot[0] - cR : 0,
      u: spot ? spot[1] - cU + (middle - HT / 2) / px : 0,
    }, dt, still.matches);
    if (pan.moving) navigation.keepMoving();
    const unit = 1 / (px * dpr),
      camU = Math.round((cU + pan.how + s.camY * 0.8164966) / unit) * unit,
      camR = Math.round((cR + pan.r) / unit) * unit,
      panU = Math.round(pan.u / unit) * unit;
    K.set(0, 0, 0).addScaledVector(R, camR).addScaledVector(U, camU + panU);
    cam.position.copy(K).addScaledVector(DIR, 90);
    cam.lookAt(K);
    cam.updateMatrixWorld();
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
    return camU;
  }

  function positionCopy(
    s: ScenePose,
    view: Viewport,
    camU: number,
    rideTarget: number | null,
    visibility: ReturnType<typeof showFloors>,
  ) {
    const { headH, HT, px, cU, narrow } = view;
    const { shown, blend, fresh } = visibility;
    copies.forEach((c, i) => {
      const f = floors[i],
        y = -((rideTarget !== null ? f.y : f.base) * 0.8164966 + cU - camU) * px,
        out = rideTarget !== null && !shown.has(i),
        part = blend ? (i === s.old ? 1 - s.mix : i === fresh ? s.mix : 1) : 1,
        o = out
          ? 0
          : part * (narrow ? 1 - smoothstep(Math.abs(y) / HT, 0.02, 0.2) : 1);
      c.el.style.transform = `translate3d(0,${out ? -4 * HT : y.toFixed(2)}px,0)`;
      c.el.style.visibility = "visible";
      c.el.style.opacity = o === 1 ? "" : o.toFixed(3);
      c.el.style.setProperty(
        "--cut",
        `${Math.max(-60, headH - c.top - y).toFixed(1)}px`,
      );
    });
  }

  function updateChrome(
    s: ScenePose,
    blend: boolean,
    rideTarget: number | null,
    position: number,
  ) {
    const at = rideTarget !== null ? rideTarget : clamp(Math.round(position), 0, N - 1);
    const down = (s.y0 - s.camY) / H;
    col.set(FLOORS[s.up].wall);
    col2.set(FLOORS[s.lo].wall);
    if (blend)
      (s.oldUp ? col : col2).lerp(
        new THREE.Color(FLOORS[s.old].wall),
        1 - s.mix,
      );
    col.lerp(col2, smoothstep(down, 0.3, 0.7));
    if (shared.uPower.value < 1)
      col.lerp(dim, 1 - smoothstep(shared.uPower.value, DIM, 1));
    root.style.setProperty("--wall", `#${col.getHexString()}`);
    car.style.setProperty(
      "--at",
      ((s.at >= 0 ? s.at : (s.y0 - s.cabin) / H + s.up) / (N - 1)).toFixed(4),
    );
    root.classList.toggle("top", (s.at >= 0 ? s.at : position) < 0.45);
    const aim = rideTarget !== null ? navigation.destination : -1;
    if (aim !== aimed) {
      aimed = aim;
      stops.forEach((x, i) => x.classList.toggle("next", i === aim));
    }
    if (at !== active) {
      active = at;
      stops.forEach((x, i) =>
        i === at
          ? x.setAttribute("aria-current", "location")
          : x.removeAttribute("aria-current"),
      );
      if (rideTarget === null) navigation.setHash(at);
    }
  }

  function render(s: ScenePose, T: number, dt: number) {
    const view = viewport();
    const rideTarget = navigation.rideTarget;
    const position = navigation.position;
    const visibility = showFloors(s, view.narrow);
    updateLift(s, T, dt, view);
    updateRooms(s, T, dt);
    renderShadows(s, visibility.blend);
    const camU = renderCamera(s, dt, view, rideTarget, position);
    positionCopy(s, view, camU, rideTarget, visibility);
    updateChrome(s, visibility.blend, rideTarget, position);
  }
  let dirtyLift = true;
  return render;
}
