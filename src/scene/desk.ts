// Each floor: palette, light, and what stands in it. Units: a person is about 2.45 tall.
import * as THREE from "three";
import { Kit, loft, ribbon, rng } from "./geometry.js";
import { HUMAN, janAt } from "./personPlacement";
import type { SceneMaterials } from "./types";
export const D = 8.5,
  SLAB = 0.9,
  H = 19.8,
  LX = 4.2,
  LZ = 0,
  TX = 2.6,
  TZ = 2.5,
  WIDE = 30;
const butter = "#f2bd5c",
  bone = "#efe6d2",
  ink = "#1d1719",
  putty = "#d6c9ab",
  steel = "#aeb0aa",
  wood = "#b57a45",
  brass = "#c79a4a";

// Single-stroke numerals. u runs right along the wall, v is height; the last point always reaches the floor.
const num = (b: number, t: number, w: number): Record<number, [number, number][][]> => {
  const m = (b + t) / 2;
  return {
    5: [
      [
        [w, t],
        [0.05, t],
        [0.05, m + 0.12],
        [w, m + 0.12],
        [w, b],
        [-0.55, b],
        [-0.55, 0],
      ],
    ],
    4: [
      [
        [0.1, t],
        [0.1, m - 0.3],
        [w + 0.35, m - 0.3],
      ],
      [
        [w - 0.25, t - 0.7],
        [w - 0.25, 0],
      ],
    ],
    3: [
      [
        [0, t],
        [w, t],
        [w, b],
        [-0.55, b],
        [-0.55, 0],
      ],
      [
        [0.6, m],
        [w, m],
      ],
    ],
    2: [
      [
        [0, t],
        [w, t],
        [w, m],
        [0.05, m],
        [0.05, b],
        [w + 0.5, b],
        [w + 0.5, 0],
      ],
    ],
    1: [
      [
        [0.3, t],
        [w * 0.55, t],
        [w * 0.55, 0],
      ],
    ],
    0: [
      [
        [0.05, b],
        [0.05, t],
        [w, t],
        [w, b],
        [-0.55, b],
        [-0.55, 0],
      ],
    ],
  };
};

export const DESK = {
  n: 5,
  key: "desk",
  name: "Desk",
  wall: "#2c6458",
  floor: "#3c7768",
  stripe: "#d9653b",
  shade: "#3f5a86",
  amb: 0.36,
  sun: 0.95,
  sunCol: "#ffe9b8",
  sunDir: [0.42, 0.72, -0.55],
  win: [-6.2, 3.4, -2.3, 4.4],
  pane: [1.9, 0.62],
  pools: [[1.4, 5.2, -6.4, 3, 0.55]],
};
export function shell(f: { n: number; floor: string; wall: string; stripe: string }) {
  const k = new Kit(),
    leaves = [];
  const x0 = LX - TX / 2,
    x1 = LX + TX / 2,
    z0 = LZ - TZ / 2,
    z1 = LZ + TZ / 2;
  const plane = (ax: number, az: number, bx: number, bz: number) => {
    const nx = Math.ceil((bx - ax) / 1.5),
      nz = Math.ceil((bz - az) / 3);
    k.add(
      new THREE.PlaneGeometry(bx - ax, bz - az, nx, nz).rotateX(-Math.PI / 2),
      f.floor,
      { x: (ax + bx) / 2, z: (az + bz) / 2, edges: 0, ao: 1 },
    );
  };
  k.surf = 1;
  plane(0, -WIDE, D, z0);
  plane(0, z1, D, WIDE);
  plane(0, z0, x0, z1);
  plane(x1, z0, D, z1);
  k.surf = 2;
  k.add(
    new THREE.PlaneGeometry(WIDE * 2, H - SLAB, 20, 8).rotateY(Math.PI / 2),
    f.wall,
    { y: (H - SLAB) / 2, edges: 0, ao: 1 },
  );
  k.surf = 0;
  // Slab cut, drawn solid the way a section would be.
  k.add(new THREE.PlaneGeometry(WIDE * 2, SLAB).rotateY(Math.PI / 2), ink, {
    x: D,
    y: -SLAB / 2,
    edges: 0,
    ao: 1,
  });
  k.add(new THREE.PlaneGeometry(D, WIDE * 2).rotateX(Math.PI / 2), ink, {
    x: D / 2,
    y: -SLAB,
    edges: 0,
    ao: 1,
  });
  for (const [w, x, z, ry] of [
    [TX, LX, z0, 0],
    [TZ, x0, LZ, Math.PI / 2],
  ])
    k.add(new THREE.PlaneGeometry(w, SLAB), ink, {
      x,
      y: -SLAB / 2,
      z,
      ry,
      edges: 0,
      ao: 1,
    });
  // Brass lip around the lift opening.
  for (const [w, d, x, z] of [
    [TX + 0.16, 0.08, LX, z0 - 0.04],
    [TX + 0.16, 0.08, LX, z1 + 0.04],
    [0.08, TZ, x0 - 0.04, LZ],
    [0.08, TZ, x1 + 0.04, LZ],
  ])
    k.box(w, 0.025, d, x, 0, z, brass, { ao: 1 });
  k.box(0.06, 0.16, WIDE * 2, 0.03, 0, 0, f.wall, { ao: 1 });
  k.box(0.1, 0.05, WIDE * 2, D - 0.05, 0, 0, brass, { ao: 1 });

  // Stripe: numeral on the wall, then across the floor to the lift.
  const sw = 0.44,
    b = 0.85,
    t = 3.95,
    w = 1.95,
    zL = 1.75;
  const strokes = num(b, t, w)[f.n];
  strokes.forEach((s, j) =>
    k.add(
      ribbon(s, sw, (u, v) => [0.012 + j * 0.003, v, zL - u], [1, 0, 0], 0.42),
      f.stripe,
      { edges: 0, ao: 0.96 },
    ),
  );
  const tail = strokes[strokes.length - 1][strokes[strokes.length - 1].length - 1][0],
    zt = zL - tail;
  const mx = 1.35,
    path: [number, number][] =
      Math.abs(zt) < 0.3
        ? [
            [0, zt],
            [x0 - 0.08, zt],
          ]
        : [
            [0, zt],
            [mx, zt],
            [mx, 0],
            [x0 - 0.08, 0],
          ];
  k.add(
    ribbon(path, sw, (x, z) => [x, 0.008, z], [0, 1, 0], 0.5),
    f.stripe,
    { edges: 0, ao: 0.96 },
  );
  // Hatch leaves close the hole once the lift has gone through.
  for (const s of [-1, 1]) {
    const l = new Kit();
    l.surf = 1;
    l.box(TX, 0.05, TZ / 2, 0, -0.05, 0, f.floor, { ao: 1 });
    leaves.push({ kit: l, s });
  }
  return { kit: k, leaves };
}

