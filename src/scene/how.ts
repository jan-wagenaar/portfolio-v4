import * as THREE from "three";
import { Kit, V } from "./geometry.js";
import { plant } from "./desk.js";
import { janAt } from "./personPlacement";
import { wrist } from "./wrist";
import type { Point3, SceneMaterials, SceneState } from "./types";

const bone = "#efe6d2",
  ink = "#1d1719",
  wood = "#b57a45",
  brass = "#c79a4a";
/* ---------- floor 3: how I work, a switchboard ---------- */
const CABLES: [string, number, number, number, number][] = [
  ["#d9653b", 0.1, 0.24, 0.52, 0.8],
  ["#efe6d2", 0.22, 0.4, 0.3, 0.62],
  ["#1f5f63", 0.34, 0.72, 0.62, 0.3],
  ["#e8c766", 0.52, 0.86, 0.36, 0.76],
  ["#8fb3b0", 0.62, 0.12, 0.7, 0.24],
  ["#c9b2d8", 0.8, 0.58, 0.44, 0.88],
  ["#b9553a", 0.92, 0.7, 0.72, 0.4],
];
const SB = { x: 3.35, z: 5.0, w: 3.6, h: 2.35, y: 1.05 };
function tileHow(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit(),
    bx = -0.76,
    z0 = -0.5,
    z1 = 1.06,
    zc = (z0 + z1) / 2,
    w = z1 - z0,
    y0 = 1.0,
    h = 1.22,
    X = bx + 0.045;
  // A board on a stand. The lines come in as a tangle and leave in order; he is drawing the last one.
  for (const z of [z0 + 0.12, z1 - 0.12]) {
    k.box(0.06, 2.24, 0.06, bx - 0.06, 0.06, z, "#7a4a22");
    k.box(0.66, 0.06, 0.08, bx + 0.02, 0, z, "#7a4a22");
  }
  k.box(0.05, 0.05, w - 0.24, bx - 0.06, 0.42, zc, "#7a4a22");
  k.box(0.05, h + 0.1, w + 0.1, bx, y0 - 0.05, zc, "#7a4a22");
  k.box(0.02, h, w, bx + 0.03, y0, zc, bone);
  k.box(0.12, 0.025, 0.86, bx + 0.08, y0 - 0.075, zc, "#7a4a22");
  [ink, "#1f5f63", "#8a6fa6", "#d39a2e"].forEach((c, i) =>
    k.rod(
      [bx + 0.09, y0 - 0.035, zc - 0.26 + i * 0.15],
      [bx + 0.09, y0 - 0.035, zc - 0.15 + i * 0.15],
      0.015,
      c,
    ),
  );
  const P = (u: number, v: number, d = 0): Point3 => [X + d, y0 + v * h, z1 - u * w],
    wide = ([u, v]: readonly [number, number]): [number, number] => [u < 0.6 ? 0.06 + (u - 0.06) * 1.2 : u, v],
    line = (q: Kit, c: string, pts: [number, number][], d: number) =>
      q.tube(
        pts.map(wide).map(([u, v]) => P(u, v, d)),
        0.0165,
        c,
        { steps: 90, sides: 6, ao: 1 },
      );
  line(
    k,
    ink,
    [
      [0.06, 0.74],
      [0.18, 0.3],
      [0.33, 0.2],
      [0.33, 0.52],
      [0.2, 0.55],
      [0.38, 0.16],
      [0.52, 0.17],
      [0.94, 0.17],
    ],
    0,
  );
  line(
    k,
    "#1f5f63",
    [
      [0.06, 0.2],
      [0.18, 0.66],
      [0.33, 0.82],
      [0.4, 0.5],
      [0.26, 0.38],
      [0.42, 0.33],
      [0.54, 0.33],
      [0.94, 0.33],
    ],
    0.004,
  );
  line(
    k,
    "#8a6fa6",
    [
      [0.06, 0.9],
      [0.17, 0.8],
      [0.24, 0.26],
      [0.38, 0.3],
      [0.36, 0.74],
      [0.46, 0.81],
      [0.56, 0.81],
      [0.94, 0.81],
    ],
    0.008,
  );
  line(
    k,
    "#d39a2e",
    [
      [0.06, 0.56],
      [0.19, 0.44],
      [0.32, 0.1],
      [0.43, 0.36],
      [0.33, 0.62],
      [0.46, 0.65],
      [0.56, 0.65],
      [0.94, 0.65],
    ],
    0.012,
  );
  g.add(k.mesh(mats));
  const start = [
      [0.06, 0.37],
      [0.14, 0.15],
      [0.27, 0.46],
      [0.38, 0.68],
      [0.29, 0.8],
      [0.42, 0.52],
    ].map(([u, v]) => wide([u, v])),
    last = new Kit(),
    u0 = 0.585,
    u1 = 0.94,
    lv = 0.49;
  last.tube(
    [...start, [u0, lv], [u1, lv]].map(([u, v]) => P(u, v, 0.016)),
    0.0165,
    "#d9653b",
    { steps: 200, sides: 6, ao: 1 },
  );
  const lm = last.mesh(mats),
    full = lm.geometry.attributes.position.count,
    len = new THREE.CatmullRomCurve3(
      [...start, [u0, lv], [u1, lv]].map(([u, v]) => V(...P(u, v))),
      false,
      "catmullrom",
      0.5,
    ),
    S0 = 1 - ((u1 - u0) * w) / len.getLength();
  g.add(lm);
  // He stands beside the board, turned along it, so the drawing arm reaches forward.
  const j = janAt(mats, 0, -0.8, -1.45, {
    brow: 0.0045,
    handR: "pen",
    hip: [0, 0.96, 0],
    lean: 0.05,
    twist: -0.12,
    head: [-0.5, 0, 0],
    hL: [0.07, 0.842, -0.232],
    hR: [0.3, 1.3, 0.4],
    dL: [0.16, -1, 0.03],
    palmL: [0.15, 0, 1],
    eL: [-0.8, -0.4, -0.45],
    eR: [-0.2, -1, 0.5],
    fL: [0.1, 0.085, -0.13],
    fR: [-0.06, 0.085, 0.14],
    yR: -0.3,
    yL: 0.12,
  });
  const pen = new Kit(),
    q0: Point3 = [0.003, 0.06, -0.051],
    q1: Point3 = [0.0435, 0.193, -0.0245],
    nib: Point3 = [0.05, 0.215, -0.02];
  pen.rod(q0, q1, 0.0108, ink, { ao: 1 });
  pen.ball(0.0108, ...q0, ink, { ao: 1 });
  pen.rod(q1, nib, 0.0082, "#d9653b", { r2: 0.004, ao: 1 });
  j.arm.R.hand.add(pen.mesh(mats));
  g.add(j.g);
  // The pen decides where the hand goes.
  j.g.updateMatrix();
  const inv = j.g.matrix.clone().invert(),
    turn = new THREE.Matrix4().extractRotation(inv),
    way = (x: number, y: number, z: number) =>
      V(x, y, z)
        .applyMatrix4(turn)
        .normalize();
  const d0 = way(-0.55, 0.12, 0.8),
    d1 = way(-0.88, 0.16, 0.42),
    m0 = way(0.15, -1, -0.1),
    m1 = way(0.1, -1, 0.1),
    D = (j.handDir.R = d0.clone()),
    M = (j.palm.R = m0.clone()),
    rest = V(0.1, 0.842, 0.236),
    restD = V(0.2, -1, -0.03).normalize(),
    restM = V(0.15, 0, -1).normalize();
  const S = THREE.MathUtils.smoothstep;
  return (t: number) => {
    // 0-0.5 draws, then steps back to look; the line runs out to the right and he starts again.
    const c = (t / 12 + 0.36) % 1,
      draw = S(c, 0.04, 0.5) * (c > 0.9 ? 0 : 1),
      away = S(c, 0.52, 0.6) * (1 - S(c, 0.92, 1)),
      gone = S(c, 0.84, 0.94),
      v = S(c, 0.56, 0.61) * (1 - S(c, 0.84, 0.89));
    const u = u0 + (u1 - u0) * draw,
      a = Math.floor((full * gone) / 36) * 36,
      b = Math.floor((full * (c > 0.97 ? 0 : S0 + (1 - S0) * draw)) / 36) * 36;
    lm.geometry.setDrawRange(a, Math.max(0, b - a));
    lm.visible = b > a;
    const p = V(...P(u, lv, 0.034));
    p.x += Math.sin(away * Math.PI) * 0.12;
    D.copy(d0).lerp(d1, draw).normalize();
    M.copy(m0).lerp(m1, draw);
    j.targets.hR.copy(wrist(p.applyMatrix4(inv), D, M, nib)).lerp(rest, away);
    D.lerp(restD, away).normalize();
    M.lerp(restM, away).normalize();
    const eye = 1 - v;
    j.head.rotation.y = (-0.42 - 0.36 * draw) * eye + 0.42 * v;
    j.head.rotation.z = -0.28 * eye + 0.14 * v;
    j.torso.rotation.y = (-0.08 - 0.06 * draw) * eye + 0.14 * v;
    j.solve();
  };
}
function roomHow(k: Kit, dyn: THREE.Group, mats: SceneMaterials) {
  const { x, z, w, h, y } = SB,
    uz = (u: number) => z + w / 2 - u * w,
    vy = (v: number) => y + 0.14 + v * (h - 0.28);
  k.box(0.7, y, w + 0.1, x, 0, z, "#6d3f1b");
  k.box(1.15, 0.07, w + 0.2, x + 0.26, y - 0.07, z, wood);
  k.box(0.4, h, w, x - 0.12, y, z, "#7d4a20");
  k.box(0.03, h - 0.12, w - 0.12, x + 0.09, y + 0.06, z, "#2a2120");
  k.box(0.5, 0.08, w + 0.12, x - 0.1, y + h, z, wood);
  for (const s of [0.8, -0.8])
    k.box(0.02, y - 0.24, 1.4, x + 0.36, 0.08, z + s, "#7d4a20");
  // Jacks
  const hole = new Kit();
  hole.add(
    new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10).rotateZ(Math.PI / 2),
    brass,
    { edges: 0, ao: 1 },
  );
  hole.add(
    new THREE.CylinderGeometry(0.014, 0.014, 0.034, 8).rotateZ(Math.PI / 2),
    ink,
    { edges: 0, ao: 1 },
  );
  const cols = 26,
    rows = 11,
    inst = new THREE.InstancedMesh(hole.geo(), mats.surface, cols * rows);
  inst.frustumCulled = false;
  const M = new THREE.Matrix4();
  for (let i = 0; i < cols * rows; i++) {
    M.makeTranslation(
      x + 0.115,
      vy(0.08 + (0.72 * ((i / cols) | 0)) / (rows - 1)),
      uz(0.04 + (0.92 * (i % cols)) / (cols - 1)),
    );
    inst.setMatrixAt(i, M);
  }
  dyn.add(inst);
  k.box(0.02, 0.012, w - 0.2, x + 0.11, vy(0.86), z, brass, { edges: 0 });
  // One cord per way of working, with a lamp above it
  const glow: { cord: THREE.Mesh; bulb: THREE.Mesh; near: THREE.Mesh; far: THREE.Mesh | null; progress: number }[] = [],
    lit = (c: string) =>
      "#" +
      new THREE.Color(c).lerp(new THREE.Color("#ffe6a3"), 0.62).getHexString();
  const signal = (pts: readonly Point3[], r: number, c: string, o: { steps: number; tension?: number }) => {
    const q = new Kit();
    q.tube(pts, r, lit(c), { ...o, glow: 1, edges: 0 });
    const m = new THREE.Mesh(q.geo(), mats.surface);
    m.visible = false;
    dyn.add(m);
    return m;
  };
  CABLES.forEach(([c, u0, u1, v0, v1], i) => {
    const X = x + 0.13,
      A: Point3 = [X, vy(v0 * 0.78), uz(u0)],
      B: Point3 = [X, vy(v1 * 0.78), uz(u1)],
      low = Math.min(A[1], B[1]) - 0.3 - (i % 3) * 0.12;
    const cord = new Kit(),
      out = 0.2 + (i % 4) * 0.07;
    const path: Point3[] = [
      A,
      [X + out, A[1] - 0.05, A[2]],
      [X + out + 0.12, low + 0.1, A[2] + (B[2] - A[2]) * 0.25],
      [X + out + 0.16, low, (A[2] + B[2]) / 2],
      [X + out + 0.12, low + 0.1, A[2] + (B[2] - A[2]) * 0.75],
      [X + out, B[1] - 0.05, B[2]],
      B,
    ];
    cord.tube(path, 0.027, c, { steps: 48 });
    for (const P of [A, B])
      cord.rod(P, [P[0] + 0.12, P[1] - 0.01, P[2]], 0.035, ink);
    const cm = cord.mesh(mats);
    dyn.add(cm);
    const b = new Kit();
    b.ball(0.055, X, vy(0.93), uz(0.1 + i * 0.133), "#fff0b8", { glow: 1 });
    const bm = b.mesh(mats);
    dyn.add(bm);
    k.ball(0.05, X, vy(0.93), uz(0.1 + i * 0.133), "#5c4a34");
    bm.scale.setScalar(1);
    const s1 = signal(path, 0.032, c, { steps: 48 });
    dyn.remove(s1);
    cm.add(s1);
    glow.push({ cord: cm, bulb: bm, near: s1, far: null, progress: 0 });
  });
  // Trunk cables leave through the wall
  CABLES.forEach(([c], i) => {
    const zz = z + 0.9 - i * 0.13,
      yy = 0.2 + i * 0.058;
    const path: Point3[] = [
        [x - 0.3, 0.25, zz],
        [x - 0.7, 0.05, zz],
        [0.5, 0.05, zz],
        [0.1, yy * 0.6, zz - 0.06],
        [0.08, yy, zz - 0.4],
        [0.08, yy, -4],
        [0.08, yy, -20],
      ],
      o = { steps: 140, tension: 0.12 };
    k.tube(path, 0.024, c, { ...o, ao: 1 });
    glow[i].far = signal(path, 0.031, c, o);
  });
  // Test shelf: spare handset, ladder
  k.at(0.75, 0, -5.6, 0, () => {
    for (const s of [-0.42, 0.42]) {
      k.rod([0.55, 0, s], [-0.45, 4.1, s * 0.8], 0.045, wood);
    }
    for (let i = 0; i < 8; i++) {
      const t = 0.1 + i * 0.115;
      k.rod(
        [0.55 - t, 4.1 * t, -0.42 + t * 0.084],
        [0.55 - t, 4.1 * t, 0.42 - t * 0.084],
        0.028,
        wood,
      );
    }
  });
  plant(k, 1.2, -9.6, 1.15, "#1f5f63", "#6b7a3a", 8);
  return (t: number, s: SceneState, dt: number) =>
    glow.forEach((g, i) => {
      const { cord: c, bulb: b, near, far } = g;
      if (!far) throw new Error("Missing switchboard signal.");
      const any = s.tool >= 0,
        on = any ? s.tool === i : Math.sin(t * 0.7 + i * 1.9) > 0.35;
      b.visible = on;
      const lift = any && s.tool === i ? 0.12 : 0;
      c.position.x = s.reducedMotion
        ? lift
        : c.position.x + (lift - c.position.x) * 0.12;
      // The signal runs through the patch cord first, then out along the wall
      g.progress = lift
        ? s.reducedMotion
          ? 1
          : Math.min(1, g.progress + (dt || 0.016) * 0.9)
        : 0;
      for (const [m, f] of [
        [near, g.progress / 0.3],
        [far, (g.progress - 0.3) / 0.7],
      ] as const) {
        const n = m.geometry.index
          ? m.geometry.index.count
          : m.geometry.attributes.position.count;
        m.visible = f > 0;
        m.geometry.setDrawRange(
          0,
          Math.ceil((n * Math.min(1, Math.max(0, f))) / 3) * 3,
        );
      }
    });
}

export { roomHow, tileHow };
