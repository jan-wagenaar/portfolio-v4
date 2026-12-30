import * as THREE from "three";
import {
  shared,
  floorUniforms,
  surfaceMaterial,
  lineMaterial,
  lanternMaterial,
  silhouetteMaterial,
  hiddenMaterial,
  depthTarget,
  renderDepth,
  bakeContact,
  grainMask,
  grainSide,
  warmUp,
} from "./materials.js";
import { Kit, V } from "./geometry.js";
import { shell, clock, D, SLAB, H, LX, LZ, TX, TZ } from "./desk.js";
import { loadFloorScenes } from "./floors.js";
import { officeLayout } from "./officeLayout.js";
import { createLantern } from "./lantern.js";
import { createRideGeometry } from "./rideGeometry.js";

const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { clamp, lerp, smoothstep } = THREE.MathUtils;
export async function startOfficeScene(canvas) {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const params = new URLSearchParams(location.search),
    DIM = 0.12;
  const state = {
    sel: -1,
    open: -1,
    tool: $$(".tools button").findIndex((button) => button.getAttribute("aria-pressed") === "true"),
    reducedMotion: still.matches,
  };
  document.addEventListener("how-selection", (event) => {
    state.tool = event.detail;
  });
  const FLOORS = await loadFloorScenes(),
    N = FLOORS.length;
  const geometry = createRideGeometry(N, H);
  const { ease, pose, route, duration: time } = geometry;
  const between = (position) => geometry.between(position, still.matches);
  const byScroll = (position) => geometry.at(position, still.matches);
  const copies = $$(".floor").map((s) => ({ s, el: $(".copy", s), id: s.id }));
  const howIndex = copies.findIndex((copy) => copy.id === "how");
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
  function failScene(message, error) {
    const activeLink = $(".shaft a[aria-current]");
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
    new Promise((r) => setTimeout(r, 1500)),
  ]);
  const breathe = () => new Promise((r) => setTimeout(r));

  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
  cam.layers.enable(1);
  const R = V(1, 0, -1).normalize(),
    U = V(-1, 2, -1).normalize(),
    DIR = V(1, 1, 1).normalize();
  const setLayer = (o, l) =>
    o.traverse((m) => {
      if (m.isMesh && !m.userData.ghost) m.layers.enable(l);
    });

  /* ---------- floors ---------- */
  const floors = [],
    hands = [];
  for (const [i, f] of FLOORS.entries()) {
    floors.push(build(f, i));
    await breathe();
  }
  function build(f, i) {
    const base = -i * H,
      u = floorUniforms({ ...f, index: i, base });
    const mats = { surface: surfaceMaterial(u), line: lineMaterial(u) };
    const g = new THREE.Group();
    g.position.y = base;
    const sh = shell(f, i),
      wallClock = clock(sh.kit, mats, f.n === 2 ? -1.25 : -1.02, 3.25);
    hands.push(wallClock);
    const arch = sh.kit.mesh(mats);
    const room = new Kit();
    for (const s of [-1, 1])
      room.box(
        0.07,
        H - SLAB,
        0.09,
        LX,
        0,
        LZ + s * (TZ / 2 + 0.13),
        "#3a2c22",
        { ao: 1 },
      );
    const dyn = new THREE.Group();
    dyn.add(...wallClock);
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
      f,
      i,
      base,
      y: base,
      u,
      mats,
      g,
      fixed,
      dyn,
      leaves,
      update,
      sign,
      says: -1,
    };
  }

  // The next floor is announced on the cut edge of the slab above it.
  const labels = FLOORS.map((f) => {
    const c = document.createElement("canvas"),
      x = c.getContext("2d"),
      font = '600 96px "Familjen Grotesk"',
      label = `${f.n}   ${f.name}`;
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
  function say(f, i, opacity) {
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

  /* ---------- lift ---------- */
  const liftU = floorUniforms({ ...FLOORS[0], index: 0, base: 0 });
  const liftMats = {
    surface: surfaceMaterial(liftU),
    line: lineMaterial(liftU),
  };
  const lift = new THREE.Group();
  scene.add(lift);
  const plate = new Kit();
  plate.box(TX - 0.03, 0.12, TZ - 0.03, 0, -0.118, 0, "#d8a84f", { ao: 1 });
  plate.box(TX - 0.34, 0.004, TZ - 0.34, 0, 0.002, 0, "#cf9c44", { ao: 1 });
  lift.add(plate.mesh(liftMats));
  const tiles = [];
  for (const { tile: fn } of FLOORS) {
    await breathe();
    const g = new THREE.Group(),
      up = fn(g, liftMats);
    const ghosts = [];
    g.traverse((m) => {
      if (m.isMesh && !m.isInstancedMesh && !m.userData.plain) ghosts.push(m);
    });
    ghosts.forEach((m) => {
      const s = new THREE.Mesh(m.geometry, silhouetteMaterial);
      s.renderOrder = 5;
      s.userData.ghost = true;
      m.add(s);
    });
    lift.add(g);
    tiles.push({ g, up, ghosts: ghosts.map((m) => m.children.at(-1)) });
  }
  const lantern = createLantern(liftMats, paper, TX, TZ);
  lift.add(lantern.group);
  setLayer(lift, 3);
  lantern.rope.layers.disable(3);
  lantern.hidden.layers.disable(3);

  /* ---------- baked light ---------- */
  const only = (i, what) => {
    lift.visible = what === "dyn";
    floors.forEach((f) => {
      f.g.visible = f.i === i;
    });
  };
  const showAll = () => {
    lift.visible = true;
    floors.forEach((f) => {
      f.g.visible = true;
    });
  };
  const SH = 2048,
    layerCam = (l, fn) => {
      const P = THREE.OrthographicCamera.prototype,
        o = P.updateMatrixWorld;
      P.updateMatrixWorld = function (f) {
        this.layers.set(l);
        o.call(this, f);
      };
      try {
        fn();
      } finally {
        P.updateMatrixWorld = o;
      }
    };
  for (const f of floors) {
    await breathe();
    only(f.i, "static");
    const rt = depthTarget(SH);
    layerCam(2, () => {
      renderDepth(
        renderer,
        scene,
        rt,
        f.u.uSunDir.value,
        V(3.6, f.base + 1.6, -0.6),
        11.5,
        f.u.uSunM.value,
      );
      f.u.tSun.value = rt.depthTexture;
      f.u.tAoF.value = bakeContact(renderer, scene, "y", f.base);
      f.u.tAoW.value = bakeContact(renderer, scene, "x", f.base);
    });
    f.sunM = f.u.uSunM.value.clone();
  }
  const dynRT = depthTarget(1536);
  shared.tDyn.value = dynRT.depthTexture;
  showAll();

  /* ---------- view ---------- */
  scene.add(grainMask);
  let howPan = 0,
    howPanVelocity = 0,
    headH = 70,
    W = 0,
    HT = 0,
    px = 100,
    cR = 0,
    cU = 0,
    lampH = 4.5,
    leg = 1000,
    narrow = false,
    dpr = 1;

  const projectSpots = [[-1, -3.1], [4.7, 1.4], [4, -2.7]];
  const pan = { r: 0, u: 0, vr: 0, vu: 0 };
  let workHeight = copies[1].el.offsetHeight,
    barHeight = 0;
  const projectSize = new ResizeObserver(() => {
    workHeight = copies[1].el.offsetHeight;
  });
  projectSize.observe(copies[1].el);

  function slide(dt) {
    const spot = narrow && !ride && Math.abs(cur - 1) < 0.2 && projectSpots[state.open];
    const middle = (copies[1].top + workHeight + HT - barHeight) / 2;
    const targetR = spot ? spot[0] - cR : 0;
    const targetU = spot ? spot[1] - cU + (middle - HT / 2) / px : 0;
    if (still.matches) {
      pan.r = targetR;
      pan.u = targetU;
      return;
    }
    for (const [position, velocity, target] of [["r", "vr", targetR], ["u", "vu", targetU]]) {
      pan[velocity] += ((target - pan[position]) * 42 - pan[velocity] * 13) * dt;
      pan[position] += pan[velocity] * dt;
      if (Math.abs(target - pan[position]) < 0.002 && Math.abs(pan[velocity]) < 0.01) {
        pan[position] = target;
        pan[velocity] = 0;
      }
    }
    if (pan.vr || pan.vu) moving = Math.max(moving, 3);
  }

  function resize() {
    const w = root.clientWidth,
      h = innerHeight;
    if (w === W && Math.abs(h - HT) < 90 && narrow) return;
    W = w;
    HT = h;
    let view;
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
    dirty = true;
  }

  /* ---------- scroll ---------- */
  // The page only listens: while someone scrolls, nothing here moves the scrollbar. `home` is the floor the lift stands on or
  // heads for, `zero` the scroll position that belongs to it, and `cur` what you see: home plus how far you scrolled since.
  // A ride plays on its own clock between any two floors; once the visitor lets go, the scrollbar glides after it.
  // `calm`: arrived without a ride, so nothing on the tile is still on its way.
  let calm = true,
    dirty = true,
    cur = 0,
    goal = 0,
    last = 0,
    moving = 0,
    active = -1,
    ride = null,
    glide = null,
    riding = false;
  let home = 0,
    zero = 0,
    seen = 0,
    way = 0,
    wheelAt = 0,
    quiet = 0,
    checked = 0,
    against = 0,
    touching = false,
    dragging = false,
    ended = true,
    chosen = false;
  const timeline = CSS.supports("animation-timeline: scroll()"),
    hasEnd = "onscrollend" in window;
  const read = () => clamp(scrollY / leg, 0, N - 1),
    jumpTo = (top) => {
      scrollTo({ top, behavior: "instant" });
      seen = read();
    };
  const setHash = (i) => history.replaceState(null, "", `#${copies[i].id}`);
  // `chosen`: this floor was picked by click or key. Only a new scroll gesture may change that, not the tail of the previous one.
  const pick = (b) => {
    go(b);
    chosen = true;
  };

  const MIX = 0.32;
  // `back` is the floor to return to when the visitor changes their mind halfway.
  function go(b, smooth = true, back = -1) {
    const wait = ride ? ride.wait : 0.45 * (tiles[home].out || 0);
    setHash(b);
    glide = null;
    home = b;
    against = way = 0;
    chosen = false;
    if (still.matches || !smooth) {
      ride = null;
      cur = goal = zero = b;
      jumpTo(b * leg);
      calm = dirty = true;
      return;
    }
    // One floor is still dissolving into another: let that finish first.
    if (ride?.mixing) {
      ride.next = [b, back];
      return;
    }
    const from = ride ? ride.at : cur,
      v = ride ? ride.now : between(cur);
    // `wait`: what lies outside the lantern comes in before it shuts.
    ride = {
      legs: route(b, v),
      k: 0,
      s: 0,
      wait,
      from,
      at: from,
      to: b,
      rate: ride ? ride.rate : 1,
      now: v,
      back,
    };
    cur = goal = b;
  }
  function advance(dt) {
    const step = dt * ride.rate,
      held = Math.min(step, ride.wait);
    ride.wait -= held;
    ride.s += step - held;
    const L = ride.legs[ride.k],
      T = time(L),
      u = T ? Math.min(1, ride.s / T) : 1,
      t = lerp(L.a, L.b, 0.55 * u + 0.45 * u * u * (3 - 2 * u));
    let { up, lo, old = -1, oldUp } = L,
      mix = Math.min(1, ride.s / MIX);
    // Going up, the floor we left makes room for the one that really is below.
    const rest = u >= 1 ? ride.s - T : 0,
      tail = L.b === 0 && lo !== up + 1;
    if (tail && rest > 0) {
      old = lo;
      lo = up + 1;
      oldUp = false;
      mix = Math.min(1, rest / MIX);
    }
    const s = pose(up, lo, (L.b ? 1 - L.lo : -L.up) * H, t);
    if (old >= 0 && mix < 1)
      Object.assign(s, { old, oldUp, mix: smoothstep(mix, 0, 1) });
    ride.mixing = old >= 0 && mix < 1;
    s.away = ride.to !== s.tile;
    s.says = L.b ? lo : up + 1;
    s.renames = !!L.b && s.mix < 1;
    const c = (x) => ease(x, 0.13, 0.86),
      all =
        ride.legs.length > 1 && ride.k === 0
          ? 0
          : (c(t) - c(L.a)) / (c(L.b) - c(L.a) || 1);
    ride.at = s.at = lerp(ride.from, ride.to, clamp(all, 0, 1));
    ride.now = { up, lo, t };
    if (ride.next && !ride.mixing) go(...ride.next);
    else if (u >= 1 && (!tail || mix >= 1)) {
      if (++ride.k < ride.legs.length) ride.s = 0;
      else {
        ride = null;
        zero = read();
        dirty = true;
      }
    }
    return s;
  }

  // A quarter of the way to the next floor the lift takes over and finishes the ride. Before that it sinks back, so it never hangs
  // between floors. Whoever scrolls on during a ride simply goes further: the lift heads for the floor the scrollbar is at.
  const COMMIT = 0.25,
    GAP = 180;
  function settle(now) {
    const y = read(),
      moved = y - seen;
    seen = y;
    // Rest is counted in frames: after a stutter the wheel may still be turning without this page knowing yet.
    quiet += Math.min(34, now - checked);
    checked = now;
    if (moved && !glide) {
      way = Math.sign(moved);
      quiet = 0;
    }
    if (still.matches) {
      zero = home = Math.round(y);
      return;
    }
    if (ride) zero = y;
    if (chosen && (touching || dragging)) chosen = false;
    if (glide || touching || dragging) return;
    const off = y - zero,
      past = y - home,
      edge = y <= 0 ? 0 : y >= N - 1 ? N - 1 : -1;
    if (ride) {
      if (
        !chosen &&
        !ride.next &&
        Math.sign(past) === way &&
        Math.abs(past) >= 0.5
      )
        return go(
          clamp(Math.round(y), 0, N - 1),
          true,
          clamp(Math.round(y) - way, 0, N - 1),
        );
    } else if (!chosen && Math.abs(off) >= COMMIT)
      return go(
        clamp(
          home + Math.sign(off) * Math.max(1, Math.round(Math.abs(off))),
          0,
          N - 1,
        ),
        true,
        home,
      );
    else if (!chosen && edge >= 0 && edge !== home && moved)
      return go(edge, true, home);
    // Hands off: bring the scrollbar to where the lift is or is going.
    if (Math.abs(past) * leg < 0.6) {
      if (!ride) {
        zero = home;
        if (ended) chosen = false;
      }
      return;
    }
    const sinks = Math.abs(off) * leg > 0.6;
    if (quiet > (ended ? (sinks ? 700 : 150) : 1500))
      glide = {
        from: scrollY,
        to: home * leg,
        off: ride ? 0 : off,
        t0: now,
        T: ride
          ? clamp(
              ((ride.legs
                .slice(ride.k)
                .reduce((a, L) => a + time(L), ride.wait) -
                ride.s) *
                1000) /
                ride.rate,
              600,
              4000,
            )
          : Math.min(2200, 700 + 1200 * Math.abs(past)),
      };
  }
  function follow(now) {
    const u = clamp((now - glide.t0) / glide.T, 0, 1),
      e = u * u * (3 - 2 * u);
    jumpTo(lerp(glide.from, glide.to, e));
    zero = read() - glide.off * (1 - e);
    if (u >= 1) {
      glide = null;
      ended = true;
      zero = ride ? zero : home;
    }
  }
  // Another push the same way hurries the lift along, a push the other way sends it back.
  function nudge(dir, fresh, amount) {
    if (!ride) return;
    if (dir === Math.sign(ride.to - ride.at)) {
      against = 0;
      if (fresh) ride.rate = 2.1;
    } else if (ride.back >= 0 && !ride.next && (against += amount) > 40)
      go(ride.back, true, ride.to);
  }
  addEventListener(
    "scroll",
    () => {
      if (hasEnd && !glide) ended = false;
    },
    { passive: true },
  );
  addEventListener("scrollend", () => {
    ended = true;
    dragging = false;
  });
  addEventListener(
    "wheel",
    (e) => {
      const now = performance.now(),
        fresh = now - wheelAt > GAP;
      wheelAt = now;
      quiet = 0;
      if (!e.deltaY || e.ctrlKey) return;
      if (fresh) chosen = false;
      glide = null;
      nudge(
        Math.sign(e.deltaY),
        fresh,
        Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1),
      );
    },
    { passive: true },
  );
  let touchY = 0;
  addEventListener(
    "touchstart",
    (e) => {
      touching = true;
      glide = null;
      touchY = e.touches[0].clientY;
      against = 0;
    },
    { passive: true },
  );
  addEventListener(
    "touchmove",
    (e) => {
      const dy = touchY - e.touches[0].clientY;
      if (Math.abs(dy) < 24) return;
      touchY = e.touches[0].clientY;
      nudge(Math.sign(dy), true, 41);
    },
    { passive: true },
  );
  // Dragging the scrollbar: let go first, then the lift moves.
  addEventListener(
    "pointerdown",
    (e) => {
      glide = null;
      chosen = false;
      dragging = e.pointerType === "mouse" && e.clientX >= root.clientWidth;
    },
    { passive: true },
  );
  for (const e of ["pointerup", "pointermove"])
    addEventListener(
      e,
      (ev) => {
        if (dragging && !ev.buttons) dragging = false;
      },
      { passive: true },
    );
  const KEYS = {
    ArrowDown: 1,
    PageDown: 1,
    " ": 1,
    ArrowUp: -1,
    PageUp: -1,
    Home: -N,
    End: N,
  };
  addEventListener("keydown", (e) => {
    const step = KEYS[e.key] * (e.key === " " && e.shiftKey ? -1 : 1);
    if (
      !root.classList.contains("live") ||
      !step ||
      still.matches ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !(e.target instanceof Element) ||
      e.target.closest(
        'a,button,summary,input,textarea,select,[contenteditable="true"]',
      )
    )
      return;
    e.preventDefault();
    if (e.repeat && ride) return;
    const at = ride ? ride.to : home,
      to = clamp(at + step, 0, N - 1);
    if (to !== at) pick(to);
  });
  for (const e of ["touchend", "touchcancel"])
    addEventListener(
      e,
      (ev) => {
        touching = ev.touches.length > 0;
      },
      { passive: true },
    );
  addEventListener("click", (e) => {
    if (
      !root.classList.contains("live") ||
      contextLost ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !(e.target instanceof Element)
    )
      return;
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.target || a.hasAttribute("download")) return;
    const i = copies.findIndex((c) => c.id === a.hash.slice(1));
    if (i < 0) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, "", a.hash);
    pick(i);
    copies[i].el.querySelector("h1,h2").focus({ preventScroll: true });
  });
  addEventListener("popstate", () => {
    if (!root.classList.contains("live")) return;
    const i = copies.findIndex((c) => `#${c.id}` === location.hash);
    go(Math.max(i, 0), false);
  });
  still.addEventListener("change", () => {
    if (still.matches && root.classList.contains("live")) go(home, false);
  });
  document.addEventListener("focusin", (e) => {
    if (!root.classList.contains("live")) return;
    const i = copies.findIndex((c) => c.s.contains(e.target));
    if (i >= 0 && i !== home && !ride) go(i, false);
  });

  let aimed = -1;
  const stops = $$(".shaft a"),
    car = $(".shaft .car");

  /* ---------- clocks ---------- */
  const inAmsterdam = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Amsterdam",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  let offset = 0,
    offsetAt = -1;
  function tick() {
    const ms = Date.now(),
      min = Math.floor(ms / 6e4);
    if (min !== offsetAt) {
      offsetAt = min;
      const p = Object.fromEntries(
        inAmsterdam.formatToParts(ms).map((x) => [x.type, +x.value]),
      );
      offset =
        p.hour * 3600 +
        p.minute * 60 +
        p.second -
        (Math.floor(ms / 1000) % 86400);
    }
    const now = (((ms / 1000) % 86400) + offset + 86400) % 86400,
      sec = Math.floor(now),
      q = Math.min(1, (now - sec) / 0.16),
      second = sec - 1 + q + 0.5 * Math.sin(q * Math.PI) * (1 - q);
    for (const [h, m, s] of hands) {
      h.rotation.x = (-sec / 43200) * Math.PI * 2;
      m.rotation.x = (-sec / 3600) * Math.PI * 2;
      s.rotation.x = (-second / 60) * Math.PI * 2;
      s.visible = !still.matches;
    }
  }

  /* ---------- frame ---------- */
  const K = V(0, 0, 0),
    col = new THREE.Color(),
    col2 = new THREE.Color(),
    pools = floors.map((f) => [...f.u.uPoolI.value]),
    shift = new THREE.Matrix4();
  function place(f, y) {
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
  let power = still.matches || params.has("p") ? 1 : 0,
    clockT = 0;
  function frame(now) {
    if (contextLost) return;
    requestAnimationFrame(frame);
    if (document.hidden) return;
    try {
      settle(now);
      const idle = moving <= 0 && !dirty && power >= 1 && !ride;
      if (idle && now - last < 30) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (glide) follow(now);
      goal = still.matches
        ? read()
        : ride
          ? ride.to
          : clamp(home + read() - zero, 0, N - 1);
      const d = goal - cur;
      if (ride) moving = 12;
      else {
        cur =
          still.matches || Math.abs(d) < 0.00015
            ? goal
            : cur + d * (1 - Math.exp(-dt * 10));
        moving = Math.abs(d) > 0.0002 || glide ? 12 : moving - 1;
      }
      dirty = false;
      clockT += still.matches ? 0 : dt;
      shared.uTime.value = clockT;
      tick();
      if (power < 1) power = Math.min(1, power + dt / 1.7);
      // The lights come up in one even fade.
      shared.uPower.value =
        power >= 1 ? 1 : lerp(DIM, 1, smoothstep(power, 0, 1));
      const s = ride ? advance(dt) : byScroll(cur),
        apart = !!ride || Math.abs(zero - home) * leg > 1;
      if (apart !== riding) {
        riding = apart;
        root.classList.toggle("riding", riding);
        if (timeline && !riding) root.classList.remove("top", "bottom");
      }
      render(s, clockT, dt);
    } catch (error) {
      failScene("Office scene failed; showing the stills.", error);
    }
  }
  function act(s, T, live, dt) {
    const t = tiles[s.tile],
      free = s.tile === s.up ? 1 - ease(s.t, 0.02, 0.15) : ease(s.t, 0.88, 1);
    t.out = t.up?.(T, live, dt, {
      free,
      away: s.away,
      rest: calm || still.matches,
    });
    calm = false;
  }
  function render(s, T, dt) {
    const y1 = s.y0 - H,
      blend = s.old >= 0,
      at = ride ? ride.to : clamp(Math.round(cur), 0, N - 1);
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
      if (!f.g.visible) return;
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
            )
          : say(
              f,
              f.i + 1,
              blend && (f.i === s.old || f.i === fresh)
                ? f.i === s.old
                  ? 1 - s.mix
                  : s.mix
                : 1,
            );
    });
    // Lift
    lift.position.set(LX, s.cabin, LZ);
    const full = 4.1,
      hgt = lerp(0.42, full, s.close),
      low = lerp(
        lampH + (narrow && FLOORS[s.tile].key === "coffee" ? 0.6 : 0),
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
      for (const k of ["uIndex", "uBase", "uAmb", "uSun"])
        liftU[k].value = fu[k].value;
      for (const k of ["uSunDir", "uSunCol", "uShade", "uWin", "uPane"])
        liftU[k].value.copy(fu[k].value);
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
    // Hatches and room lights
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
    // Moving shadows
    const near = s.cabin > s.y0 - H / 2 ? s.up : s.lo;
    shared.uDynFloor.value = near;
    const af = floors[near];
    const vis = floors.map((f) => f.g.visible);
    floors.forEach((f) => {
      f.g.visible = f.i === near;
    });
    grainMask.visible = false;
    layerCam(3, () =>
      renderDepth(
        renderer,
        scene,
        dynRT,
        af.u.uSunDir.value,
        V(4.2, af.y + 1.4, 0),
        7.5,
        shared.uDynM.value,
      ),
    );
    floors.forEach((f, i) => {
      f.g.visible = vis[i];
    });
    grainMask.visible = blend;
    // Camera, snapped to device pixels so the grain sits still
    const howCopy = copies[howIndex];
    const howPanTarget = howCopy && narrow && !ride && Math.abs(cur - howIndex) < 0.2
      ? clamp(howCopy.top + howCopy.el.offsetHeight + 58 - (HT / 2 - (0.45 - cU) * px), 0, 64) / px
      : 0;
    if (still.matches) {
      howPan = howPanTarget;
      howPanVelocity = 0;
    } else {
      howPanVelocity += ((howPanTarget - howPan) * 42 - howPanVelocity * 13) * dt;
      howPan += howPanVelocity * dt;
    }
    slide(dt);
    const unit = 1 / (px * dpr),
      camU = Math.round((cU + howPan + s.camY * 0.8164966) / unit) * unit,
      camR = Math.round((cR + pan.r) / unit) * unit,
      panU = Math.round(pan.u / unit) * unit;
    K.set(0, 0, 0).addScaledVector(R, camR).addScaledVector(U, camU + panU);
    cam.position.copy(K).addScaledVector(DIR, 90);
    cam.lookAt(K);
    cam.updateMatrixWorld();
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
    // Copy is fixed to its wall
    copies.forEach((c, i) => {
      const f = floors[i],
        y = -((ride ? f.y : f.base) * 0.8164966 + cU - camU) * px,
        out = ride && !shown.has(i),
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
    root.classList.toggle("top", (s.at >= 0 ? s.at : cur) < 0.45);
    const aim = ride ? home : -1;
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
      if (!ride) setHash(at);
    }
  }
  let dirtyLift = true;

  const projects = $$("#work details.project");
  state.open = projects.findIndex((project) => project.open);
  state.sel = state.open;
  document.addEventListener("project-selection", (event) => {
    if (contextLost) return;
    state.open = event.detail.open;
    state.sel = event.detail.selected;
    dirty = true;
    moving = Math.max(moving, 3);
  });

  addEventListener("resize", () => {
    if (contextLost || !root.classList.contains("live")) return;
    resize();
    glide = null;
    jumpTo(home * leg);
    zero = ride ? zero : home;
  });
  resize();
  await renderer.compileAsync(scene, cam);
  if (contextLost) return;
  root.classList.add("live");
  W = 0;
  resize();
  const first = copies.findIndex((c) => `#${c.id}` === location.hash);
  if (first > 0) go(first, false);
  else home = zero = Math.round(read());
  shared.uPower.value = power >= 1 ? 1 : DIM;
  tick();
  render(byScroll(cur), 0, 0.016);
  if (contextLost) return;
  root.classList.add("live");
  root.classList.remove("desk-scene-loading");
  canvas.dataset.ready = "true";
  if (!params.has("freeze"))
    setTimeout(
      () => {
        last = performance.now();
        requestAnimationFrame(frame);
      },
      still.matches ? 0 : 260,
    );
}