// Wall clock. Returns its hands (hour, minute, second), which main.js keeps on Amsterdam time.
export function clock(k: Kit, mats: SceneMaterials, z = -3.35, y = 3.5): [THREE.Mesh, THREE.Mesh, THREE.Mesh] {
  const R = 0.42,
    flat = { rz: Math.PI / 2, y, z };
  k.add(new THREE.CylinderGeometry(R, R, 0.1, 44), ink, {
    ...flat,
    x: 0.06,
    edges: 40,
    ao: 1,
  });
  k.add(new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.02, 44), bone, {
    ...flat,
    x: 0.115,
    edges: 0,
    ao: 1,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      big = i % 3 === 0;
    k.box(
      0.006,
      big ? 0.075 : 0.04,
      big ? 0.022 : 0.013,
      0.128,
      y + Math.cos(a) * 0.315 - (big ? 0.0375 : 0.02),
      z - Math.sin(a) * 0.315,
      ink,
      { rx: -a, edges: 0, ao: 1 },
    );
  }
  const hand = (len: number, w: number, x: number, col: string, back = 0.05) => {
    const h = new Kit();
    h.box(0.008, len + back, w, 0, -back, 0, col, { edges: 0, ao: 1 });
    if (col !== ink)
      h.add(
        new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16).rotateZ(
          Math.PI / 2,
        ),
        col,
        { edges: 0, ao: 1 },
      );
    const m = h.mesh(mats);
    m.position.set(x, y, z);
    return m;
  };
  return [
    hand(0.19, 0.036, 0.136, ink),
    hand(0.29, 0.024, 0.147, ink),
    hand(0.3, 0.01, 0.158, "#d9432f", 0.08),
  ];
}

