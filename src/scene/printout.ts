// The code review on floor 4. Paper comes off a roll on the floor, climbs to the board in his hand, crosses it towards him
// and falls in folds on his shoes. `u` is the distance along that way, 0 at the far edge of the board; `fed` is how much he
// has pulled through. Print keeps its place on the paper, m = fed - u, so it all travels along when he pulls, and what he
// wrote can only be past the board. In his own measure: +x away from him, y up, +z his right.
import * as THREE from "three";
import { Kit, V, rng } from "./geometry.js";
import type { SceneMaterials } from "./types";

type Point2 = [number, number];
type Stroke = [Point2, Point2];

const { smoothstep, clamp, euclideanModulo: mod } = THREE.MathUtils,
  lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const WIDTH = 0.33,
  LEFT = -0.2,
  THICK = 0.014,
  SLOPE = 0.14,
  PAD = 0.24;
const PAGE = 0.28,
  PITCH = 0.028,
  FOLD = 0.098,
  MARGIN = 0.017,
  FROM: Point2 = [0.272, 1.158],
  FAR = 0.042,
  NEAR = 0.02,
  HANG = 1.0,
  PILE = [0.13, 0.19],
  LAND = 0.7,
  LOW = 0.008,
  LIP = 1.015;
const sheetCol = "#f5edda",
  edgeCol = "#e7dabd",
  red = "#c8372a";
const KINDS =
  "..--+++.....-+...--++++++....-..+++.....---+..++...--+.....+++++..--+";
const line = (i: number) => {
  const k = mod(i, KINDS.length),
    c = KINDS[k];
  return {
    bar: c === "+" ? "#93c48c" : c === "-" ? "#ec9680" : null,
    ink: c === "+" ? "#2f6b45" : c === "-" ? "#9c3426" : "#8d8674",
    from: 0.034 + ((k * 7) % 4) * 0.022,
    long: 0.07 + ((k * 13) % 7) * 0.021,
  };
};

// What he writes, in turn: a ring around a few lines, a squiggle under one, a rounder ring; each with a tick beside it.
// [away from him, to his right], from the middle of the remark.
const ring = (h: number, w: number, z: number, tilt: number): Point2[] =>
  Array.from({ length: 27 }, (_, i) => {
    const a = 2.5 - (i / 26) * 6.9,
      r = 1 + 0.1 * (i / 26),
      y = Math.cos(a) * w * r;
    return [Math.sin(a) * h * r + tilt * y, z + y];
  });
const tick = (s: number, z: number, m: number): Point2[] =>
  [
    [0.006, 0],
    [-0.004, 0.008],
    [-0.014, 0.016],
    [0.004, 0.027],
    [0.022, 0.038],
    [0.04, 0.049],
  ].map(([a, b]) => [s + a * m, z + b * m]);
const REMARKS = ([
    [ring(0.03, 0.072, -0.03, 0), tick(0, 0.072, 1)],
    [
      Array.from({ length: 27 }, (_, i) => [
        -0.006 + 0.0075 * Math.sin((i * Math.PI) / 3),
        -0.125 + i * 0.0062,
      ]),
      tick(0.004, 0.062, 1.15),
    ],
    [ring(0.042, 0.055, -0.062, 0.12), tick(-0.006, 0.022, 1.3)],
  ] satisfies Point2[][][]).map((l) => ({
    l,
    strokes: l.flatMap((q) => q.slice(1).map((e, i): Stroke => [q[i], e])),
  })),
  remark = (m: number) => REMARKS[mod(m, 3)],
  STROKES = REMARKS[0].strokes.length;

/* ---------- his hands: three pulls, then the pen from behind his ear for one remark ---------- */
export const ROUND = 16;
const PULL = 0.14,
  PULLS = [0.35, 2.25, 4.15],
  GRIP = 0.205,
  WRITE = 0.118,
  PER = PULL * PULLS.length;
