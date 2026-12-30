import * as THREE from "three";
import { Kit, loft, rng } from "./geometry.js";
import { D } from "./desk.js";
import { HUMAN, janAt } from "./personPlacement";
import type { Point3, SceneMaterials } from "./types";

const bone = "#efe6d2",
  ink = "#1d1719",
  steel = "#aeb0aa",
  wood = "#b57a45",
  brass = "#c79a4a";

function bike(k: Kit) {
  const S = HUMAN,
    P = (x: number, y: number, z = 0): Point3 => [x * S, y * S, z * S],
    sil = "#c9ccc8",
    r = 0.026;
  const BB = P(-0.02, 0.28),
    ST = P(-0.2, 0.86),
    SD = P(-0.23, 0.96),
    HT = P(0.4, 0.86),
    HB = P(0.44, 0.7);
  k.rod(BB, SD, r, sil);
  k.rod(ST, HT, r, sil);
  k.rod(BB, HB, r * 1.3, sil);
  k.rod(HT, HB, r * 1.3, sil);
  for (const z of [-0.06, 0.06]) {
    k.rod(P(-0.02, 0.28, z * 0.6), P(-0.45, 0.345, z), 0.016, sil);
    k.rod(P(-0.2, 0.84, z * 0.5), P(-0.45, 0.345, z), 0.014, sil);
    k.tube(
      [P(0.44, 0.7, z * 0.7), P(0.47, 0.58, z), P(0.56, 0.345, z)],
      0.02,
      ink,
    );
  }
  k.soft(0.36, 0.06, 0.18, 0.028, SD[0] - 0.02, SD[1] + 0.0, 0, ink);
  k.rod(HT, P(0.385, 0.93), 0.024, ink);
  k.rod(P(0.385, 0.93), P(0.47, 0.94), 0.024, ink);
  for (const s of [-1, 1])
    k.tube(
      [
        P(0.47, 0.94, 0),
        P(0.47, 0.945, s * 0.16),
        P(0.5, 0.945, s * 0.205),
        P(0.57, 0.95, s * 0.21),
        P(0.585, 0.88, s * 0.215),
        P(0.54, 0.81, s * 0.225),
        P(0.47, 0.81, s * 0.23),
      ],
      0.021,
      "#7a4a30",
      { steps: 40 },
    );
  for (const s of [-1, 1])
    k.rod(P(0.575, 0.95, s * 0.21), P(0.6, 1.02, s * 0.208), 0.024, ink);
  // Trainer: an A-frame at the rear axle and a roller under the tyre
  for (const s of [-1, 1]) {
    k.rod(P(-0.45, 0.345, s * 0.1), P(-0.72, 0.02, s * 0.27), 0.022, ink);
    k.rod(P(-0.45, 0.345, s * 0.1), P(-0.2, 0.02, s * 0.27), 0.022, ink);
  }
  k.rod(P(-0.72, 0.02, -0.32), P(-0.72, 0.02, 0.32), 0.022, ink);
  k.rod(P(-0.2, 0.02, -0.32), P(-0.2, 0.02, 0.32), 0.022, ink);
  k.add(
    new THREE.CylinderGeometry(0.075, 0.075, 0.2, 20).rotateX(Math.PI / 2),
    "#dd7f5c",
    { x: -0.97, y: 0.2, z: 0, edges: 0 },
  );
  k.soft(0.3, 0.05, 0.16, 0.02, 0.57 * S, 0, 0, "#4a3140");
}
function wheel(mats: SceneMaterials) {
  const k = new Kit(),
    R = 0.335 * HUMAN;
  k.add(new THREE.TorusGeometry(R, 0.036, 9, 44), ink, { edges: 0, ao: 1 });
  k.add(new THREE.TorusGeometry(R - 0.04, 0.014, 6, 44), "#b78a4e", {
    edges: 0,
    ao: 1,
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    k.rod(
      [0, 0, i % 2 ? 0.03 : -0.03],
      [Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04), 0],
      0.0045,
      steel,
      { sides: 4, ao: 1 },
    );
  }
  k.add(
    new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12).rotateX(Math.PI / 2),
    steel,
    { edges: 0, ao: 1 },
  );
  k.add(
    new THREE.CylinderGeometry(0.018, 0.018, 0.01, 8).rotateX(Math.PI / 2),
    "#dd7f5c",
    { x: R * 0.6, z: 0, edges: 0, ao: 1 },
  );
  return k.mesh(mats);
}
function tileOff(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit();
  bike(k);
  g.add(k.mesh(mats));
  const w1 = wheel(mats),
    w2 = wheel(mats);
  w1.position.set(-0.45 * HUMAN, 0.345 * HUMAN, 0);
  w2.position.set(0.56 * HUMAN, 0.345 * HUMAN, 0);
  g.add(w1, w2);
  const ck = new Kit();
  ck.add(new THREE.TorusGeometry(0.12, 0.014, 6, 30), steel, {
    z: 0.09,
    edges: 0,
    ao: 1,
  });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    ck.rod(
      [0, 0, 0.09],
      [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.09],
      0.01,
      steel,
      { ao: 1 },
    );
  }
  for (const s of [-1, 1]) {
    ck.rod([0, 0, s * 0.12], [0, s * 0.17 * HUMAN, s * 0.13], 0.018, ink, {
      ao: 1,
    });
  }
  const cr = ck.mesh(mats);
  cr.position.set(-0.02 * HUMAN, 0.28 * HUMAN, 0);
  g.add(cr);
  const pedal = new Map<"L" | "R", THREE.Object3D>();
  for (const [s, q] of [
    ["R", 1],
    ["L", -1],
  ] as const) {
    const p = new Kit();
    p.box(0.13, 0.026, 0.12, 0, -0.013, q * 0.19, ink, { edges: 0, ao: 1 });
    p.rod([0, 0, q * 0.12], [0, 0, q * 0.25], 0.012, steel, { ao: 1 });
    const mesh = p.mesh(mats);
    pedal.set(s, mesh);
    g.add(mesh);
  }
  const j = janAt(mats, 0, 0, 0, {
    helmet: true,
    hip: [-0.21, 1.03, 0],
    lean: 0.78,
    head: [-0.12, 0.12, 0],
    hL: [0.485, 1.01, -0.212],
    hR: [0.485, 1.01, 0.212],
    dL: [0.85, -0.5, 0],
    dR: [0.85, -0.5, 0],
    eL: [-0.3, -1, -0.35],
    eR: [-0.3, -1, 0.35],
    fL: [0, 0.2, -0.12],
    fR: [0, 0.4, 0.12],
    kL: [1, 0.5, 0],
    kR: [1, 0.5, 0],
  });
  const hk = new Kit();
  hk.add(
    loft(
      [
        [-0.012, 0.066, 0, 0.124, 0.098],
        [-0.01, 0.105, 0, 0.127, 0.1],
        [-0.012, 0.155, 0, 0.102, 0.08],
        [-0.016, 0.188, 0, 0.045, 0.035],
      ],
      24,
      2.2,
    ),
    "#efe6d2",
    { edges: 0, ao: 1 },
  );
  for (const z of [-0.045, 0, 0.045])
    hk.tube(
      [
        [0.098, 0.13, z],
        [0.03, 0.184, z * 0.8],
        [-0.07, 0.178, z * 0.8],
        [-0.134, 0.115, z],
      ],
      0.01,
      "#5a3154",
      { ao: 1 },
    );
  j.head.add(hk.mesh(mats));
  g.add(j.g);
  g.children.forEach((c) => {
    c.position.x -= 0.075;
  }); // keeps the front tyre inside the lantern
  let a = 0,
    v = 0,
    previousTime: number | undefined;
  return (t: number, live: boolean, dt: number) => {
    const elapsed =
      previousTime === undefined
        ? 0
        : Math.min(dt, Math.max(0, t - previousTime));
    previousTime = t;
    v +=
      ((live ? 5.2 + 0.8 * Math.sin(t * 0.4) : 1.6) - v) * Math.min(1, elapsed);
    a += v * elapsed;
    cr.rotation.z = -a;
    w1.rotation.z = w2.rotation.z = -a * 2.6;
    for (const [s, q] of [
      ["R", 1],
      ["L", -1],
    ] as const) {
      const px = -0.02 + Math.sin(a) * 0.17 * q,
        py = 0.28 + Math.cos(a) * 0.17 * q,
        f = -0.12 - 0.16 * Math.sin(a) * q,
        c = Math.cos(f),
        n = Math.sin(f),
        x = -0.07,
        y = 0.084;
      j.targets[`f${s}`].set(px + x * c - y * n, py + x * n + y * c, q * 0.138);
      j.footPitch[s] = f;
      pedal.get(s)!.position.set(px * HUMAN - 0.075, py * HUMAN, 0);
      pedal.get(s)!.rotation.z = f;
    }
    j.torso.rotation.x = 0.03 * Math.sin(a);
    j.solve();
  };
}
const dune = (x: number, z: number) => {
  const s = THREE.MathUtils.smoothstep,
    u = (z - 1.9 - 0.35 * Math.sin(x * 1.3)) / 2.9,
    v = (x - 1.6 - 0.3 * Math.sin(z * 0.9)) / 1.8,
    w = Math.min(1, Math.max(0, 0.5 + (v - u) / 0.7)),
    q = v + (u - v) * w - 0.35 * w * (1 - w),
    edge = s(q, 0, 0.9);
  const px = 5.1 + Math.sin(z * 0.62 + 0.4) * 0.85,
    d = Math.abs(x - px),
    path = s(d, 0.34, 1.25);
  const hill =
    0.62 +
    0.42 * Math.sin(x * 0.9 + z * 0.7) +
    0.4 * Math.sin(z * 0.85 - 1.2) +
    0.2 * Math.sin(x * 2.1 - z * 0.6);
  return [
    edge * (0.06 + 0.16 * s(z, 3, 9) + Math.max(0.03, hill) * path) +
      Math.max(-0.2, Math.min(0.05, q * 0.5)),
    path,
  ];
};
function roomOff(k: Kit) {
  // Dunes have come indoors, with a gravel track running to the lift
  const nx = 70,
    nz = 130,
    X0 = 1.5,
    X1 = D - 0.02,
    Z0 = 1.7,
    Z1 = 15,
    pos = [],
    col = [],
    idx = [],
    c = new THREE.Color(),
    sand = new THREE.Color("#c98a62"),
    sand2 = new THREE.Color("#b5714f"),
    grav = new THREE.Color("#e6c39a"),
    r = rng(3);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = X0 + ((X1 - X0) * i) / nx,
        z = Z0 + ((Z1 - Z0) * j) / nz,
        [h, p] = dune(x, z);
      pos.push(x, h - 0.02, z);
      c.copy(grav)
        .lerp(sand, THREE.MathUtils.smoothstep(p, 0.02, 0.25))
        .lerp(sand2, THREE.MathUtils.smoothstep(h, 0.9, 0.2) * 0.35);
      if (p < 0.2) c.multiplyScalar(0.92 + r() * 0.16);
      col.push(c.r, c.g, c.b);
      if (i && j) {
        const a = (j - 1) * (nx + 1) + i - 1,
          b = a + 1,
          d = a + nx + 1,
          e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("tint", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add(g, sand, { edges: 0, ao: 1 });
  // Cut face of the sand at the floor's edge
  const cut = [],
    ci = [];
  for (let j = 0; j <= nz; j++) {
    const z = Z0 + ((Z1 - Z0) * j) / nz;
    cut.push(X1, 0, z, X1, Math.max(0, dune(X1, z)[0] - 0.02), z);
    if (j) {
      const a = (j - 1) * 2;
      ci.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.Float32BufferAttribute(cut, 3));
  cg.setIndex(ci);
  cg.computeVertexNormals();
  k.add(cg, "#8f5540", { edges: 0, ao: 1 });
  // Marram grass
  const blade = (x: number, y: number, z: number, a: number, len: number, bend: number, col2: string) => {
    const L = 5,
      p = [],
      ix = [],
      w = 0.018;
    for (let j = 0; j <= L; j++) {
      const t = j / L,
        q = bend * t * t,
        ww = w * (1 - t * 0.9);
      p.push(
        q,
        len * t - bend * 0.4 * t * t,
        -ww,
        q,
        len * t - bend * 0.4 * t * t,
        ww,
      );
      if (j) {
        const b = (j - 1) * 2;
        ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    gg.setIndex(ix);
    gg.computeVertexNormals();
    k.add(gg, col2, { x, y, z, ry: a, edges: 0, ao: 0.95 });
  };
  for (let i = 0; i < 46; i++) {
    const x = 2.4 + r() * 5.8,
      z = 3.4 + r() * 9,
      [h, p] = dune(x, z);
    if (p < 0.9 || h < 0.35) continue;
    for (let b = 0; b < 11; b++)
      blade(
        x + (r() - 0.5) * 0.16,
        h - 0.04,
        z + (r() - 0.5) * 0.16,
        r() * 6.28,
        0.42 + r() * 0.42,
        0.16 + r() * 0.28,
        b % 3 ? "#8f9a5a" : "#c2b877",
      );
  }
  // Bench, running shoes, towel and goggles on hooks
  k.box(0.7, 0.08, 3.0, 0.7, 0.62, -5.2, wood);
  for (const z of [-6.4, -4.0]) k.box(0.56, 0.62, 0.08, 0.7, 0, z, "#8f5a31");
  const shoe = (x: number, y: number, z: number, ry: number, c1: string) =>
    k.at(x, y, z, ry, () => {
      k.add(
        loft(
          [
            [0.05, 0, 0, 0.21, 0.075],
            [0.05, 0.05, 0, 0.215, 0.08],
          ],
          18,
          2.6,
        ),
        bone,
        { edges: 0 },
      );
      k.add(
        loft(
          [
            [0.05, 0.05, 0, 0.2, 0.072],
            [0.02, 0.1, 0, 0.16, 0.068],
            [-0.05, 0.16, 0, 0.09, 0.06],
            [-0.07, 0.2, 0, 0.07, 0.055],
          ],
          18,
          2.4,
        ),
        c1,
        { edges: 0 },
      );
    });
  shoe(0.72, 0.7, -6.2, 0.2, "#dd7f5c");
  shoe(0.74, 0.7, -6.46, 0.02, "#dd7f5c");
  k.box(0.05, 0.12, 3.2, 0.04, 2.5, -5.2, wood);
  for (let i = 0; i < 5; i++)
    k.rod(
      [0.05, 2.56, -4.0 - i * 0.6],
      [0.2, 2.6, -4.0 - i * 0.6],
      0.022,
      brass,
    );
  k.add(
    loft(
      [
        [0, 0, 0, 0.05, 0.36],
        [0, 0.7, 0, 0.06, 0.3],
        [0, 1.15, 0, 0.05, 0.1],
        [0, 1.22, 0, 0.02, 0.03],
      ],
      18,
      2.4,
    ),
    "#dd7f5c",
    { x: 0.17, y: 1.36, z: -4.62, edges: 0 },
  );
  k.box(0.115, 0.08, 0.66, 0.17, 1.52, -4.62, bone, { edges: 0 });
  k.tube(
    [
      [0.2, 2.56, -5.8],
      [0.18, 2.3, -5.96],
      [0.18, 2.1, -5.92],
    ],
    0.012,
    ink,
  );
  k.tube(
    [
      [0.2, 2.56, -5.8],
      [0.18, 2.3, -5.64],
      [0.18, 2.1, -5.68],
    ],
    0.012,
    ink,
  );
  for (const s of [-0.075, 0.075])
    k.ball(0.075, 0.2, 2.06, -5.8 + s, "#4f9088", { s: [0.5, 0.75, 1] });
  k.add(
    loft(
      [
        [0, 0, 0, 0.04, 0.26],
        [0, 0.5, 0, 0.04, 0.26],
        [0, 0.74, 0, 0.04, 0.17],
        [0, 0.8, 0, 0.03, 0.08],
      ],
      20,
      3,
    ),
    "#7fa8a6",
    { x: 0.62, y: 0.7, z: -5.9, rz: 0.35, edges: 0 },
  );
}

export { roomOff, tileOff };