/* ---------- shared furniture ---------- */
export function plant(k: Kit, x: number, z: number, s = 1, pot = "#b9553a", leaf = "#4c7a4b", seed = 3) {
  const r = rng(seed);
  k.lathe(
    [
      [0, 0],
      [0.26 * s, 0],
      [0.34 * s, 0.5 * s],
      [0.3 * s, 0.5 * s],
      [0.28 * s, 0.42 * s],
      [0, 0.42 * s],
    ],
    x,
    0,
    z,
    pot,
  );
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + r(),
      len = (0.9 + r() * 0.9) * s,
      out = (0.25 + r() * 0.6) * s,
      w = 0.12 * s,
      L = 7,
      pos = [],
      idx = [];
    for (let j = 0; j <= L; j++) {
      const t = j / L,
        q = out * t * t * 1.3,
        y = len * t - 0.35 * len * t ** 3,
        ww = w * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06));
      pos.push(q, y, -ww, q, y - ww * 0.25, 0, q, y, ww);
      if (j) {
        const b = (j - 1) * 3;
        idx.push(
          b,
          b + 1,
          b + 3,
          b + 3,
          b + 1,
          b + 4,
          b + 1,
          b + 2,
          b + 4,
          b + 4,
          b + 2,
          b + 5,
        );
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.add(g, i % 3 ? leaf : "#6f9a57", { x, y: 0.4 * s, z, ry: a, edges: 0 });
  }
}
export function cup(k: Kit, x: number, y: number, z: number, s = 1, col = bone, coffee = true, saucer = true) {
  if (saucer)
    k.lathe(
      [
        [0, 0.012],
        [0.15 * s, 0.02],
        [0.17 * s, 0.035],
        [0.15 * s, 0.03],
        [0, 0.026],
      ],
      x,
      y,
      z,
      col,
      { edges: 0 },
    );
  k.lathe(
    [
      [0, 0.03],
      [0.055 * s, 0.03],
      [0.1 * s, 0.09 * s],
      [0.115 * s, 0.15 * s],
      [0.104 * s, 0.15 * s],
      [0.09 * s, 0.1 * s],
    ],
    x,
    y,
    z,
    col,
    { edges: 0 },
  );
  if (coffee) {
    k.add(
      new THREE.CircleGeometry(0.102 * s, 24).rotateX(-Math.PI / 2),
      "#b9793f",
      { x, y: y + 0.138 * s, z, edges: 0 },
    );
    k.add(
      new THREE.CircleGeometry(0.06 * s, 18).rotateX(-Math.PI / 2),
      "#f3e4c4",
      { x, y: y + 0.141 * s, z, edges: 0, s: [1, 1, 0.8] },
    );
  }
  k.add(
    new THREE.TorusGeometry(0.042 * s, 0.013 * s, 6, 14, Math.PI * 1.3),
    col,
    {
      x: x + 0.09 * s,
      y: y + 0.095 * s,
      z: z + 0.07 * s,
      ry: -0.7,
      rz: -2,
      edges: 0,
    },
  );
}
// Now and then he looks up at you: 0 busy, 1 looking.
const look = (t: number, T: number, at = 0.6) => {
  const c = (t / T) % 1,
    s = THREE.MathUtils.smoothstep;
  return s(c, at, at + 0.05) * (1 - s(c, at + 0.3, at + 0.35));
};
// An easy chair built to his measure: seat 40 cm high and 56 wide, back just under the shoulders.
export function lounge(k: Kit, x: number, z: number, ry: number, col: string, book?: string) {
  k.at(x, 0, z, ry, () => {
    k.m.multiply(new THREE.Matrix4().makeScale(HUMAN, HUMAN, HUMAN));
    k.soft(0.57, 0.11, 0.55, 0.045, 0.02, 0.29, 0, col, { rz: 0.09 });
    k.soft(0.11, 0.6, 0.55, 0.045, -0.272, 0.345, 0, col, { rz: 0.25 });
    for (const s of [-0.31, 0.31]) {
      k.tube(
        [
          [0.29, 0, s],
          [0.262, 0.3, s],
          [0.235, 0.56, s],
        ],
        0.018,
        wood,
      );
      k.tube(
        [
          [-0.37, 0, s],
          [-0.3, 0.27, s],
          [-0.235, 0.53, s],
        ],
        0.018,
        wood,
      );
      k.soft(0.6, 0.026, 0.058, 0.012, -0.02, 0.545, s, wood, { rz: 0.05 });
      k.rod([0.262, 0.29, s], [-0.3, 0.245, s], 0.015, wood);
    }
    for (const [a, b] of [
      [0.24, 0.285],
      [-0.27, 0.247],
    ])
      k.rod([a, b, -0.31], [a, b, 0.31], 0.015, wood);
    if (book)
      k.box(0.21, 0.025, 0.15, 0.06, 0.405, 0.05, book, { ry: 0.4, rz: 0.09 });
  });
}