export function review(t: number) {
  const n = Math.floor(t / ROUND),
    [LONG, TICK] = remark(n).l,
    c = t - n * ROUND,
    S = (a: number, b: number) => smoothstep(c, a, b);
  let pulled = 0,
    back = 0,
    out = 0,
    speed = 0;
  PULLS.forEach((a, i) => {
    const p = S(a, a + 1.05),
      last = i === PULLS.length - 1;
    pulled += p;
    speed += 4 * p * (1 - p);
    // Lets go, reaches forward clear of the paper, takes hold again. After the last pull the hand goes up to his ear.
    back += last ? S(8, 9) : S(a + 1.28, a + 1.68);
    out +=
      S(a + 1.05, a + 1.3) - (last ? S(15.35, 15.7) : S(a + 1.66, a + 1.9));
  });
  const ring = clamp((c - 9.25) / 1.35, 0, 1),
    tick = clamp((c - 10.95) / 0.4, 0, 1);
  // Follows a line with the nib just off the paper, then writes.
  const read = clamp((c - 8.05) / 0.75, 0, 1),
    on = (l: Point2[], u: number): Point2 => {
      const x = u * (l.length - 1),
        i = Math.min(l.length - 2, Math.floor(x));
      return [
        lerp(l[i][0], l[i + 1][0], x - i),
        lerp(l[i][1], l[i + 1][1], x - i),
      ];
    };
  let p = [0.012, lerp(-0.11, 0.05, read)],
    h = 0.009;
  if (c > 8.8) {
    const m = S(8.8, 9.25),
      q = on(LONG, ring);
    p = [lerp(0.012, q[0], m), lerp(0.05, q[1], m)];
    h = lerp(0.009, 0.0005, m) + 0.004 * Math.sin(m * Math.PI);
  }
  if (c > 10.6) {
    const m = S(10.6, 10.95),
      q = on(TICK, tick),
      e = LONG[LONG.length - 1];
    p = [lerp(e[0], q[0], m), lerp(e[1], q[1], m)];
    h = 0.0005 + 0.012 * Math.sin(m * Math.PI) + 0.045 * S(11.35, 11.85);
  }
  return {
    n,
    speed,
    out,
    fed: (n * PULLS.length + pulled) * PULL,
    grip: GRIP - PULL * (pulled - back),
    nib: [WRITE + p[0], LEFT + WIDTH / 2 + p[1], h],
    pen: c > 7.05 && c < 14.3,
    ear: S(6, 6.95) - S(7.15, 8.1) + S(13.3, 14.2) - S(14.4, 15.35),
    drawn: Math.round(ring * (LONG.length - 1) + tick * (TICK.length - 1)),
    look: S(11.75, 12.2) - S(13.4, 13.9),
    close: S(7.9, 8.5) - S(11.35, 11.75),
    reading: S(0.2, 0.6) - S(5.2, 6),
  };
}

/* ---------- the way the paper runs ---------- */
const N0 = V(-Math.sin(SLOPE), Math.cos(SLOPE), 0),
  D0 = V(Math.cos(SLOPE), Math.sin(SLOPE), 0),
  near = V(...FROM, 0),
  far = near.clone().addScaledVector(D0, PAD);
export const onPad = (s: number, up = 0) =>
  near.clone().addScaledVector(D0, s).addScaledVector(N0, up);
// A curve walked at an even pace.
class Curve {
  k: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  len: Float32Array;
  p: THREE.Vector3;
  d: THREE.Vector3;
  long = 0;
  constructor(...k: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]) {
    this.k = k;
    this.len = new Float32Array(41);
    this.p = V(0, 0, 0);
    this.d = V(0, 0, 0);
    this.measure();
  }
  measure() {
    let { x, y } = this.k[0],
      l = 0;
    for (let i = 1; i <= 40; i++) {
      this.at(i / 40);
      l += Math.hypot(this.p.x - x, this.p.y - y);
      x = this.p.x;
      y = this.p.y;
      this.len[i] = l;
    }
    this.long = l;
    return this;
  }
  at(u: number) {
    const [a, b, c, d] = this.k,
      v = 1 - u,
      k0 = v * v * v,
      k1 = 3 * v * v * u,
      k2 = 3 * v * u * u,
      k3 = u * u * u;
    this.p.set(
      a.x * k0 + b.x * k1 + c.x * k2 + d.x * k3,
      a.y * k0 + b.y * k1 + c.y * k2 + d.y * k3,
      0,
    );
    this.d
      .set(
        (b.x - a.x) * v * v + (c.x - b.x) * 2 * v * u + (d.x - c.x) * u * u,
        (b.y - a.y) * v * v + (c.y - b.y) * 2 * v * u + (d.y - c.y) * u * u,
        0,
      )
      .normalize();
  }
  walk(f: number, p: THREE.Vector3, d: THREE.Vector3) {
    const L = clamp(f, 0, 1) * this.long;
    let i = 1;
    while (i < 40 && this.len[i] < L) i++;
    this.at(
      (i - 1 + (L - this.len[i - 1]) / (this.len[i] - this.len[i - 1])) / 40,
    );
    p.copy(this.p);
    d.copy(this.d);
  }
}
const C0 = far.clone().addScaledVector(N0, -FAR),
  C1 = near.clone().addScaledVector(N0, -NEAR),
  top = Math.PI / 2 + SLOPE;
