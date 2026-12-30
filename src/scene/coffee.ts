import * as THREE from "three";
import { Kit, V, loft, rng } from "./geometry.js";
import { GRIP } from "./person.js";
import { janAt } from "./personPlacement";
import { D, SLAB, WIDE, cup, lounge } from "./desk.js";
import type { SceneMaterials } from "./types";

const bone = "#efe6d2",
  ink = "#1d1719",
  steel = "#aeb0aa",
  wood = "#b57a45",
  brass = "#c79a4a";
export function tileCoffee(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit(),
    tx = 0.55,
    tz = -0.5,
    th = 1.38;
  k.cyl(0.46, 0.46, 0.05, tx, th, tz, "#c86a45");
  k.cyl(0.036, 0.036, th, tx, 0, tz, brass);
  k.cyl(0.3, 0.26, 0.04, tx, 0, tz, ink);
  cup(k, tx + 0.24, th + 0.05, tz - 0.1, 1.0); // yours
  k.lathe(
    [
      [0, 0.012],
      [0.15, 0.02],
      [0.17, 0.035],
      [0.15, 0.03],
      [0, 0.026],
    ],
    tx + 0.01,
    th + 0.05,
    tz + 0.23,
    bone,
    { edges: 0 },
  );
  k.add(new THREE.RingGeometry(0.058, 0.07, 28).rotateX(-Math.PI / 2), "#c4b89c", {
    x: tx + 0.01,
    y: th + 0.083,
    z: tz + 0.23,
    edges: 0,
    ao: 1,
  });
  g.add(k.mesh(mats));
  const r = 0.05,
    j = janAt(mats, -0.42, 0.2, -0.62, {
      hip: [0, 0.96, 0],
      lean: 0.03,
      twist: 0.06,
      head: [0.1, 0.12, 0],
      gripR: r,
      hR: [0.24, 1.25, 0.12],
      dR: [0.86, 0.1, -0.42],
      palmR: [-0.3, 0, -1],
      eR: [-0.25, -1, 0.8],
      handL: "flat",
      hL: [0.3, 1.1, -0.4],
      dL: [0.8, -0.1, -0.6],
      eL: [-0.35, -1, -0.7],
      fL: [0.12, 0.085, -0.12],
      fR: [-0.1, 0.085, 0.13],
      yR: -0.45,
    });
  // The cup lives in his hand, upright.
  const p = new Kit();
  p.m.multiply(
    new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(GRIP.x(r), GRIP.y, 0.035),
  );
  cup(p, 0, 0, 0, 0.62, bone, true, false);
  j.arm.R.hand.add(p.mesh(mats));
  g.add(j.g);
  j.g.updateMatrixWorld(true);
  j.targets.hL.copy(j.g.worldToLocal(V(tx - 0.42, th + 0.085, tz + 0.18)));
  return (t: number) => {
    const c = (t * 0.1) % 1,
      s =
        THREE.MathUtils.smoothstep(c, 0.5, 0.64) * (1 - THREE.MathUtils.smoothstep(c, 0.78, 0.94));
    j.targets.hR.set(0.24 + s * 0.13, 1.25 + s * 0.15, 0.12);
    j.head.rotation.y = 0.1 + 0.16 * Math.sin(t * 0.5) * (1 - s);
    j.head.rotation.z = 0.2 - 0.09 * Math.sin(Math.min(1, s) * Math.PI);
    j.solve();
  };
}
// Gaggia Classic: steel head with cut corners, three rockers, the steam knob on its right side.
function gaggia(k: Kit) {
  const s = "#c3c5c0",
    dark = "#26282b",
    chrome = "#dfe1dd",
    flat = { edges: 0 };
  for (const x of [-0.2, 0.26])
    for (const z of [-0.22, 0.22]) k.cyl(0.03, 0.026, 0.03, x, 0, z, ink, flat);
  k.box(0.28, 0.45, 0.54, -0.14, 0.03, 0, s);
  k.box(0.012, 0.27, 0.48, 0.005, 0.16, 0, dark, flat);
  k.box(0.38, 0.12, 0.57, 0.16, 0.03, 0, dark);
  k.box(0.32, 0.012, 0.5, 0.17, 0.15, 0, chrome);
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 8; b++)
      k.add(new THREE.CircleGeometry(0.013, 8).rotateX(-Math.PI / 2), dark, {
        x: 0.055 + a * 0.058,
        y: 0.1635,
        z: -0.206 + b * 0.059,
        ...flat,
      });
  k.slab(
    [
      [-0.28, -0.27],
      [0.18, -0.27],
      [0.26, -0.19],
      [0.26, 0.19],
      [0.18, 0.27],
      [-0.28, 0.27],
    ],
    0.42,
    s,
    { y: 0.44, rx: -Math.PI / 2 },
  );
  k.box(0.38, 0.006, 0.42, -0.03, 0.86, 0, "#a3a6a1");
  for (let i = 0; i < 3; i++) {
    const z = 0.115 - i * 0.115;
    k.box(0.012, 0.105, 0.092, 0.264, 0.7, z, "#17181a", flat);
    k.box(0.014, 0.05, 0.066, 0.27, 0.752, z, "#3a3c40", { ...flat, rz: -0.12 });
    k.box(0.012, 0.02, 0.036, 0.264, 0.662, z, i ? "#7c2a20" : "#ff5a3c", {
      ...flat,
      glow: i ? 0 : 0.9,
    });
  }
  k.box(0.01, 0.034, 0.15, 0.264, 0.5, 0, "#85888a", flat);
  k.cyl(0.05, 0.05, 0.03, 0.12, 0, 0, chrome, {
    ...flat,
    rx: -Math.PI / 2,
    x: 0.13,
    y: 0.72,
    z: -0.28,
  });
  k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 20).rotateX(Math.PI / 2), "#2b2d31", {
    x: 0.13,
    y: 0.72,
    z: -0.355,
    edges: 40,
  });
  k.add(new THREE.TorusGeometry(0.05, 0.006, 6, 24), chrome, {
    x: 0.13,
    y: 0.72,
    z: -0.413,
    ...flat,
  });
  // Group, filter holder and its two spouts
  k.cyl(0.115, 0.115, 0.03, 0.12, 0.41, 0, chrome);
  k.cyl(0.092, 0.1, 0.045, 0.12, 0.365, 0, "#9b9e9a");
  k.cyl(0.078, 0.086, 0.045, 0.12, 0.32, 0, chrome);
  k.rod([0.2, 0.352, 0], [0.27, 0.342, 0], 0.018, chrome);
  k.rod([0.26, 0.344, 0], [0.45, 0.318, 0], 0.031, "#17181a", { r2: 0.036 });
  k.rod([0.448, 0.3185, 0], [0.458, 0.317, 0], 0.03, chrome);
  for (const z of [-1, 1])
    k.tube(
      [
        [0.12, 0.325, 0],
        [0.12, 0.3, z * 0.03],
        [0.12, 0.272, z * 0.036],
      ],
      0.014,
      chrome,
    );
  cup(k, 0.12, 0.155, 0, 0.62, bone, true, false);
  // Steam wand with its rubber grip, and the drain pipe on the other side
  k.tube(
    [
      [0.17, 0.44, -0.2],
      [0.18, 0.39, -0.215],
      [0.2, 0.35, -0.24],
    ],
    0.021,
    "#17181a",
  );
  k.tube(
    [
      [0.2, 0.36, -0.235],
      [0.235, 0.27, -0.275],
      [0.255, 0.19, -0.3],
    ],
    0.013,
    chrome,
  );
  k.rod([0.17, 0.44, 0.2], [0.17, 0.16, 0.2], 0.011, chrome);
  k.rod([0.17, 0.35, 0.2], [0.17, 0.29, 0.2], 0.019, "#17181a");
  k.cyl(0.055, 0.06, 0.085, -0.08, 0.866, 0.1, bone);
  k.cyl(0.055, 0.06, 0.085, -0.08, 0.866, -0.06, bone);
}
// Eureka Mignon: slim body, a slanted chrome head with the display, a fork and a clear square hopper.
function mignon(k: Kit) {
  const b = "#212226",
    chrome = "#d5d8d6",
    flat = { edges: 0 },
    W = 0.29;
  k.slab(
    [
      [-0.22, 0.012],
      [0.2, 0.012],
      [0.2, 0.15],
      [0.1, 0.25],
      [0.1, 0.54],
      [-0.22, 0.54],
    ],
    W,
    b,
    { z: -W / 2 },
  );
  k.box(0.4, 0.012, W - 0.03, -0.01, 0, 0, ink, flat);
  k.box(0.31, 0.012, W, -0.065, 0.54, 0, chrome, flat);
  k.box(0.01, 0.3, 0.14, 0.104, 0.24, 0, chrome, flat);
  k.box(0.01, 0.1, 0.12, 0.204, 0.035, 0, chrome, flat);
  k.add(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 16).rotateZ(Math.PI / 2), ink, {
    x: 0.222,
    y: 0.085,
    ...flat,
  });
  k.slab(
    [
      [0.1, 0.545],
      [0.15, 0.545],
      [0.262, 0.375],
      [0.21, 0.315],
      [0.1, 0.345],
    ],
    0.17,
    chrome,
    { z: -0.085 },
  );
  k.at(0.206, 0.46, 0, 0, () => {
    k.m.multiply(new THREE.Matrix4().makeRotationZ(0.583));
    k.box(0.01, 0.168, 0.135, 0.004, -0.084, 0, "#121316", flat);
    k.box(0.004, 0.034, 0.075, 0.01, 0.022, 0, "#bfe6df", { ...flat, glow: 0.9 });
    for (const z of [-0.028, 0.028])
      k.box(0.004, 0.034, 0.034, 0.01, -0.04, z, "#3f8f8a", { ...flat, glow: 0.6 });
  });
  k.box(0.07, 0.06, 0.075, 0.185, 0.275, 0, ink, flat);
  k.add(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 16).rotateZ(Math.PI / 2), ink, {
    x: 0.12,
    y: 0.235,
    ...flat,
  });
  for (const z of [-0.058, 0.058]) k.rod([0.1, 0.2, z], [0.31, 0.212, z], 0.011, chrome);
  k.rod([0.105, 0.2, -0.058], [0.105, 0.2, 0.058], 0.014, chrome);
  // Beans below, clear plastic above them: only its edges are drawn.
  k.box(0.17, 0.025, 0.17, -0.06, 0.552, 0, ink, flat);
  k.cyl(0.05, 0.05, 0.03, -0.06, 0.577, 0, chrome, flat);
  const sq = (y: number, r: number): [number, number, number, number, number] => [-0.06, y, 0, r, r * 0.96],
    ring = (y: number, r: number, t: number) => {
      for (const s of [-1, 1]) {
        k.box(t, t, r * 1.92, -0.06 + s * r, y, 0, "#dfe8ea", flat);
        k.box(r * 2, t, t, -0.06, y, s * r * 0.96, "#dfe8ea", flat);
      }
    };
  k.add(loft([sq(0.6, 0.05), sq(0.68, 0.162), sq(0.735, 0.168)], 36, 9), "#6a4530", { edges: 40 });
  ring(0.86, 0.18, 0.011);
  ring(0.732, 0.169, 0.006);
  for (const a of [-1, 1])
    for (const c of [-1, 1])
      k.rod(
        [-0.06 + a * 0.168, 0.73, c * 0.161],
        [-0.06 + a * 0.18, 0.868, c * 0.173],
        0.006,
        "#dfe8ea",
        { sides: 5 },
      );
  const r = rng(31);
  for (let i = 0; i < 90; i++) {
    const x = (r() - 0.5) * 0.3,
      z = (r() - 0.5) * 0.29;
    k.add(new THREE.SphereGeometry(0.022, 7, 5), ["#4b2a1a", "#6b3f27", "#3a2014"][i % 3], {
      x: -0.06 + x,
      y: 0.738 + 0.05 * Math.max(0, 1 - (x * x + z * z) / 0.022),
      z,
      ry: r() * 3,
      s: [1.15, 0.6, 0.75],
      edges: 0,
    });
  }
}
export function roomCoffee(k: Kit) {
  // Bar with the Gaggia and the grinder
  const bx = 3.9,
    bz = 5.3;
  k.box(1.1, 1.38, 4.4, bx, 0, bz, "#1b2947");
  for (let i = 0; i < 21; i++)
    k.box(0.03, 1.24, 0.1, bx + 0.56, 0.06, bz - 2.06 + i * 0.206, i % 2 ? "#30497a" : "#2a406c", {
      edges: 0,
    });
  k.box(1.3, 0.09, 4.6, bx, 1.38, bz, wood);
  const y = 1.47;
  k.at(bx - 0.04, y, bz + 1.05, 0, () => gaggia(k));
  k.at(bx - 0.06, y, bz + 0.02, 0, () => mignon(k));
  for (let i = 0; i < 4; i++)
    cup(
      k,
      bx + 0.12 + (i % 2) * 0.3,
      y,
      bz - 0.75 - i * 0.24,
      0.85,
      i % 2 ? "#8fb3b0" : bone,
      false,
    );
  k.lathe(
    [
      [0, 0],
      [0.12, 0],
      [0.13, 0.3],
      [0.09, 0.4],
      [0.07, 0.42],
    ],
    bx - 0.2,
    y,
    bz - 1.9,
    steel,
  );
  for (const sz of [4.1, 5.5, 6.9]) {
    const sx = 5.35;
    k.cyl(0.27, 0.27, 0.08, sx, 0.98, sz, "#c86a45");
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.78;
      k.rod(
        [sx + Math.cos(a) * 0.14, 0.98, sz + Math.sin(a) * 0.14],
        [sx + Math.cos(a) * 0.3, 0, sz + Math.sin(a) * 0.3],
        0.024,
        ink,
      );
    }
    k.add(new THREE.TorusGeometry(0.235, 0.018, 6, 26).rotateX(Math.PI / 2), brass, {
      x: sx,
      y: 0.34,
      z: sz,
      edges: 0,
    });
  }
  // Two chairs for a longer talk
  lounge(k, 2.3, -3.6, 0.55, "#c86a45");
  lounge(k, 1.15, -6.75, -0.25, "#8fb3b0");
  k.cyl(0.4, 0.4, 0.04, 2.25, 0.6, -5.35, "#1b2947");
  k.cyl(0.03, 0.03, 0.6, 2.25, 0, -5.35, ink);
  k.cyl(0.24, 0.22, 0.03, 2.25, 0, -5.35, ink);
  cup(k, 2.15, 0.64, -5.2, 0.75);
  cup(k, 2.35, 0.64, -5.5, 0.75, "#8fb3b0");
  // Under the building: sand, and the timber piles it stands on
  k.box(D, 9, WIDE * 2, D / 2 - 0.02, -SLAB - 9, 0, "#141a30", { edges: 0, ao: 1 });
  for (let i = -12; i < 14; i++)
    k.cyl(0.14, 0.2, 8, D + 0.0, -SLAB - 8, i * 1.5, "#5b4636", { ao: 1, edges: 0 });
}