/* ---------- floor 5: desk ---------- */
function tileDesk(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit();
  // Desk
  k.box(1.02, 0.06, 2.1, 0.58, 0.98, 0.02, wood);
  for (const z of [-0.94, 0.98]) k.box(0.86, 0.98, 0.05, 0.6, 0, z, "#8f5a31");
  k.box(0.05, 0.4, 1.86, 1.0, 0.52, 0.02, "#8f5a31");
  // The computer: desktop unit, tube monitor with its long back, keyboard on a cord.
  k.at(0.63, 1.04, -0.36, 0.3, () => {
    k.soft(0.66, 0.19, 0.78, 0.025, 0, 0, 0, putty);
    k.box(0.02, 0.03, 0.2, -0.335, 0.1, -0.18, ink, { edges: 0 });
    for (let i = 0; i < 7; i++)
      k.box(0.008, 0.09, 0.02, 0.331, 0.05, -0.28 + i * 0.05, "#8c8166", {
        edges: 0,
      });
    k.cyl(0.15, 0.12, 0.05, 0.02, 0.19, 0, "#b3a688");
    k.soft(0.16, 0.62, 0.72, 0.03, -0.17, 0.24, 0, putty);
    k.add(
      loft(
        [
          [0, 0, 0, 0.29, 0.33],
          [0, 0.16, 0, 0.27, 0.31],
          [0, 0.36, 0, 0.17, 0.2],
          [0, 0.44, 0, 0.16, 0.19],
        ],
        24,
        5,
      ),
      "#cbbd9d",
      { x: -0.1, y: 0.55, rz: -Math.PI / 2, edges: 0 },
    );
    for (let i = 0; i < 6; i++)
      k.box(
        0.2,
        0.006,
        0.012,
        0.02 + i * 0.0,
        0.866 - i * 0.0,
        -0.16 + i * 0.062,
        "#8c8166",
        { edges: 0 },
      );
    k.box(0.012, 0.46, 0.56, -0.253, 0.33, 0, "#bfe3c4", { glow: 1, edges: 0 });
  });
  k.at(0.2, 1.04, 0.0, 0.04, () => {
    k.add(new THREE.BoxGeometry(0.27, 0.05, 0.74), putty, {
      y: 0.035,
      rz: 0.08,
    });
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 11; c++)
        k.box(
          0.042,
          0.02,
          0.048,
          -0.085 + r * 0.055,
          0.052 + r * 0.004,
          -0.31 + c * 0.062,
          (r + c) % 7 ? "#efe7d3" : "#a99b7c",
          { edges: 0, rz: 0.08 },
        );
  });
  // Paper, floppies, a cup that has been there a while.
  for (let i = 0; i < 6; i++)
    k.box(
      0.34,
      0.012,
      0.26,
      0.72,
      1.04 + i * 0.013,
      0.72,
      i % 2 ? "#e2d7bd" : bone,
      { ry: 0.06 * Math.sin(i * 9), edges: i === 5 ? 28 : 0 },
    );
  k.at(0.36, 1.04, 0.68, 0.5, () => {
    k.box(0.13, 0.012, 0.13, 0, 0, 0, "#31476b");
    k.box(0.13, 0.012, 0.13, 0.03, 0.013, 0.02, "#b9482f");
    k.box(0.06, 0.003, 0.07, 0.05, 0.025, 0.02, bone, { edges: 0 });
  });
  cup(k, 0.86, 1.12, 0.72, 0.8);
  // Chair
  const ch = "#b8472f";
  k.soft(0.66, 0.1, 0.68, 0.045, -0.42, 0.56, 0, ch);
  k.add(
    loft(
      [
        [0, 0, 0, 0.045, 0.24],
        [0.02, 0.2, 0, 0.05, 0.31],
        [0.0, 0.46, 0, 0.05, 0.3],
        [-0.03, 0.6, 0, 0.035, 0.22],
      ],
      20,
      3,
    ),
    ch,
    { x: -0.76, y: 0.8, rz: 0.12, edges: 0 },
  );
  k.tube(
    [
      [-0.5, 0.5, 0],
      [-0.72, 0.5, 0],
      [-0.8, 0.6, 0],
      [-0.79, 0.95, 0],
    ],
    0.025,
    ink,
  );
  k.cyl(0.035, 0.035, 0.42, -0.42, 0.16, 0, steel);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + 0.3;
    k.rod(
      [-0.42, 0.16, 0],
      [-0.42 + Math.cos(a) * 0.36, 0.08, Math.sin(a) * 0.36],
      0.026,
      ink,
    );
    k.ball(0.045, -0.42 + Math.cos(a) * 0.36, 0.045, Math.sin(a) * 0.36, ink);
  }
  g.add(k.mesh(mats));
  const j = janAt(mats, -0.42, 0, 0, {
    hip: [0, 0.56, 0],
    lean: 0.12,
    twist: 0.06,
    head: [-0.12, -0.02, 0],
    handL: "type",
    handR: "type",
    hL: [0.42, 0.878, -0.13],
    hR: [0.42, 0.878, 0.13],
    dL: [1, -0.12, 0.1],
    dR: [1, -0.12, -0.1],
    eL: [-0.5, -0.8, -0.9],
    eR: [-0.5, -0.8, 0.9],
    fL: [0.42, 0.085, -0.14],
    fR: [0.3, 0.085, 0.16],
  });
  g.add(j.g);
  return (t: number, live: boolean) => {
    const v = live ? look(t, 11, 0.52) : 0,
      burst = live ? Math.max(0, Math.sin(t * 0.9) + 0.65) : 0,
      b = Math.min(1, burst) * (1 - v);
    const L = j.targets.hL,
      R = j.targets.hR;
    L.set(
      0.42 + 0.02 * Math.sin(t * 5.1) * b,
      0.855 + 0.02 * Math.abs(Math.sin(t * 11)) * b,
      -0.12 + 0.045 * Math.sin(t * 3.7) * b,
    );
    R.set(
      0.42 + 0.02 * Math.cos(t * 4.3) * b,
      0.855 + 0.02 * Math.abs(Math.cos(t * 12.3)) * b,
      0.12 + 0.045 * Math.cos(t * 4.1) * b,
    );
    j.head.rotation.y = -0.12 + 0.08 * Math.sin(t * 0.45) - 0.62 * v;
    j.head.rotation.z = 0.06 + 0.2 * v;
    j.solve();
  };
}
function roomDesk(k: Kit) {
  // Low sideboard with books and a lamp
  k.box(0.9, 0.78, 3.0, 0.62, 0.2, -6.5, wood);
  for (const z of [-7.5, -6.5, -5.5])
    k.box(0.02, 0.62, 0.94, 1.08, 0.28, z, "#c98d54");
  for (const z of [-7.8, -5.2]) k.box(0.7, 0.2, 0.06, 0.62, 0, z, ink);
  const r = rng(9);
  let z = -6.1;
  const cols = ["#d9653b", bone, "#24424f", "#e0a94f", "#7c9a83", "#8f3b2c"];
  for (let i = 0; i < 9; i++) {
    const w = 0.07 + r() * 0.08,
      h = 0.42 + r() * 0.2;
    k.box(0.34, h, w, 0.5, 0.98, z - w / 2, cols[i % 6]);
    z -= w + 0.005;
  }
  k.at(0.6, 0.98, -5.62, 0, () => {
    k.cyl(0.17, 0.15, 0.035, 0, 0, 0, brass);
    k.lathe(
      [
        [0.05, 0.03],
        [0.1, 0.09],
        [0.115, 0.17],
        [0.085, 0.26],
        [0.03, 0.31],
        [0.022, 0.4],
      ],
      0,
      0,
      0,
      "#d9653b",
      { edges: 0 },
    );
    k.lathe(
      [
        [0.32, 0.36],
        [0.215, 0.72],
      ],
      0,
      0,
      0,
      butter,
      { glow: 0.55, edges: 0 },
    );
    k.cyl(0.215, 0.215, 0.004, 0, 0.716, 0, "#ffe9b0", { glow: 1, edges: 0 });
    k.add(
      new THREE.TorusGeometry(0.32, 0.009, 6, 40).rotateX(Math.PI / 2),
      brass,
      { y: 0.36, edges: 0 },
    );
    k.add(
      new THREE.TorusGeometry(0.215, 0.009, 6, 40).rotateX(Math.PI / 2),
      brass,
      { y: 0.72, edges: 0 },
    );
  });
  plant(k, 1.15, -4.35, 1.05);
  // Lounge chair and side table in the sun
  lounge(k, 4.7, 5.3, 0.7, "#d8a545", "#24424f");
  k.cyl(0.36, 0.36, 0.04, 6.1, 0.62, 5.0, "#8f3b2c");
  k.cyl(0.03, 0.03, 0.62, 6.1, 0, 5.0, ink);
  k.cyl(0.22, 0.2, 0.03, 6.1, 0, 5.0, ink);
  cup(k, 6.1, 0.67, 5.0, 0.8);
}

export { tileDesk, roomDesk };
