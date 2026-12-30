import * as THREE from "three";
import { Kit, V, loft, rng } from "./geometry.js";
import { thumb } from "./person.js";
import { cup, lounge } from "./desk.js";
import { janAt } from "./personPlacement";
import type { Point3, SceneMaterials } from "./types";

const bone = "#efe6d2",
  ink = "#1d1719",
  wood = "#b57a45",
  brass = "#c79a4a";

const STAIR = {
  x0: 0.12,
  x1: 2.05,
  z0: 4.2,
  run: 2.05,
  rise: 0.32,
  n: 9,
  h(z: number) {
    return this.rise * (Math.floor((this.z0 - z) / this.run) + 1);
  },
};
function tileExp(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit(),
    cx = -0.14,
    cz = 0.2,
    ry = 0.12,
    tx = 0.12,
    tz = -0.68;
  lounge(k, cx, cz, ry, "#2f6f78");
  k.cyl(0.27, 0.27, 0.04, tx, 0.72, tz, wood);
  k.cyl(0.028, 0.028, 0.72, tx, 0, tz, ink);
  k.cyl(0.2, 0.17, 0.03, tx, 0, tz, ink);
  k.box(0.3, 0.05, 0.21, tx - 0.07, 0.76, tz - 0.02, "#e0a94f", { ry: 0.5 });
  k.box(0.27, 0.04, 0.19, tx - 0.07, 0.81, tz - 0.02, bone, { ry: 0.25 });
  cup(k, tx + 0.14, 0.76, tz + 0.1, 0.75);
  g.add(k.mesh(mats));
  // The open book, in its own frame: x to the top of the page, z across, y out of the page.
  const B = V(0.265, 0.88, 0),
    tilt = 0.34,
    fold = 0.13,
    book = new THREE.Group(),
    q = new Kit(),
    pw = 0.152,
    ph = 0.222,
    flat = { edges: 0, ao: 1 };
  for (const s of [-1, 1])
    q.at(0, 0, 0, 0, () => {
      q.m.multiply(new THREE.Matrix4().makeRotationX(-s * fold));
      q.box(
        ph + 0.016,
        0.006,
        pw + 0.008,
        0,
        -0.006,
        (s * (pw + 0.008)) / 2,
        "#1d4256",
        { ao: 1 },
      );
      const prof: [number, number][] = [
        [0, 0],
        [0, 0.012],
        [0.02, 0.024],
        [0.055, 0.027],
        [0.105, 0.021],
        [pw, 0.012],
        [pw, 0],
      ];
      q.slab(prof, ph, "#f3ead6", {
        x: -ph / 2,
        ry: Math.PI / 2,
        s: [-s, 1, 1],
        ao: 1,
        edges: 50,
      });
      for (let i = 0; i < 8; i++)
        if (s > 0 || i > 3)
          q.box(
            0.006,
            0.0015,
            i % 4 === 3 ? 0.06 : 0.1,
            0.082 - i * 0.023,
            0.0232,
            s * (i % 4 === 3 ? 0.06 : 0.08),
            "#8d8674",
            { rx: s * 0.115, ...flat },
          );
      if (s < 0)
        q.box(0.088, 0.0015, 0.1, 0.05, 0.0232, -0.08, "#d9653b", {
          rx: -0.115,
          ...flat,
        });
    });
  book.add(q.mesh(mats));
  book.position.copy(B);
  book.rotation.z = tilt;
  // The turning page is five hinged strips, so it bends on its way over.
  const page = new THREE.Group(),
    strips: THREE.Group[] = [],
    N = 5,
    sw = (pw - 0.004) / N;
  page.position.y = 0.026;
  page.visible = false;
  book.add(page);
  for (let i = 0; i < N; i++) {
    const leaf = new Kit();
    leaf.box(ph - 0.004, 0.0015, sw + 0.0015, 0, -0.00075, sw / 2, "#fbf3e0", {
      ao: 1,
      glow: 0.35,
    });
    const h = new THREE.Group();
    h.add(leaf.mesh(mats));
    if (i) h.position.z = sw;
    (strips[i - 1] || page).add(h);
    strips.push(h);
  }
  // Each hand carries its half by the outer edge: fingers flat under the cover, thumb over the rim onto the margin.
  const cs = Math.cos(tilt),
    sn = Math.sin(tilt),
    dir = (x: number, y: number, z: number) => V(x * cs - y * sn, x * sn + y * cs, z),
    half = (s: number, u: number, w: number, n: number) =>
      dir(
        u,
        Math.cos(fold) * n + Math.sin(fold) * w,
        s * (Math.cos(fold) * w - Math.sin(fold) * n),
      );
  const point = (v: THREE.Vector3): Point3 => [v.x, v.y, v.z];
  const arm = (s: number) => ({
      h: point(half(s, -0.078, 0.2, -0.0215).add(B)),
      d: point(half(s, 0.75, -0.66, 0)),
      p: point(half(s, 0, 0, 1)),
    }),
    L = arm(-1),
    Rt = arm(1);
  const j = janAt(mats, cx, cz, ry, {
    brow: 0.0045,
    handL: "under",
    handR: "under",
    hip: [-0.05, 0.5, 0],
    lean: -0.24,
    twist: 0,
    head: [0, 0, 0],
    hL: L.h,
    hR: Rt.h,
    dL: L.d,
    dR: Rt.d,
    palmL: L.p,
    palmR: Rt.p,
    eL: [-0.35, -1, -0.8],
    eR: [-0.35, -1, 0.8],
    fL: [0.38, 0.085, -0.03],
    fR: [0.51, 0.25, -0.2],
    kL: [1, 0.6, 0.08],
    kR: [0.2, 1, -0.12],
    pR: -0.3,
    yR: 0.1,
  });
  const thumbs = new Map<"L" | "R", THREE.Object3D>();
  for (const [s, z] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const root: Point3 = [0, 0.02, 0.022 * z],
      th = thumb(new Kit(), [
        [0, 0, 0],
        [0.027, 0.024, 0.02 * z],
        [0.0465, 0.052, 0.02 * z],
        [0.0525, 0.074, 0.013 * z],
        [0.0515, 0.092, 0.007 * z],
      ]).mesh(mats);
    th.position.set(...root);
    thumbs.set(s, th);
    j.arm[s].hand.add(th);
  }
  j.g.add(book);
  g.add(j.g);
  const S = THREE.MathUtils.smoothstep;
  return (t: number) => {
    // Reads down the page, lifts a thumb to let it turn, and sometimes looks up. The book never leaves his hands.
    const c = (t / 13 + 0.1) % 1,
      w = S(c, 0.52, 0.65),
      v = S(c, 0.74, 0.79) * (1 - S(c, 0.93, 0.98)),
      up = (a: number, b: number, d: number, e: number) => S(c, a, b) * (1 - S(c, d, e));
    page.visible = c > 0.52 && c < 0.65;
    const curl = 0.32 * Math.sin(w * Math.PI) * (w < 0.5 ? 1 : -0.6);
    strips.forEach((h, i) => {
      h.rotation.x = i
        ? -curl * (1 - 2 * w * (w < 0.5 ? 1 : 0)) * 0.9
        : -(0.22 + (Math.PI - 0.44) * w - curl * 1.2);
    });
    thumbs.get("R")!.rotation.z = -0.42 * up(0.49, 0.52, 0.57, 0.61);
    thumbs.get("L")!.rotation.z = -0.42 * up(0.58, 0.61, 0.645, 0.67);
    j.head.rotation.y = -0.1 + 0.07 * Math.sin(t * 1.5) * (1 - v) - 0.5 * v;
    j.head.rotation.z = -0.6 - 0.04 * Math.sin(t * 0.4) + 0.42 * v;
    j.footPitch.R = -0.3 + 0.07 * Math.sin(t * 1.7);
    j.solve();
  };
}
function phone(k: Kit, x: number, y: number, z: number, s: number, col: string) {
  const tilt = -0.72,
    on = (u: number, v: number, h: number) => [
      (0.11 + Math.sin(-tilt) * h - Math.cos(tilt) * u) * s,
      (0.13 + Math.cos(tilt) * h + Math.sin(-tilt) * u) * s,
      v * s,
    ];
  k.at(x, y, z, -0.62, () => {
    k.add(
      loft(
        [
          [0.02, 0, 0, 0.23, 0.23],
          [0.02, 0.045, 0, 0.23, 0.23],
          [-0.05, 0.2, 0, 0.115, 0.17],
          [-0.05, 0.225, 0, 0.1, 0.16],
        ].map(([x, y, z, dx, dz]): [number, number, number, number, number] => [x * s, y * s, z * s, dx * s, dz * s]),
        28,
        7,
      ),
      col,
      { edges: 0 },
    );
    const disc = (r: number, h: number, t: number, c: string, u = 0, v = 0) => {
      const p = on(u, v, h);
      k.add(new THREE.CylinderGeometry(r * s, r * s, t * s, 28), c, {
        x: p[0],
        y: p[1],
        z: p[2],
        rz: tilt,
        edges: 0,
      });
    };
    disc(0.125, 0.038, 0.02, bone);
    disc(0.05, 0.052, 0.012, col);
    for (let i = 0; i < 9; i++) {
      const a = 0.5 + i * 0.6;
      disc(0.016, 0.047, 0.008, ink, Math.cos(a) * 0.088, Math.sin(a) * 0.088);
    }
    for (const q of [-0.1, 0.1])
      k.box(0.05 * s, 0.05 * s, 0.035 * s, -0.05 * s, 0.22 * s, q * s, ink, {
        edges: 0,
      });
    k.tube(
      [
        [-0.05 * s, 0.25 * s, -0.24 * s],
        [-0.05 * s, 0.3 * s, -0.12 * s],
        [-0.05 * s, 0.3 * s, 0.12 * s],
        [-0.05 * s, 0.25 * s, 0.24 * s],
      ],
      0.032 * s,
      col,
    );
    for (const q of [-0.25, 0.25])
      k.ball(0.06 * s, -0.05 * s, 0.225 * s, q * s, col);
  });
}
function roomExp(k: Kit) {
  const S = STAIR,
    X = (S.x0 + S.x1) / 2,
    W = S.x1 - S.x0;
  for (let i = 0; i < S.n; i++) {
    const z = S.z0 - S.run * (i + 0.5),
      h = S.rise * (i + 1);
    k.box(W, h, S.run, X, 0, z, i % 2 ? "#97402f" : "#9d4431", { ao: 1 });
    k.box(W, 0.035, 0.07, X, h, z + S.run / 2 - 0.035, brass, {
      edges: 0,
      ao: 1,
    });
  }
  const top = (i: number) => S.rise * (i + 1),
    zc = (i: number) => S.z0 - S.run * (i + 0.5);
  // 1 Design school: a chair at model scale
  k.at(1.15, top(0), zc(0), 0.4, () => {
    k.box(0.62, 0.035, 0.6, 0, 0.46, 0, "#e8c58a", { rz: -0.06 });
    k.box(0.035, 0.62, 0.56, -0.32, 0.5, 0, "#e8c58a", { rz: 0.2 });
    for (const s of [-0.25, 0.25]) {
      k.box(0.05, 0.47, 0.04, 0.24, 0, s, "#c98d54");
      k.box(0.05, 0.47, 0.04, -0.26, 0, s, "#c98d54");
    }
  });
  // 2 Service desk: the phone
  k.box(0.7, 0.34, 0.8, 1.2, top(1), zc(1), "#5e2a3a");
  phone(k, 1.2, top(1) + 0.34, zc(1), 1.35, "#efe6d2");
  // 3 Support: laptops queued for migration
  for (let i = 0; i < 6; i++)
    k.box(
      0.62,
      0.05,
      0.84,
      1.2,
      top(2) + i * 0.055,
      zc(2) + 0.25,
      i % 2 ? "#48414a" : "#5b545c",
      { ry: Math.sin(i * 5) * 0.07 },
    );
  k.at(1.2, top(2) + 0.33, zc(2) + 0.25, 0.05, () => {
    k.box(0.58, 0.03, 0.8, 0, 0, 0, "#5b545c");
    k.add(new THREE.BoxGeometry(0.025, 0.55, 0.8), "#48414a", {
      x: -0.36,
      y: 0.28,
      rz: 0.26,
    });
    k.add(new THREE.BoxGeometry(0.005, 0.48, 0.72), "#bcd7e6", {
      x: -0.342,
      y: 0.285,
      rz: 0.26,
      glow: 0.9,
      edges: 0,
    });
  });
  // 4 Plant breeding: a crate of seedlings
  k.at(1.2, top(3), zc(3), 0.08, () => {
    for (const s of [-0.4, 0.4])
      for (let i = 0; i < 3; i++)
        k.box(0.05, 0.12, 1.1, s, 0.03 + i * 0.16, 0, "#cf9a5b");
    for (const s of [-0.53, 0.53])
      for (let i = 0; i < 3; i++)
        k.box(0.8, 0.12, 0.05, 0, 0.03 + i * 0.16, s, "#cf9a5b");
    k.box(0.74, 0.3, 1.0, 0, 0.08, 0, "#4a2f22", { edges: 0 });
    const r = rng(12);
    for (let i = 0; i < 26; i++)
      k.add(
        new THREE.SphereGeometry(0.16, 8, 6),
        i % 3 ? "#7f9a4c" : "#a6b868",
        {
          x: -0.28 + r() * 0.56,
          y: 0.46 + r() * 0.16,
          z: -0.42 + r() * 0.84,
          ry: r() * 6,
          rz: r() - 0.5,
          s: [1, 0.35, 0.55],
          edges: 0,
        },
      );
  });
  // 5 Where the stair leads: groceries
  k.at(1.66, top(4), zc(4) + 0.41, -0.06, () => {
    k.m.multiply(new THREE.Matrix4().makeScale(0.85, 0.85, 0.85));
    basket(k);
  });
}
function basket(k: Kit) {
  const col = "#2f6480",
    dark = "#1d4256",
    h = 0.46,
    B = [0.29, 0.43],
    T = [0.37, 0.54],
    at = (u: readonly [number, number], y: number): Point3 => {
      const t = y / h;
      return [
        (B[0] + (T[0] - B[0]) * t) * u[0],
        y,
        (B[1] + (T[1] - B[1]) * t) * u[1],
      ];
    };
  // Moulded bottom, slatted sides that flare out, a solid band and a rolled rim
  k.box(B[0] * 2, 0.03, B[1] * 2, 0, 0.02, 0, dark, { edges: 0 });
  const wall = (n: number, side: (v: number) => readonly [number, number]) => {
    for (let i = 0; i <= n; i++) {
      const v = (i / n) * 2 - 1,
        a = at(side(v), 0.02),
        b = at(side(v), h);
      k.rod(a, b, 0.017, col, { sides: 6 });
    }
  };
  for (const s of [-1, 1]) {
    wall(8, (v) => [s, v]);
    wall(6, (v) => [v, s]);
  }
  const ring = (y: number, w: number, t: number, c = col) => {
    const a = at([1, 1], y + t / 2);
    for (const s of [-1, 1]) {
      k.box(w, t, a[2] * 2 + w, s * a[0], y, 0, c, { edges: 0 });
      k.box(a[0] * 2 + w, t, w, 0, y, s * a[2], c, { edges: 0 });
    }
  };
  ring(0.02, 0.04, 0.05);
  ring(0.2, 0.03, 0.045);
  ring(h - 0.09, 0.035, 0.09);
  ring(h - 0.01, 0.07, 0.035, "#3f7c9b");
  // Shopping, resting on a dark filling
  const f = at([1, 1], 0.24);
  k.box(f[0] * 2 - 0.05, 0.2, f[2] * 2 - 0.05, 0, 0.05, 0, "#16303f", {
    edges: 0,
  });
  k.at(-0.13, 0.27, -0.31, 0.1, () => {
    k.box(0.2, 0.38, 0.2, 0, 0, 0, bone, { edges: 0 });
    k.box(0.204, 0.12, 0.204, 0, 0.1, 0, "#7fb0cf", { edges: 0 });
    k.add(
      new THREE.CylinderGeometry(0.1155, 0.1155, 0.2, 3)
        .rotateZ(Math.PI / 2)
        .rotateX(-Math.PI / 2),
      bone,
      { y: 0.415, s: [1, 0.62, 1], edges: 0 },
    );
    k.box(0.2, 0.05, 0.012, 0, 0.47, 0, bone, { edges: 0 });
  });
  k.add(
    loft(
      [
        [0, 0, 0, 0.03, 0.03],
        [0, 0.04, 0, 0.065, 0.065],
        [0, 0.4, 0, 0.075, 0.075],
        [0, 0.76, 0, 0.062, 0.062],
        [0, 0.82, 0, 0.025, 0.025],
      ],
      16,
      2,
    ),
    "#d99a55",
    { x: -0.17, y: 0.36, z: 0.42, rx: -0.95, edges: 0 },
  );
  for (let i = 0; i < 4; i++)
    k.add(new THREE.TorusGeometry(0.064, 0.008, 5, 12, 2.4), "#f0c88a", {
      x: -0.17,
      y: 0.4 + (0.16 + i * 0.14) * Math.cos(0.95),
      z: 0.42 - (0.16 + i * 0.14) * Math.sin(0.95),
      rx: -0.95 + 1.35,
      edges: 0,
    });
  for (const [x, y, z, r, c] of [
    [0.17, 0.34, 0.1, 0.1, "#e0803a"],
    [0.16, 0.34, 0.31, 0.1, "#e0803a"],
    [0.02, 0.34, 0.28, 0.095, "#d86f2f"],
    [0.1, 0.44, 0.2, 0.095, "#e88f45"],
  ] as const) {
    k.ball(r, x, y, z, c);
    k.ball(0.012, x + 0.01, y + r * 0.98, z, "#5a6a35");
  }
  const r = rng(21);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      q = 0.03 + (i / 16) * 0.12;
    k.add(new THREE.SphereGeometry(0.1, 9, 7), i % 3 ? "#7f9a4c" : "#a6b868", {
      x: 0.17 + Math.cos(a) * q,
      y: 0.42 - q * 0.5,
      z: -0.28 + Math.sin(a) * q,
      ry: -a,
      rz: 0.9 - q * 3 + r() * 0.2,
      s: [0.75, 0.16, 0.7],
      edges: 0,
    });
  }
  // Two hinged handles, raised and meeting in the middle
  const y = h - 0.03,
    e = T[1] - 0.06,
    x = T[0] + 0.03,
    hy = 0.96;
  for (const s of [-1, 1]) {
    k.tube(
      [
        [s * x, y, -e],
        [s * 0.045, hy - 0.02, -e * 0.62],
        [s * 0.022, hy, -e * 0.45],
        [s * 0.022, hy, e * 0.45],
        [s * 0.045, hy - 0.02, e * 0.62],
        [s * x, y, e],
      ],
      0.02,
      ink,
      { tension: 0.06, steps: 60 },
    );
    k.rod([s * 0.024, hy, -0.15], [s * 0.024, hy, 0.15], 0.032, ink);
    for (const q of [-e, e]) k.ball(0.036, s * x, y, q, ink);
  }
}

export { roomExp, tileExp };
