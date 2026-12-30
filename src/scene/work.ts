import * as THREE from "three";
import { Kit, V, loft, rng } from "./geometry.js";
import { thumb, openHand } from "./person.js";
import { janAt } from "./personPlacement";
import { wrist } from "./wrist";
import map from "./work-map.json";
import { THICK, onPad, printout, review } from "./printout.js";
import type { Point3, SceneMaterials, SceneState } from "./types";

type Update = (time: number, selected: number, delta: number) => void;
type Direction = { d: THREE.Vector3; p: THREE.Vector3; e: THREE.Vector3 };
type TilePose = { free?: number; away?: boolean; rest?: boolean };
const point = (v: THREE.Vector3): Point3 => [v.x, v.y, v.z];

const bone = "#efe6d2",
  ink = "#1d1719",
  steel = "#aeb0aa",
  wood = "#b57a45",
  brass = "#c79a4a";
function duck(k: Kit, x: number, y: number, z: number, ry: number) {
  k.at(x, y, z, ry, () => {
    const c = "#f3c62f",
      f = { edges: 0, ao: 1 };
    k.add(
      loft(
        [
          [0, 0, 0, 0.1, 0.075],
          [0, 0.03, 0, 0.128, 0.1],
          [-0.005, 0.07, 0, 0.125, 0.098],
          [-0.02, 0.105, 0, 0.092, 0.07],
          [-0.03, 0.122, 0, 0.045, 0.034],
        ],
        22,
        2.1,
      ),
      c,
      f,
    );
    k.add(
      loft(
        [
          [0, 0, 0, 0.045, 0.05],
          [-0.012, 0.045, 0, 0.026, 0.034],
          [-0.012, 0.075, 0, 0.008, 0.012],
        ],
        14,
        2.1,
      ),
      c,
      { x: -0.1, y: 0.07, rz: 0.5, ...f },
    );
    k.ball(0.074, 0.055, 0.175, 0, c, f);
    for (const s of [-1, 1]) {
      k.ball(1, -0.01, 0.075, s * 0.092, "#e9b526", {
        s: [0.07, 0.036, 0.02],
        rz: 0.25,
        ...f,
      });
      k.ball(0.0115, 0.107, 0.194, s * 0.034, ink, f);
    }
    k.ball(1, 0.132, 0.166, 0, "#e2622f", {
      s: [0.036, 0.011, 0.034],
      rz: 0.12,
      ...f,
    });
    k.ball(1, 0.126, 0.153, 0, "#c9502a", { s: [0.028, 0.009, 0.026], ...f });
  });
}
function tileWork(g: THREE.Group, mats: SceneMaterials) {
  const k = new Kit(),
    qx = 0.62,
    qz = -0.72;
  k.cyl(0.3, 0.3, 0.05, qx, 0.86, qz, wood);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.4;
    k.rod(
      [qx + Math.cos(a) * 0.14, 0.88, qz + Math.sin(a) * 0.14],
      [qx + Math.cos(a) * 0.3, 0, qz + Math.sin(a) * 0.3],
      0.026,
      ink,
    );
  }
  duck(k, qx, 0.91, qz, -1.9);
  g.add(k.mesh(mats));
  // The left hand carries the board. The right one pulls the paper in by its edge, then takes the pen from behind his ear.
  const paper = printout(mats),
    up = onPad(0, 1).sub(onPad(0)),
    nib: Point3 = [0.05, 0.215, -0.02],
    pinch: Point3 = [0.0305, 0.158, -0.02],
    tip: Point3 = [0.03, 0.15, 0];
  const dL = V(0.86, 0.12, 0.5),
    hL = wrist(
      onPad(0.135, -THICK - 0.005).setZ(-0.2),
      dL,
      up,
      [0.0215, 0.115, 0],
    );
  const pull = {
      d: V(0.7, -0.1, -0.7),
      p: up.clone().negate(),
      e: V(-0.3, -0.7, 1),
    },
    write = {
      d: V(0.52, -0.5, -0.7),
      p: V(-0.45, -0.72, -0.2),
      e: V(-0.4, -1, 0.75),
    },
    ear = {
      d: V(-0.45, 0.75, -0.45),
      p: V(-0.5, -0.1, -0.85),
      e: V(0.2, -1, 0.6),
    };
  for (const a of [pull, write, ear]) a.d.normalize();
  const j = janAt(mats, 0.27, -0.08, -1.6, {
    brow: 0.004,
    hip: [0, 0.99, 0],
    lean: 0.05,
    twist: 0.04,
    head: [0, 0, 0],
    handL: "under",
    handR: "pen",
    hL: point(hL),
    hR: [0.3, 1.25, 0.1],
    dL: point(dL),
    palmL: point(up),
    dR: point(write.d),
    palmR: point(write.p),
    eL: [-0.3, -0.8, -1],
    eR: point(write.e),
    fL: [0.05, 0.085, -0.15],
    fR: [0.03, 0.085, 0.1],
    yR: -0.25,
    yL: 0.16,
  });
  const over = 0.0215 + THICK + 0.014,
    th = thumb(new Kit(), [
      [0, 0, 0],
      [0.014, 0.024, 0.03],
      [over - 0.014, 0.048, 0.031],
      [over, 0.07, 0.014],
      [over, 0.088, -0.002],
    ]).mesh(mats);
  th.position.set(0, 0.02, 0.022);
  j.arm.L.hand.add(th);
  const pencil = (a: Point3, b: Point3, c: Point3) => {
    const p = new Kit();
    p.rod(a, b, 0.0108, "#b9482f", { ao: 1 });
    p.ball(0.0108, ...a, "#b9482f", { ao: 1 });
    p.rod(b, c, 0.0082, ink, { r2: 0.004, ao: 1 });
    return p.mesh(mats);
  };
  const writes = j.arm.R.hand,
    pulls = openHand("pinch", 1).mesh(mats),
    hand = new THREE.Group();
  writes.add(pencil([0.003, 0.06, -0.051], [0.0435, 0.193, -0.0245], nib));
  hand.add(writes, pulls);
  writes.position.set(0, 0, 0);
  writes.quaternion.identity();
  j.arm.R.hand = hand;
  j.g.add(hand);
  const butt = V(0.118, 0.066, 0.103),
    stored = pencil(
      point(butt),
      [-0.016, 0.036, 0.0965],
      [-0.037, 0.031, 0.095],
    );
  j.head.add(stored);
  // In the silhouette it would look like the peak of a cap.
  stored.userData.plain = true;
  // Off the paper he slides out sideways, in the plane of the sheet, so the thumb never comes through it.
  const aside = pull.d
    .clone()
    .addScaledVector(up, -pull.d.dot(up))
    .multiplyScalar(-0.09);
  j.g.add(paper.g);
  g.add(j.g);
  let out = 0,
    pace = 0,
    fresh = true;
  const reach = (to: THREE.Vector3, a: Direction, at: Point3, w?: number) => {
    const { hR } = j.targets,
      h = wrist(to, a.d, a.p, at);
    const direction = j.handDir.R;
    const palm = j.palm.R;
    const elbow = j.pose.eR;
    if (!direction || !palm || !elbow) throw new Error("Missing drawing pose.");
    if (w === undefined) {
      hR.copy(h);
      direction.copy(a.d);
      palm.copy(a.p);
      j.pose.eR = point(a.e);
    } else {
      hR.lerp(h, w);
      direction.lerp(a.d, w);
      palm.lerp(a.p, w);
      j.pose.eR = point(V(...elbow).lerp(a.e, w));
    }
  };
  // `free`: how much room the lantern leaves for the roll. `away`: he is leaving, so it winds itself in first. `rest`: no history.
  return (t: number, _live: boolean, dt: number, { free = 1, away = false, rest = false }: TilePose = {}) => {
    const r = review(t),
      back = (r.grip - 0.135) / 0.07;
    if (rest || fresh) {
      out = free;
      pace = 0;
      fresh = false;
    } else {
      const w = away ? 5 : 2.6;
      pace += (w * w * ((away ? 0 : 1) - out) - 2 * w * pace) * dt;
      out = Math.max(0, out + pace * dt);
      if (out > free) {
        out = free;
        pace = Math.min(0, pace);
      }
    }
    j.torso.rotation.y = 0.04 + 0.035 * back;
    j.torso.rotation.z = -0.05 - 0.05 * r.close;
    j.head.rotation.y =
      0.05 +
      0.07 * Math.sin(t * 3.1) * r.reading -
      0.08 * r.close +
      0.45 * r.look;
    j.head.rotation.z = -0.42 - 0.03 * r.close + 0.44 * r.look;
    writes.visible = r.pen;
    pulls.visible = stored.visible = !r.pen;
    if (r.pen) reach(onPad(r.nib[0], r.nib[2]).setZ(r.nib[1]), write, nib);
    else
      reach(
        onPad(r.grip).setZ(0.105).addScaledVector(aside, r.out),
        pull,
        pinch,
      );
    if (r.ear > 0) {
      j.solve();
      j.head.updateMatrix();
      reach(
        butt.clone().applyMatrix4(j.head.matrix).applyMatrix4(j.torso.matrix),
        ear,
        tip,
        r.ear,
      );
      const b = 4 * r.ear * (1 - r.ear);
      j.targets.hR.x += 0.06 * b;
      j.targets.hR.z += 0.08 * b;
    }
    j.solve();
    paper.update(r, out);
    return out;
  };
}
function roomWork(k: Kit, dyn: THREE.Group, mats: SceneMaterials) {
  const ups: Update[] = [];
  demandMap(k, dyn, mats, ups);
  // Propagation bench
  const ax = 2.4,
    az = -4.3;
  k.box(1.7, 0.07, 3.5, ax, 0.92, az, steel);
  k.box(1.7, 0.05, 3.5, ax, 0.25, az, steel);
  for (const x of [-0.78, 0.78])
    for (const z of [-1.68, 1.68])
      k.box(0.06, 0.95, 0.06, ax + x, 0, az + z, "#7c7f7a");
  for (const z of [-1.1, 0.2, 1.2])
    k.soft(
      0.7,
      0.42,
      0.5,
      0.05,
      ax - 0.2,
      0.3,
      az + z,
      z ? "#c4704a" : "#c9b2d8",
    );
  const spots: [number, number, number, number, number][] = [],
    r = rng(5);
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 4; b++) {
      const tx = ax - 0.42 + a * 0.84,
        tz = az - 1.29 + b * 0.86;
      k.box(0.76, 0.1, 0.8, tx, 0.99, tz, "#33403a");
      k.box(0.7, 0.012, 0.74, tx, 1.085, tz, "#5b3d2b", { edges: 0 });
      for (let c = 0; c < 9; c++)
        spots.push([
          tx - 0.23 + (c % 3) * 0.23,
          tz - 0.24 + ((c / 3) | 0) * 0.24,
          0.7 + r() * 0.7,
          r() * 6,
          r(),
        ]);
    }
  const leaf = new Kit();
  leaf.rod([0, 0, 0], [0, 0.2, 0], 0.01, "#7f9a4c");
  for (let i = 0; i < 5; i++) {
    const a = i * 2.5;
    leaf.add(
      new THREE.SphereGeometry(0.075, 7, 5),
      i % 2 ? "#7fa04e" : "#9bb65f",
      {
        x: Math.cos(a) * 0.07,
        y: 0.12 + i * 0.03,
        z: Math.sin(a) * 0.07,
        ry: -a,
        rz: 0.5,
        s: [1, 0.22, 0.55],
        edges: 0,
      },
    );
  }
  const inst = new THREE.InstancedMesh(leaf.geo(), mats.surface, spots.length);
  inst.frustumCulled = false;
  dyn.add(inst);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler();
  const gantry = new Kit();
  for (const s of [-0.92, 0.92])
    gantry.box(0.05, 1.05, 0.08, s, 0, 0, "#c9b2d8");
  gantry.box(1.9, 0.08, 0.12, 0, 1.05, 0, "#c9b2d8");
  gantry.box(1.6, 0.03, 0.03, 0, 1.02, 0, "#fff3c4", { glow: 1, edges: 0 });
  const gm = gantry.mesh(mats);
  gm.position.set(ax, 0.98, az);
  dyn.add(gm);
  let grow = 0.35;
  ups.push((t, sel, dt) => {
    grow += ((sel === 1 ? 1 : 0.35) - grow) * Math.min(1, dt * 1.6);
    const scan = Math.sin(t * (sel === 1 ? 0.9 : 0.35));
    gm.position.z = az + scan * 1.5;
    spots.forEach((s, i) => {
      const sway = Math.sin(t * 1.3 + s[3]) * 0.06,
        h = (0.75 + grow * 1.15 * s[4]) * s[2];
      M.compose(
        V(s[0], 1.09, s[1]),
        Q.setFromEuler(E.set(sway, s[3], sway)),
        V(0.8 + grow * 0.45, h, 0.8 + grow * 0.45),
      );
      inst.setMatrixAt(i, M);
    });
    inst.instanceMatrix.needsUpdate = true;
  });
  // A shredder that cannot finish: the sheet is still clipped to other records
  const bx = 6.9,
    bz = 2.35,
    cx = 6.9,
    cz = 0.06;
  k.soft(0.62, 1.0, 0.86, 0.05, bx, 0.06, bz, "#3b4245");
  k.soft(0.7, 0.2, 0.94, 0.05, bx, 1.04, bz, "#565f60");
  k.box(0.1, 0.012, 0.7, bx, 1.238, bz, ink, { edges: 0 });
  k.box(0.02, 0.5, 0.5, bx + 0.31, 0.28, bz, "#222829");
  k.box(0.72, 1.3, 0.86, cx, 0, cz, "#7b8a5a");
  for (let i = 0; i < 3; i++) {
    k.box(0.02, 0.37, 0.76, cx + 0.365, 0.07 + i * 0.41, cz, "#8f9f69");
    k.box(0.03, 0.03, 0.22, cx + 0.385, 0.27 + i * 0.41, cz, brass, {
      edges: 0,
    });
  }
  k.box(0.5, 0.05, 0.62, cx, 1.3, cz, bone, { ry: 0.1 });
  k.box(0.48, 0.05, 0.6, cx, 1.35, cz, "#c9b2d8", { ry: -0.08 });
  k.box(0.46, 0.04, 0.58, cx, 1.4, cz, bone, { ry: 0.05 });
  k.box(0.2, 0.17, 0.05, cx, 1.29, cz + 0.31, ink);
  k.box(0.2, 0.02, 0.12, cx, 1.445, cz + 0.27, ink);
  k.add(new THREE.TorusGeometry(0.05, 0.012, 8, 20), "#e9c06a", {
    x: cx,
    y: 1.37,
    z: cz + 0.37,
    ry: Math.PI / 2,
    glow: 0.35,
    edges: 0,
  });
  const sheet = new Kit();
  sheet.box(0.016, 0.78, 0.56, 0, 0, 0, bone);
  for (let i = 0; i < 6; i++)
    sheet.box(
      0.004,
      0.018,
      i === 5 ? 0.22 : 0.4,
      0.011,
      0.24 + i * 0.075,
      i === 5 ? 0.09 : 0,
      "#7d7665",
      { edges: 0 },
    );
  const sm = sheet.mesh(mats);
  dyn.add(sm);
  const lampK = new Kit();
  lampK.ball(0.045, 0, 0, 0, "#e8573a", { glow: 1 });
  const lm = lampK.mesh(mats);
  lm.position.set(bx + 0.2, 1.27, bz + 0.36);
  dyn.add(lm);
  const link = new Kit();
  link.tube(
    [
      [0, -0.085, 0.02],
      [0, 0.05, 0.035],
      [0, 0.085, 0],
      [0, 0.05, -0.035],
      [0, -0.07, -0.035],
      [0, -0.09, -0.01],
      [0, -0.06, 0.012],
      [0, 0.04, 0.012],
    ],
    0.0085,
    "#e9c06a",
    { steps: 28, sides: 5, glow: 0.35 },
  );
  const LN = 17,
    chain = new THREE.InstancedMesh(link.geo(), mats.surface, LN);
  chain.frustumCulled = false;
  dyn.add(chain);
  let pull = 0;
  ups.push((t, sel, dt) => {
    const c = (t * 0.32) % 1,
      tug =
        sel === 2
          ? c < 0.35
            ? c / 0.35
            : c < 0.6
              ? 1
              : 1 - (c - 0.6) / 0.4
          : 0;
    pull += (tug - pull) * Math.min(1, dt * 7);
    const jit = pull > 0.9 ? Math.sin(t * 60) * 0.006 : 0;
    sm.position.set(bx, 1.2 - pull * 0.26 + jit, bz);
    lm.visible = pull > 0.8 ? Math.sin(t * 18) > -0.3 : sel !== 2;
    const A = V(bx, 1.2 - pull * 0.26 + 0.74 + jit, bz - 0.2),
      B = V(cx, 1.37, cz + 0.43),
      sag = 0.62 - pull * 0.5;
    const pt = (u: number) =>
      V(
        A.x + (B.x - A.x) * u,
        A.y + (B.y - A.y) * u - 4 * sag * u * (1 - u),
        A.z + (B.z - A.z) * u,
      );
    for (let i = 0; i < LN; i++) {
      const u = (i + 0.5) / LN,
        p = pt(u),
        d = pt(u + 0.01).sub(pt(u - 0.01));
      const len = (d.length() * LN) / 0.02 / 0.155 / LN;
      Q.setFromUnitVectors(V(0, 1, 0), d.normalize());
      Q.multiply(
        new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i % 2 ? 1.2 : -0.3),
      );
      M.compose(p, Q, V(1.15, Math.max(0.9, (len / LN) * 1.25), 1.15));
      chain.setMatrixAt(i, M);
    }
    chain.instanceMatrix.needsUpdate = true;
  });
  return (t: number, s: SceneState, dt: number) => ups.forEach((u) => u(t, s.sel, dt));
}