const RISE = new Curve(
  V(LAND, LOW, 0),
  V(0.56, LOW, 0),
  V(C0.x + FAR, 0.35, 0),
  V(C0.x + FAR, C0.y, 0),
);
const U1 = -FAR * top,
  U0 = U1 - RISE.long,
  U2 = PAD + NEAR * (Math.PI - top),
  U3 = U2 + HANG,
  END = U3 + 2 * PAGE;
// The roll stands in the lift with him. On the floor it runs out until just before the table.
const ROLL = { x: [0.735, 2.12] as const, r: [0.104, 0.084] as const, mid: 0.09 };

class Course {
  p: THREE.Vector3;
  d: THREE.Vector3;
  n: THREE.Vector3;
  fall: Curve;
  fed = 0;
  roll = 0;
  start = 0;
  constructor() {
    this.p = V(0, 0, 0);
    this.d = V(0, 0, 0);
    this.n = V(0, 0, 0);
    this.fall = new Curve(
      V(C1.x - NEAR, C1.y, 0),
      V(0, 1, 0),
      V(0, 0.5, 0),
      V(0, 0, 0),
    );
  }
  set(fed: number, speed: number, out: number) {
    this.fed = fed;
    this.roll = lerp(...ROLL.x, out);
    this.start = U0 - (this.roll - LAND);
    const [a, b, c, d] = this.fall.k,
      q = mod((fed - U3 - FOLD) / PAGE, 2),
      dir = (q < 1 ? 1 : -1) * Math.min(1, 1.9 * Math.sin((q % 1) * Math.PI));
    // It lands flat behind the fold and stands up straight where it turns.
    d.set(PILE[0] + PAGE * (q < 1 ? q : 2 - q), PILE[1], 0);
    c.set(
      d.x + dir * (dir > 0 ? 0.15 : 0.1),
      d.y + 0.15 * Math.sqrt(1 - dir * dir),
      0,
    );
    b.set(a.x + 0.012 + 0.03 * speed, a.y - 0.42, 0);
    this.fall.measure();
    return this;
  }
  // On the floor the folds still stand up a little, each in its own way, and it steps over the brass lip.
  high(x: number) {
    const w = (this.fed - U0 + x - LAND - FOLD) / PAGE,
      j = Math.floor(w / 2),
      tent = 1 - Math.abs(w - 2 * j - 1),
      a = 0.028 + 0.04 * mod(Math.sin(j * 12.9898) * 43758.5453, 1);
    return (
      LOW +
      0.017 * Math.exp(-(((x - LIP) / 0.075) ** 2)) +
      a *
        tent *
        smoothstep(x, LAND + 0.06, LAND + 0.4) *
        (1 - smoothstep(x, this.roll - 0.38, this.roll - 0.06))
    );
  }
  at(u: number) {
    const { p, d, n } = this;
    if (u < U0) {
      const x = LAND + U0 - u;
      p.set(x, this.high(x), 0);
      d.set(
        -1,
        (this.high(x - 0.004) - this.high(x + 0.004)) / 0.008,
        0,
      ).normalize();
    } else if (u < U1) RISE.walk((u - U0) / RISE.long, p, d);
    else if (u < 0 || (u > PAD && u < U2)) {
      const [c, r, a] =
        u < 0 ? [C0, FAR, (u - U1) / FAR] : [C1, NEAR, top + (u - PAD) / NEAR];
      p.set(c.x + r * Math.cos(a), c.y + r * Math.sin(a), 0);
      d.set(-Math.sin(a), Math.cos(a), 0);
    } else if (u <= PAD) {
      p.copy(near).addScaledVector(D0, PAD - u);
      d.copy(D0).negate();
    } else if (u < U3) this.fall.walk((u - U2) / HANG, p, d);
    // Once down it stays put and sinks as more lands on it.
    else {
      const q = mod((this.fed - u - FOLD) / PAGE, 2),
        f = q < 1 ? q : 2 - q;
      p.set(PILE[0] + PAGE * f, PILE[1] - 0.0055 * ((u - U3) / PAGE), 0);
      d.set(q < 1 ? -1 : 1, 0, 0);
    }
    n.set(d.y, -d.x, 0);
    return this;
  }
  // Which side you see from where the camera hangs: 1 print, -1 the blank back.
  get side() {
    return this.n.x * 0.97 + this.n.y >= 0 ? 1 : -1;
  }
}