const PLACES: Record<string, [number, number]> = {
  ams: [4.9, 52.37],
  rot: [4.48, 51.92],
  hag: [4.3, 52.08],
  utr: [5.12, 52.09],
  ein: [5.48, 51.44],
  gro: [6.57, 53.2],
  arn: [5.9, 51.98],
  ens: [6.85, 52.22],
  maa: [5.8, 50.98],
  zwo: [6.1, 52.51],
  bre: [4.78, 51.59],
  lee: [5.8, 53.18],
  alk: [4.76, 52.63],
  zee: [3.9, 51.48],
  ven: [6.05, 51.4],
};
const SCENES = [
  {
    ams: 1,
    rot: 0.86,
    utr: 0.78,
    hag: 0.62,
    ein: 0.5,
    arn: 0.34,
    gro: 0.36,
    bre: 0.3,
    zwo: 0.24,
    ens: 0.26,
    maa: 0.26,
  },
  {
    ein: 1,
    arn: 0.9,
    ens: 0.74,
    ven: 0.5,
    maa: 0.6,
    bre: 0.55,
    zwo: 0.5,
    utr: 0.44,
    ams: 0.5,
    rot: 0.42,
    gro: 0.24,
  },
  {
    gro: 0.92,
    alk: 0.84,
    zee: 0.76,
    lee: 0.6,
    ams: 0.6,
    hag: 0.62,
    rot: 0.42,
    zwo: 0.36,
    ein: 0.3,
    maa: 0.3,
    ens: 0.22,
  },
];
function demandMap(k: Kit, dyn: THREE.Group, mats: SceneMaterials, ups: Update[]) {
  const x0 = 3.85,
    z0 = 5.25,
    cs = 0.05,
    top = 0.92,
    cells = map.cells,
    n = cells.length,
    r = rng(12);
  const cell = ([lon, lat]: readonly [number, number]) => [
    ((lon - map.lon0) * 111.2 * Math.cos((52.2 * Math.PI) / 180)) / map.km,
    ((map.lat0 - lat) * 111.2) / map.km,
  ];
  const X = (j: number) => x0 + (j - map.H / 2) * cs,
    Z = (i: number) => z0 - (i - map.W / 2) * cs;
  k.box(2.86, 0.09, 2.5, x0, 0.79, z0, wood);
  k.box(2.72, 0.035, 2.36, x0, 0.885, z0, "#1b2c49");
  for (const x of [-1.24, 1.24])
    for (const z of [-1.06, 1.06])
      k.box(0.09, 0.79, 0.09, x0 + x, 0, z0 + z, "#8f5a31");
  for (const z of [-1.06, 1.06])
    k.box(2.4, 0.06, 0.05, x0, 0.2, z0 + z, "#8f5a31");
  const unit = new Kit();
  unit.box(cs * 0.95, 1, cs * 0.95, 0, 0, 0, "#ffffff", { edges: 0, ao: 1 });
  const inst = new THREE.InstancedMesh(unit.geo(), mats.surface, n);
  inst.frustumCulled = false;
  dyn.add(inst);
  const grain = cells.map(() => r() * 0.07);
  const maps = SCENES.map((s) => {
    const spots = Object.entries(s).map(([key, w]) => [
      ...cell(PLACES[key]),
      w,
    ]);
    return cells.map(([i, j], c) => {
      let v = 0.05 + grain[c];
      for (const [px, py, w] of spots) {
        const d = (i + 0.5 - px) ** 2 + (j + 0.5 - py) ** 2;
        v = Math.max(v, w * Math.exp(-d / 11)) + w * 0.14 * Math.exp(-d / 60);
      }
      return Math.min(1.05, v);
    });
  });
  const peaks = SCENES.map((s) =>
    Object.entries(s)
      .sort((p, q) => q[1] - p[1])
      .slice(0, 3)
      .map(([key]) => {
        const [px, py] = cell(PLACES[key]);
        let best = 0,
          bd = 1e9;
        cells.forEach(([i, j], c) => {
          const d = (i + 0.5 - px) ** 2 + (j + 0.5 - py) ** 2;
          if (d < bd) {
            bd = d;
            best = c;
          }
        });
        return best;
      }),
  );
  const pin = new Kit();
  pin.rod([0, 0, 0], [0, 0.3, 0], 0.011, "#efe6d2");
  pin.ball(0.062, 0, 0.34, 0, "#8fd0c4", { glow: 0.55 });
  const pins = [0, 1, 2].map((p) => {
    const m = pin.mesh(mats);
    dyn.add(m);
    m.position.set(x0 + 1.29, top, z0 + 0.5 + p * 0.2);
    return m;
  });
  const ramp = ["#5d5a8c", "#a4507a", "#e07f4c", "#fbe3a4"].map(
      (c) => new THREE.Color(c),
    ),
    col = new THREE.Color(),
    M = new THREE.Matrix4();
  const now = maps[0].map((v) => v * 0.5);
  let first = true,
    scene = 0,
    since = 0,
    was = -1;
  ups.push((_t, sel, dt) => {
    const open = sel === 0;
    since += dt;
    if (was !== sel) {
      was = sel;
      since = Math.min(since, 0);
    }
    if (since > (open ? 4.6 : 9)) {
      since = 0;
      scene = (scene + 1) % maps.length;
    }
    const e = Math.min(1, dt * 2.6),
      amp = open ? 1 : 0.55;
    let moved = 0;
    for (let c = 0; c < n; c++) {
      const d = maps[scene][c] * amp - now[c];
      now[c] += d * e;
      moved = Math.max(moved, Math.abs(d));
    }
    if (moved > 0.002 || first) {
      first = false;
      for (let c = 0; c < n; c++) {
        const [i, j] = cells[c],
          v = now[c],
          h = 0.035 + v * v * 0.62;
        M.makeScale(1, h, 1).setPosition(X(j + 0.5), top, Z(i + 0.5));
        inst.setMatrixAt(c, M);
        const q = Math.min(2.999, Math.max(0, v * 3)),
          s = Math.floor(q);
        inst.setColorAt(c, col.copy(ramp[s]).lerp(ramp[s + 1], q - s));
      }
      inst.instanceMatrix.needsUpdate = true;
      if (!inst.instanceColor) throw new Error("Demand map colors were not initialized.");
      inst.instanceColor.needsUpdate = true;
    }
    pins.forEach((m, p) => {
      const c = peaks[scene][p],
        [i, j] = cells[c],
        tx = open ? X(j + 0.5) : x0 + 1.29,
        tz = open ? Z(i + 0.5) : z0 + 0.5 + p * 0.2;
      const far = Math.hypot(tx - m.position.x, tz - m.position.z),
        g = Math.min(1, dt * (3.4 - p * 0.5));
      m.position.x += (tx - m.position.x) * g;
      m.position.z += (tz - m.position.z) * g;
      const y =
        (open ? top + 0.03 + now[c] ** 2 * 0.62 : top) +
        Math.min(0.6, far * 0.8);
      m.position.y += (y - m.position.y) * Math.min(1, dt * 7);
    });
  });
}

export { tileWork, roomWork };