const tone = new THREE.Color(),
  pale = new THREE.Color(sheetCol);
const faint = (col: string) => `#${tone.set(col).lerp(pale, 0.5).getHexString()}`;
const flat = { edges: 0, ao: 1 };

export function printout(mats: SceneMaterials) {
  const g = new THREE.Group(),
    course = new Course(),
    zc = LEFT + WIDTH / 2;
  // The board in his hand and what has landed on his shoes
  const k = new Kit(),
    c = onPad(PAD / 2 + 0.002, -THICK / 2 - 0.0022);
  k.soft(
    PAD - 0.004,
    THICK,
    0.335,
    0.006,
    c.x,
    c.y - THICK / 2,
    -0.0825,
    "#6e4327",
    { rz: SLOPE, ao: 1, glow: 0.12 },
  );
  heap(k, [
    [0.55, 0.012, 0.03],
    [0.275, 0.036, 0.02],
    [0.47, 0.05, -0.02],
    [0.165, 0.112, -0.05, 0.12],
    [0.44, 0.072, -0.065, 0.16],
    [0.14, 0.13, -0.05, 0.1],
    [0.42, 0.095, 0.02, -0.08],
    [0.13, 0.145, 0.04, -0.12],
    [0.405, 0.118, -0.03],
    [0.135, 0.159, -0.045, 0.08],
    [0.412, 0.14, -0.02, 0.05],
    [0.125, 0.173, 0.012],
    [0.405, 0.163],
    [0.13, 0.183],
  ]);
  g.add(k.mesh(mats));
  const roll = reel(mats);
  g.add(roll);

  // The sheet itself, both sides, with the strips along its edges in a second tone
  const lying = Math.ceil((ROLL.x[1] - LAND) / (PAGE / 8)) + 2,
    soon = U2 + HANG * 0.62,
    steps = [
      [U0, U1, 18],
      [U1, 0, 9],
      [0, PAD, 3],
      [PAD, U2, 6],
      [U2, soon, 12],
      [soon, U3, 26],
    ],
    count = lying + steps.reduce((a, s) => a + s[2], 0) + 2 + 15;
  const cols: [number, number, string][] = [
      [0, MARGIN, edgeCol],
      [MARGIN, WIDTH - MARGIN, sheetCol],
      [WIDTH - MARGIN, WIDTH, edgeCol],
    ],
    per = 12,
    pos = new Float32Array(count * per * 3),
    nor = new Float32Array(count * per * 3),
    tint = new Float32Array(count * per * 3),
    fx = new Float32Array(count * per * 3),
    idx = [];
  for (let i = 0; i < count; i++)
    for (let c = 0; c < 3; c++)
      for (let e = 0; e < 4; e++) {
        const v = i * per + c * 4 + e;
        tone.set(cols[c][2]).toArray(tint, v * 3);
        fx.set([0.3, 1, 0], v * 3);
        if (i && !e) {
          const a = v - per;
          idx.push(
            a,
            v,
            a + 1,
            v,
            v + 1,
            a + 1,
            a + 2,
            a + 3,
            v + 2,
            v + 2,
            a + 3,
            v + 3,
          );
        }
      }
  const geo = new THREE.BufferGeometry();
  for (const [n, a] of [
    ["position", pos],
    ["normal", nor],
    ["tint", tint],
    ["fx", fx],
  ] as const)
    geo.setAttribute(n, new THREE.BufferAttribute(a, 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(V(1.3, 0.6, 0), 2.2);
  const sheet = new THREE.Mesh(geo, mats.surface);
  g.add(sheet);
  const rim = new Float32Array((count - 1) * 12),
    rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.BufferAttribute(rim, 3));
  for (const [n, v] of [
    ["tint", tone.set("#c9b98f").toArray()],
    ["fx", [0, 1, 0]],
  ] as const)
    rimGeo.setAttribute(
      n,
      new THREE.BufferAttribute(
        new Float32Array((count - 1) * 12).map((_, i) => v[i % 3]),
        3,
      ),
    );
  rimGeo.boundingSphere = geo.boundingSphere;
  const rims = new THREE.LineSegments(rimGeo, mats.line);
  rims.layers.set(1);
  sheet.add(rims);
  const at = new Float32Array(count);
  function lay() {
    // On the floor the stations travel with the paper, so its folds stay sharp.
    const { fed, start } = course,
      part = PAGE / 8,
      first = Math.ceil((start - fed + FOLD) / part) * part + fed - FOLD;
    let i = 0;
    at[i++] = start;
    for (; i < lying; i++) at[i] = Math.min(U0, first + (i - 1) * part);
    for (const [a, b, n] of steps)
      for (let q = 0; q < n; q++) at[i++] = lerp(a, b, q / n);
    const fold = mod(fed - U3 - FOLD, PAGE),
      e = 1e-4;
    at[i++] = U3 - e;
    at[i++] = U3;
    for (const [a, b] of [
      [0, fold - e],
      [fold + e, fold + PAGE - e],
      [fold + PAGE + e, 2 * PAGE],
    ])
      for (let q = 0; q < 5; q++) at[i++] = U3 + lerp(a, Math.max(a, b), q / 4);
    for (i = 0; i < count; i++) {
      const { p, n } = course.at(at[i]),
        s = course.side * 0.0012;
      for (let c = 0; c < 3; c++)
        for (let e = 0; e < 4; e++) {
          const v = (i * per + c * 4 + e) * 3,
            f = e < 2 ? 1 : -1;
          pos[v] = p.x + n.x * 0.0009 * f;
          pos[v + 1] = p.y + n.y * 0.0009 * f;
          pos[v + 2] = LEFT + (e % 2 ? cols[c][1] : cols[c][0]);
          nor[v] = n.x * f;
          nor[v + 1] = n.y * f;
        }
      for (const [o, z] of [
        [0, LEFT],
        [6, LEFT + WIDTH],
      ])
        for (const v of [i * 12 + o, i * 12 + o - 9])
          if (v >= 0 && v < rim.length) {
            rim[v] = p.x + n.x * s;
            rim[v + 1] = p.y + n.y * s;
            rim[v + 2] = z;
          }
    }
    geo.attributes.position.needsUpdate =
      geo.attributes.normal.needsUpdate =
      rimGeo.attributes.position.needsUpdate =
        true;
  }

  // Print and pen
  const dot = new Kit();
  dot.box(1, 1, 1, 0, -0.5, 0, "#ffffff", { glow: 0.3, ...flat });
  const long = END - U0 + ROLL.x[1] - LAND,
    MARKS = Math.ceil(END / PER) + 1,
    max =
      Math.ceil(long / PITCH + 2) * 2 +
      Math.ceil(long / PAGE + 2) +
      MARKS * STROKES,
    print = new THREE.InstancedMesh(dot.geo(), mats.surface, max),
    M = new THREE.Matrix4(),
    X = V(0, 0, 0),
    Y = V(0, 0, 0),
    Z = V(0, 0, 0),
    inks: Record<string, [THREE.Color, THREE.Color]> = {};
  print.frustumCulled = false;
  g.add(print);
  const inkOf = (col: string) =>
    (inks[col] ||= [new THREE.Color(col), new THREE.Color(faint(col))]);
  let used = 0,
    was = "";
  // A stroke on the paper: middle (u, z), length along `turn`, width, how far it lies on top. From behind it only shows through.
  const put = (u: number, z: number, long: number, wide: number, up: number, col: string, turn = 0) => {
    if (u < course.start + 0.012 || u > END - 0.01) return;
    const { p, d, n } = course.at(u),
      s = course.side,
      c = Math.cos(turn);
    X.set(d.x * c, d.y * c, Math.sin(turn));
    Z.crossVectors(X, n);
    M.makeBasis(
      X.multiplyScalar(long),
      Y.copy(n).multiplyScalar(0.0006),
      Z.multiplyScalar(wide),
    ).setPosition(p.x + n.x * up * s, p.y + n.y * up * s, z);
    print.setMatrixAt(used, M);
    print.setColorAt(used++, inkOf(col)[s < 0 ? 1 : 0]);
  };
  function draw(n: number, drawn: number) {
    used = 0;
    const { fed, start } = course;
    for (
      let i = Math.floor((fed - start) / PITCH);
      i > (fed - END) / PITCH;
      i--
    ) {
      const u = fed - i * PITCH,
        l = line(i);
      if (l.bar) put(u, zc, PITCH * 0.97, WIDTH - 2 * MARGIN, 0.0016, l.bar);
      put(u, LEFT + l.from + l.long / 2, 0.0085, l.long, 0.0023, l.ink);
    }
    for (
      let i = Math.floor((fed - start - FOLD) / PAGE);
      i > (fed - END - FOLD) / PAGE;
      i--
    )
      put(fed - FOLD - i * PAGE, zc, 0.0022, WIDTH, 0.002, "#cdbd95");
    for (let m = n; m > n - MARKS; m--) {
      const u0 = fed - (m + 1) * PER + PAD - WRITE;
      remark(m).strokes.forEach(([a, b], i) => {
        if (m === n && i >= drawn) return;
        const x = a[0] - b[0],
          z = b[1] - a[1];
        put(
          u0 - (a[0] + b[0]) / 2,
          zc + (a[1] + b[1]) / 2,
          Math.hypot(x, z) + 0.004,
          0.0062,
          0.0031,
          red,
          Math.atan2(z, x),
        );
      });
    }
    print.count = used;
    print.instanceMatrix.needsUpdate = true;
    if (print.instanceColor) print.instanceColor.needsUpdate = true;
  }
  // `out`: how far the roll has run out, 0 beside him in the lift, 1 across the floor.
  return {
    g,
    update(r: ReturnType<typeof review>, out: number) {
      const now = `${r.fed.toFixed(5)} ${r.speed.toFixed(3)} ${out.toFixed(4)} ${r.n} ${r.drawn}`;
      if (now === was) return;
      was = now;
      course.set(r.fed, r.speed, out);
      lay();
      draw(r.n, r.drawn);
      const R = lerp(...ROLL.r, out);
      roll.position.set(course.roll, R + LOW, zc);
      roll.scale.set(R, R, 1);
      roll.rotation.z = -mod((course.roll + r.fed) / ROLL.mid, Math.PI * 2);
    },
  };
}

// The roll, one unit in radius. Its outside is the blank back, so the print only shows through.
function reel(mats: SceneMaterials) {
  const k = new Kit(),
    lit = { ao: 1, glow: 0.24 },
    zc = LEFT + WIDTH / 2;
  k.add(
    new THREE.CylinderGeometry(1, 1, WIDTH, 48).rotateX(Math.PI / 2),
    sheetCol,
    { ...lit, edges: 40 },
  );
  for (let i = 0; i < 20; i++) {
    const l = line(i + 4),
      bar = (z: number, r: number, wide: number, long: number, col: string) =>
        k.add(
          new THREE.CylinderGeometry(
            r,
            r,
            long,
            4,
            1,
            true,
            -wide / 2,
            wide,
          ).rotateX(Math.PI / 2),
          col,
          { ...lit, rz: (i / 20) * Math.PI * 2, z, edges: 0 },
        );
    if (l.bar) bar(0, 1.004, 0.3, WIDTH - 2 * MARGIN, faint(l.bar));
    bar(LEFT + l.from + l.long / 2 - zc, 1.01, 0.09, l.long, faint(l.ink));
  }
  const pos = [],
    idx = [];
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 7,
      r = lerp(0.36, 0.97, i / 120);
    for (const q of [r - 0.016, r + 0.016])
      pos.push(Math.cos(a) * q, Math.sin(a) * q, 0);
    if (i) {
      const b = i * 2 - 2;
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  }
  const spiral = new THREE.BufferGeometry();
  spiral.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  spiral.setIndex(idx);
  spiral.computeVertexNormals();
  for (const s of [-1, 1]) {
    const face = (up: number) => ({
      z: s * (WIDTH / 2 + up),
      ry: s < 0 ? Math.PI : 0,
      ...flat,
    });
    k.add(new THREE.RingGeometry(0.26, 0.985, 48), "#e9dfc6", {
      ...face(0.0006),
      glow: 0.2,
    });
    k.add(new THREE.CircleGeometry(0.2, 28), "#2a201a", face(0.0006));
    k.add(new THREE.RingGeometry(0.2, 0.3, 32), "#a9825a", face(0.001));
    k.add(spiral, "#c3b28c", face(0.0014));
  }
  return k.mesh(mats);
}

// What came down earlier, page upon page, slid sideways over his shoes. Folds: [x, height, aside, askew].
function heap(k: Kit, folds: [number, number, number?, number?][], seed = 5) {
  const r = rng(seed),
    half = WIDTH / 2,
    M = new THREE.Matrix4(),
    E = new THREE.Euler(),
    lit = { edges: 0, ao: 0.94, glow: 0.22 };
  const pts = folds.map(([x, y, aside = 0, askew = 0]) => {
    const a = askew + (r() - 0.5) * 0.09;
    return {
      p: V(x, y, LEFT + half + aside + (r() - 0.5) * 0.02),
      side: V(Math.sin(a), 0, -Math.cos(a)),
    };
  });
  let i = 7;
  for (let f = 0; f + 1 < pts.length; f++) {
    const a = pts[f],
      b = pts[f + 1],
      long = a.p.distanceTo(b.p),
      bow = 0.002 + r() * 0.006;
    const at = (v: number, u: number) =>
      a.p
        .clone()
        .lerp(b.p, v)
        .addScaledVector(a.side.clone().lerp(b.side, v), u * half)
        .add(V(0, bow * Math.sin(v * Math.PI), 0));
    for (const [u0, u1, col] of [
      [-1, -0.9, edgeCol],
      [-0.9, 0.9, sheetCol],
      [0.9, 1, edgeCol],
    ] as const) {
      const p = [],
        idx = [];
      for (let j = 0; j <= 6; j++) {
        p.push(...at(j / 6, u0).toArray(), ...at(j / 6, u1).toArray());
        if (j) {
          const q = j * 2 - 2;
          idx.push(
            ...(b.p.x < a.p.x
              ? [q, q + 1, q + 2, q + 1, q + 3, q + 2]
              : [q, q + 2, q + 1, q + 1, q + 2, q + 3]),
          );
        }
      }
      const s = new THREE.BufferGeometry();
      s.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      s.setIndex(idx);
      s.computeVertexNormals();
      k.add(s, col, lit);
    }
    // Every other page lies face down.
    const put = (v: number, u: number, l: number, w: number, lift: number, col: string, turn = 0) => {
      const c = at(v, u),
        d = at(v + 0.02, u)
          .sub(at(v - 0.02, u))
          .normalize(),
        z = a.side.clone().lerp(b.side, v).normalize(),
        n = V(0, 0, 0).crossVectors(d, z).normalize();
      if (n.y < 0) n.negate();
      const x = d
        .multiplyScalar(Math.cos(turn))
        .addScaledVector(z, Math.sin(turn));
      M.makeBasis(x, n, V(0, 0, 0).crossVectors(x, n));
      E.setFromRotationMatrix(M);
      c.addScaledVector(n, lift);
      k.add(
        new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2),
        f % 2 ? col : faint(col),
        { x: c.x, y: c.y, z: c.z, rx: E.x, ry: E.y, rz: E.z, ...lit },
      );
    };
    const rows = Math.round(long / PITCH);
    for (let q = 0; q < rows; q++, i++) {
      const v = (q + 0.5) / rows,
        l = line(i);
      if (l.bar) put(v, 0, PITCH * 0.97, WIDTH - 2 * MARGIN, 0.0015, l.bar);
      put(v, 1 - (l.from + l.long / 2) / half, 0.0085, l.long, 0.0024, l.ink);
    }
    if (f % 3 !== 1) {
      const c = 0.32 + r() * 0.36;
      for (const [p, q] of remark(f + seed).strokes) {
        const x = q[0] - p[0],
          y = q[1] - p[1];
        put(
          c + (p[0] + q[0]) / 2 / long,
          -((p[1] + q[1]) / 2) / half,
          Math.hypot(x, y) + 0.004,
          0.0062,
          0.0034,
          red,
          Math.atan2(-y, x),
        );
      }
    }
  }
}
