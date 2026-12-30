// Jan, in metres. Faces +x, up is y, his right is +z. Limbs are two-bone IK.
import * as THREE from "three";
import { Kit, V, loft, rng } from "./geometry.js";
import type { PersonPose, Point3, SceneMaterials } from "./types";

type Point2 = readonly [number, number];
type Ring = [number, number, number, number, number];
type Side = "L" | "R";
type Arm = { up: THREE.Object3D; lo: THREE.Object3D; hand: THREE.Object3D; a: number; b: number };
type Leg = { up: THREE.Object3D; lo: THREE.Object3D; foot: THREE.Object3D; a: number; b: number };

export const C = {
  skin: "#dfa07b",
  deep: "#cf8a66",
  shirt: "#79814b",
  trim: "#666e3e",
  jeans: "#3d3e44",
  sole: "#efe6d2",
  shoe: "#c9bda4",
  dark: "#17120f",
};
const Y = V(0, 1, 0);

const seg = (mats: SceneMaterials, len: number, parts: readonly (readonly [number, number, number, number, string])[]) => {
  const k = new Kit();
  for (const [a, b, ra, rb, col] of parts) {
    const n = 5,
      rings: Ring[] = [];
    if (a <= 0)
      for (const t of [0.05, 0.5, 0.86])
        rings.push([
          0,
          a * len - ra * (1 - t),
          0,
          ra * Math.sqrt(1 - (1 - t) ** 2),
          ra * Math.sqrt(1 - (1 - t) ** 2),
        ]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        r = ra + (rb - ra) * t + Math.sin(t * Math.PI) * 0.006;
      rings.push([0, (a + (b - a) * t) * len, 0, r, r]);
    }
    if (b >= 1)
      for (const t of [0.5, 0.86, 0.995]) {
        const r = rb * Math.sqrt(1 - t * t);
        rings.push([0, b * len + rb * t, 0, r, r]);
      }
    k.surf = col === C.skin ? 3 : 0;
    k.add(loft(rings, 14, 2), col, { edges: 0, ao: 1 });
  }
  return k.mesh(mats);
};

// Two-sided sheet through paired edge points.
const sheet = (pairs: readonly (readonly [Point3, Point3])[]) => {
  const pos: number[] = [],
    idx: number[] = [];
  pairs.forEach(([a, b], i) => {
    pos.push(...a, ...b);
    if (i) {
      const k = i * 2 - 2;
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  });
  const n = pos.length / 3,
    g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([...pos, ...pos], 3),
  );
  const back = [];
  for (let i = 0; i < idx.length; i += 3)
    back.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  g.setIndex([...idx, ...back]);
  g.computeVertexNormals();
  return g;
};

// Piecewise curve through [t, v] knots with smooth joins.
const curve = (knots: readonly Point2[]) => (t: number) => {
  let i = 1;
  while (i < knots.length - 1 && t > knots[i][0]) i++;
  const [a, va] = knots[i - 1],
    [b, vb] = knots[i],
    u = Math.max(0, Math.min(1, (t - a) / (b - a))),
    m = (j: number) => {
      const p = knots[Math.max(0, j - 1)],
        q = knots[Math.min(knots.length - 1, j + 1)];
      return (q[1] - p[1]) / (q[0] - p[0] || 1);
    };
  const u2 = u * u,
    u3 = u2 * u,
    h = b - a;
  return (
    (2 * u3 - 3 * u2 + 1) * va +
    (u3 - 2 * u2 + u) * h * m(i - 1) +
    (3 * u2 - 2 * u3) * vb +
    (u3 - u2) * h * m(i)
  );
};
const bell = (v: number, c: number, w: number) => Math.exp(-(((v - c) / w) ** 2));
const DEG = Math.PI / 180,
  lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* The skull is one sculpted surface: a profile per height, then brow, sockets, nose, cheeks and chin pushed in or out. */
const front = curve([
  [-0.13, 0.052],
  [-0.122, 0.076],
  [-0.104, 0.087],
  [-0.0625, 0.0855],
  [-0.033, 0.0875],
  [0, 0.089],
  [0.03, 0.093],
  [0.07, 0.0925],
  [0.105, 0.083],
  [0.13, 0.062],
  [0.148, 0.02],
]);
const back = curve([
  [-0.13, 0.028],
  [-0.1, 0.0],
  [-0.0625, -0.045],
  [-0.033, -0.07],
  [0, -0.086],
  [0.03, -0.096],
  [0.07, -0.1],
  [0.105, -0.092],
  [0.13, -0.07],
  [0.148, -0.02],
]);
const half = curve([
  [-0.13, 0.014],
  [-0.122, 0.031],
  [-0.1, 0.0465],
  [-0.0625, 0.0615],
  [-0.033, 0.0695],
  [0, 0.0755],
  [0.03, 0.078],
  [0.07, 0.0775],
  [0.105, 0.0705],
  [0.13, 0.053],
  [0.148, 0.018],
]);
const relief = (y: number, z: number) => {
  const s = Math.abs(z);
  const ridge = curve([
      [-0.045, 0],
      [-0.036, 0.011],
      [-0.026, 0.0225],
      [-0.012, 0.0185],
      [0.008, 0.0105],
      [0.024, 0.004],
      [0.036, 0],
    ])(y),
    wide = lerp(0.0085, 0.0125, bell(y, -0.028, 0.014));
  return (
    ridge * bell(z, 0, wide) +
    0.006 * bell(y, -0.031, 0.008) * bell(s, 0.0125, 0.006) -
    0.0075 * bell(y, 0.014, 0.0125) * bell(s, 0.031, 0.016) +
    0.0035 * bell(y, 0.034, 0.008) * bell(s, 0.028, 0.026) +
    0.0045 * bell(y, -0.026, 0.016) * bell(s, 0.045, 0.016) +
    0.004 * bell(y, -0.106, 0.014) * bell(z, 0, 0.026) -
    0.003 * bell(y, -0.083, 0.007) * bell(z, 0, 0.026)
  );
};
const round = (c: number) => Math.sign(c) * Math.abs(c) ** (2 / 2.25);
const skin = (a: number, y: number, up = 0): Point3 => {
  const f = front(y),
    b = back(y),
    c = Math.cos(a),
    s = Math.sin(a),
    mid = (f + b) / 2,
    z = round(s) * (half(y) + up),
    x = mid + round(c) * ((f - b) / 2 + up);
  return [x + (c > 0 ? relief(y, z) * Math.min(1, c * 2.4) : 0), y, z];
};
// Depth of the face at a point, for anything drawn on it.
const face = (y: number, z: number, up = 0): Point3 => {
  const f = front(y),
    b = back(y),
    q = Math.min(1, Math.abs(z) / half(y));
  return [
    (f + b) / 2 +
      ((f - b) / 2) * (1 - q ** 2.25) ** (1 / 2.25) +
      relief(y, z) +
      up,
    y,
    z,
  ];
};
// Seen from above, whatever recedes slides up the picture; this lowers it again so a face keeps its expression.
const level = (y: number, z: number, up = 0, k = 0.62) =>
  face(
    y - k * (face(y, 0)[0] - relief(y, 0) - face(y, z)[0] + relief(y, z)),
    z,
    up,
  );
const grid = (rows: number, cols: number, at: (u: number, v: number) => Point3) => {
  const pos = [],
    idx = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) pos.push(...at(i / cols, j / rows));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + 1,
        c = a + cols + 1,
        d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
// A lock of hair: round at the root, flattened and pointed at the tip.
const lock = (pts: readonly Point3[], r: number, flat = 0.62) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))),
    n = 12,
    m = 6,
    fr = c.computeFrenetFrames(n),
    pos = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = c.getPoint(t),
      w = r * Math.min(1, 0.55 + t * 2.4) * (1 - t ** 2.6) + 0.0006;
    for (let k = 0; k < m; k++) {
      const a = (k / m) * Math.PI * 2,
        q = p
          .clone()
          .addScaledVector(fr.normals[i], Math.cos(a) * w)
          .addScaledVector(fr.binormals[i], Math.sin(a) * w * flat);
      pos.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < m; k++) {
      const a = i * m + k,
        b = i * m + ((k + 1) % m),
        d = a + m,
        e = b + m;
      idx.push(a, b, d, b, e, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

function buildHead(helmet = false, brow = 0) {
  const h = new Kit(),
    flat = { edges: 0, ao: 1 };
  h.surf = 3;
  h.add(
    grid(64, 72, (u, v) => skin((u - 0.5) * 2 * Math.PI, -0.1295 + 0.277 * v)),
    C.skin,
    flat,
  );
  // Ears stand off the head a little.
  for (const s of [-1, 1]) {
    h.add(new THREE.SphereGeometry(1, 16, 12), C.skin, {
      x: -0.012,
      y: 0.0,
      z: s * 0.0845,
      s: [0.0195, 0.0335, 0.0085],
      ry: s * 0.5,
      rz: 0.14,
      order: "YXZ",
      ...flat,
    });
    h.add(new THREE.SphereGeometry(1, 12, 10), C.deep, {
      x: -0.006,
      y: 0.002,
      z: s * 0.0885,
      s: [0.012, 0.022, 0.0068],
      ry: s * 0.5,
      rz: 0.14,
      order: "YXZ",
      ...flat,
    });
  }
  const strip = (n: number, fn: (t: number) => readonly [Point3, Point3]) =>
    sheet(Array.from({ length: n + 1 }, (_, i) => fn(i / n)));
  // Eyes, slightly narrowed by the smile, under straight low brows.
  h.surf = 0;
  for (const s of [-1, 1]) {
    const cy = 0.0135,
      cz = 0.0325 * s,
      w = 0.0152,
      top = (u: number) => cy + 0.0088 * (1 - u * u) ** 0.7,
      low = (u: number) => cy - 0.0058 * (1 - u * u) ** 0.9;
    h.add(
      strip(14, (t) => {
        const u = t * 2 - 1;
        return [
          level(top(u), cz + u * w, 0.0012),
          level(low(u), cz + u * w, 0.0012),
        ];
      }),
      "#f3e9da",
      { ...flat, glow: 0.42 },
    );
    const disc = (r: number, up: number, col: string, glow: number) =>
      h.add(
        strip(12, (t) => {
          const u = t * 2 - 1,
            q = Math.sqrt(1 - u * u) * r * 1.12,
            z = cz - 0.0008 * s + u * r,
            k = (z - cz) / w;
          return [
            level(Math.min(cy + 0.001 + q, top(k)), z, up),
            level(Math.max(cy + 0.001 - q, low(k)), z, up),
          ];
        }),
        col,
        { ...flat, glow },
      );
    disc(0.0074, 0.002, "#6b7d84", 0.3);
    disc(0.0044, 0.0034, "#141112", 0);
    const lid = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 6 - 1;
      lid.push(level(top(u) + 0.0006, cz + u * w * 1.04, 0.0018));
    }
    h.tube(lid, 0.0017, "#33211a", { ao: 1, steps: 20, sides: 6 });
    // Brow: a soft arch, thinning outwards. A raised inner end keeps him friendly when he looks down.
    h.add(
      strip(12, (t) => {
        const z = s * lerp(0.0165, 0.053, t),
          y =
            0.0365 +
            brow * (1 - t) ** 1.4 +
            0.0042 * Math.sin(t * Math.PI * 0.75) -
            0.003 * t * t,
          k = 0.0036 * (1 - 0.6 * t ** 2) * Math.min(1, 0.6 + t * 3);
        return [level(y + k, z, 0.0032, 0.75), level(y - k, z, 0.0032, 0.75)];
      }),
      "#3f2b20",
      flat,
    );
  }
  // A real smile: upper teeth, a fuller lower lip and corners that turn up.
  const my = -0.0625,
    mw = 0.0285,
    bend = (u: number) => 0.0072 * u * u;
  h.add(
    strip(16, (t) => {
      const u = t * 2 - 1;
      return [
        level(my + bend(u) + 0.0012, u * mw, 0.0008),
        level(my + bend(u) - 0.0128 * (1 - u * u) ** 0.7, u * mw, 0.0008),
      ];
    }),
    "#7a372d",
    flat,
  );
  h.add(
    strip(16, (t) => {
      const u = (t * 2 - 1) * 0.94;
      return [
        level(my + bend(u) + 0.0006, u * mw, 0.0018),
        level(my + bend(u) - 0.0098 * (1 - u * u) ** 0.7, u * mw, 0.0018),
      ];
    }),
    "#fff4e2",
    { ...flat, glow: 0.7 },
  );
  const lip = (dy: number, r: number, col: string, ext: number) => {
    const p = [];
    for (let i = 0; i <= 12; i++) {
      const u = (i / 6 - 1) * ext;
      p.push(level(my + bend(u) + dy * (1 - u * u), u * mw, 0.0006));
    }
    h.tube(p, r, col, { ao: 1, steps: 22, sides: 6 });
  };
  lip(0.0022, 0.0017, "#bb6a53", 0.98);
  lip(-0.0142, 0.0029, "#c87a62", 0.78);
  // Short sides: a shell with a proper hairline, sideburns and room for the ears.
  h.surf = 3;
  const line = curve([
    [0, 0.106],
    [30, 0.109],
    [46, 0.106],
    [57, 0.078],
    [65, 0.036],
    [73, -0.002],
    [84, -0.006],
    [93, 0.03],
    [104, 0.036],
    [116, 0.006],
    [130, -0.035],
    [150, -0.05],
    [180, -0.052],
  ]);
  const shell = (from: number, to: number, col: string, up: number) =>
    h.add(
      grid(22, 80, (u, v) => {
        const a = (u - 0.5) * 360,
          lo = line(Math.abs(a)),
          y = lerp(Math.max(lo, from), to, v),
          t = Math.min(1, v * 7);
        return skin(
          a * DEG,
          y,
          up * Math.sqrt(t) + 0.0006 + 0.006 * Math.max(0, (y - 0.03) / 0.08),
        );
      }),
      col,
      { edges: 0, ao: 0.96 },
    );
  shell(-1, 0.1475, "#33251d", 0.005);
  if (helmet) return h;
  // Tousled top, combed forward and across, with a few loose ends on the forehead.
  const r = rng(77),
    tones = ["#2a1c15", "#38271d", "#47311f", "#5d412c"];
  const crown = (x: number, z: number, up = 0): Point3 => {
    const q = Math.min(1, ((x + 0.004) / 0.099) ** 2 + (z / 0.081) ** 2);
    return [
      x,
      0.099 + (0.064 + 0.1 * Math.max(0, x)) * (1 - q) ** 0.55 + up,
      z,
    ];
  };
  h.add(
    grid(14, 48, (u, v) => {
      const a = u * 2 * Math.PI,
        q = 1 - v;
      return crown(
        -0.004 + Math.cos(a) * q * 0.094,
        Math.sin(a) * q * 0.078,
        -0.004,
      );
    }),
    "#2a1c15",
    { edges: 0, ao: 0.8 },
  );
  for (let i = 0; i < 96; i++) {
    const q = Math.sqrt((i + 0.5) / 96),
      th = i * 2.39996,
      x0 = -0.012 + Math.cos(th) * q * 0.08,
      z0 = Math.sin(th) * q * 0.068 - 0.006;
    const dir = 0.75 + (r() - 0.5) * 2.2 + z0 * 7,
      len = 0.034 + r() * 0.03,
      bow = (r() < 0.5 ? -1 : 1) * (0.006 + r() * 0.012),
      lift = 0.009 + r() * 0.019,
      pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6,
        w = Math.sin(t * 4.6) * bow;
      let x = x0 + Math.cos(dir) * len * t - Math.sin(dir) * w,
        z = z0 + Math.sin(dir) * len * t + Math.cos(dir) * w;
      const e = Math.hypot((x + 0.004) / 0.105, z / 0.088);
      if (e > 1) {
        x = (x + 0.004) / e - 0.004;
        z /= e;
      }
      pts.push(
        crown(
          x,
          z,
          lift * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.66) - 0.003,
        ),
      );
    }
    h.add(lock(pts, 0.0074 + r() * 0.0036), tones[(r() * r() * 4) | 0], {
      edges: 0,
      ao: 0.84 + 0.16 * r(),
    });
  }
  // Fringe: lifted off the forehead and swept to his right...
  for (let i = 0; i < 17; i++) {
    const u = i / 16,
      z = lerp(-0.064, 0.05, u),
      a = face(0.104 - 0.008 * (2 * u - 1) ** 2, z * 0.97),
      k = r(),
      up = 0.022 + k * 0.016,
      side = 0.012 + r() * 0.02;
    h.add(
      lock(
        [
          [a[0] - 0.02, a[1] + 0.016, z * 0.95],
          [a[0] - 0.002, a[1] + up, z + side * 0.25],
          [a[0] + 0.011, a[1] + up * 0.92, z + side * 0.65],
          [
            a[0] + 0.013 + 0.004 * k,
            a[1] + up * (0.35 + 0.4 * r()),
            z + side * 1.1,
          ],
        ],
        0.0082 + r() * 0.002,
      ),
      tones[(i * 7) % 4],
      { edges: 0, ao: 0.96 },
    );
  }
  // ...with a few thin ends that fell back over it.
  for (const [z, d, c, w] of [
    [0.052, 0.036, 0.012, 0.0036],
    [0.04, 0.05, -0.013, 0.0036],
    [0.029, 0.034, -0.013, 0.003],
    [0.016, 0.04, 0.012, 0.0028],
  ]) {
    const y = 0.122;
    h.add(
      lock(
        [
          [...face(y, z, 0.004)],
          [...face(y - d * 0.4, z + c * 0.6, 0.009)],
          [...face(y - d * 0.85, z + c * 0.45, 0.006)],
          [...face(y - d, z - c * 0.4, 0.004)],
        ],
        w,
        0.8,
      ),
      "#2a1c15",
      { edges: 0, ao: 1 },
    );
  }
  return h;
}

/* The shirt from the ribs up as a surface, so whatever lies on it can follow it: `a` runs from the breastbone (0) round to the spine (pi). */
const YOKE = [
  [0.24, 0.006, 0.119, 0.17],
  [0.36, 0.008, 0.126, 0.19],
  [0.44, 0.006, 0.116, 0.198],
  [0.492, 0, 0.096, 0.184],
  [0.532, -0.004, 0.074, 0.13],
  [0.565, -0.006, 0.048, 0.062],
  [0.62, -0.006, 0.05, 0.058],
];
const [yokeX, yokeD, yokeW] = [1, 2, 3].map((i) =>
  curve(YOKE.map((r) => [r[0], r[i]])),
);
const yoke = (a: number, y: number) =>
  V(yokeX(y) + pow(Math.cos(a)) * yokeD(y), y, pow(Math.sin(a)) * yokeW(y));
const pow = (v: number) => Math.sign(v) * Math.abs(v) ** (1 / 1.2);
const onShirt = (a: number, y: number, up: number): Point3 => {
  const p = yoke(a, y),
    n = yoke(a, y + 0.003)
      .sub(p)
      .cross(yoke(a + 0.02, y).sub(yoke(a - 0.02, y)))
      .normalize();
  return p.addScaledVector(n, up).toArray() as [number, number, number];
};
const angle = (y: number, z: number) =>
  Math.sign(z) * Math.asin(Math.min(1, (Math.abs(z) / yokeW(y)) ** 1.2));
const cloth = (rows: number, cols: number, at: (u: number, v: number) => Point3) => {
  const g = grid(rows, cols, at),
    p = g.attributes.position.array,
    i = [...g.index!.array],
    n = p.length / 3,
    back = [];
  for (let k = 0; k < i.length; k += 3)
    back.push(i[k] + n, i[k + 2] + n, i[k + 1] + n);
  const d = new THREE.BufferGeometry();
  d.setAttribute("position", new THREE.Float32BufferAttribute([...p, ...p], 3));
  d.setIndex([...i, ...back]);
  d.computeVertexNormals();
  return d;
};

function buildTorso() {
  const t = new Kit(),
    flat = { edges: 0, ao: 1 };
  t.add(
    loft([
      [0, -0.1, 0, 0.09, 0.15],
      [0, -0.05, 0, 0.115, 0.168],
      [0, 0.02, 0, 0.12, 0.168],
      [0, 0.07, 0, 0.112, 0.158],
    ]),
    C.jeans,
    flat,
  );
  t.add(
    loft(
      [
        [0, 0.0, 0, 0.127, 0.178],
        [0, 0.03, 0, 0.128, 0.178],
        [0.003, 0.12, 0, 0.116, 0.165],
        ...YOKE.slice(0, 5).map(([y, x, d, w]): Ring => [x, y, 0, d, w]),
        [-0.026, 0.562, 0, 0.034, 0.06],
      ],
      26,
      2.4,
    ),
    C.shirt,
    flat,
  );
  // Worn open: the throat runs on into a V without anything crossing it, down to the first button.
  const vee = curve([
      [0.446, 0.001],
      [0.47, 0.0135],
      [0.506, 0.031],
      [0.53, 0.044],
      [0.556, 0.053],
      [0.592, 0.05],
    ]),
    S = THREE.MathUtils.smoothstep;
  t.surf = 3;
  t.add(
    cloth(20, 14, (u, v) => {
      const y = lerp(0.446, 0.592, v),
        z = (u * 2 - 1) * (vee(y) + 0.002),
        p = onShirt(angle(y, z), y, 0.0022),
        n = -0.0095 + 0.0535 * Math.sqrt(1 - (z / 0.058) ** 2);
      return [lerp(p[0], n, S(y, 0.528, 0.578)), y, z];
    }),
    C.deep,
    flat,
  );
  t.surf = 0;
  // Placket: buttoned below, its two halves folded open along the V.
  const band = "#707844";
  t.add(
    cloth(8, 2, (u, v) =>
      onShirt(angle(0.36, (u - 0.5) * 0.034), lerp(0.335, 0.452, v), 0.004),
    ),
    band,
    flat,
  );
  for (const y of [0.372, 0.428])
    t.ball(0.0065, onShirt(0, y, 0.006)[0], y, 0, "#c9c19a", { ao: 1 });
  for (const s of [-1, 1]) {
    t.add(
      cloth(10, 2, (u, v) => {
        const y = lerp(0.447, 0.512, v),
          z = s * (vee(y) + u * 0.0155);
        return onShirt(angle(y, z), y, 0.0045);
      }),
      band,
      flat,
    );
    // Collar: a fold that stands just off the neck and a leaf that falls from it onto the shoulder, with a short point in front.
    const q = [0, 0.1, 0.2, 0.32, 0.46, 0.72, 1],
      k = (v: number[]) => curve(q.map((x, i) => [x, v[i]]));
    const aF = k([8, 15, 36, 60, 84, 131, 180]),
      yF = k([0.505, 0.531, 0.556, 0.576, 0.589, 0.603, 0.607]),
      aE = k([23.5, 35, 50, 69, 90, 133, 180]),
      yE = k([0.483, 0.507, 0.527, 0.542, 0.55, 0.556, 0.559]);
    t.add(
      cloth(8, 36, (u, v) =>
        onShirt(
          s * lerp(aF(u), aE(u), v) * DEG,
          lerp(yF(u), yE(u), v),
          0.0125 -
            0.006 * v +
            0.0035 * Math.sin(Math.min(1, v * 1.6) * Math.PI),
        ),
      ),
      "#828a52",
      flat,
    );
    t.add(
      cloth(3, 36, (u, v) =>
        onShirt(s * aF(u) * DEG, yF(u) - 0.032 * v, 0.0125 - 0.008 * v),
      ),
      "#6c7441",
      flat,
    );
    // The line of shade under its edge.
    t.add(
      cloth(1, 36, (u, v) => {
        const e = lerp(0.9, 1.1, v);
        return onShirt(
          s * lerp(aF(u), aE(u), e) * DEG,
          lerp(yF(u), yE(u), e),
          0.0024,
        );
      }),
      "#5d6538",
      flat,
    );
  }
  return t;
}
// The neck bends at its base and again under the skull, so a bowed head comes forward instead of sinking into the collar.
const NECK = V(-0.008, 0.55, 0),
  ATLAS = V(0.014, 0.172, 0),
  SKULL = V(0.018, 0.05, 0);
function buildNeck() {
  const k = new Kit();
  k.surf = 3;
  return k.add(
    loft(
      [
        [0, -0.05, 0, 0.053, 0.06],
        [0.001, 0, 0, 0.053, 0.057],
        [0.005, 0.05, 0, 0.051, 0.053],
        [0.01, 0.1, 0, 0.05, 0.052],
        [0.014, 0.16, 0, 0.049, 0.05],
      ],
      20,
      2,
    ),
    C.deep,
    { edges: 0, ao: 1 },
  );
}

/* Open hands. Fingers run along +y from the wrist and curl towards the palm (+x); the thumb sits at -z on the right hand, +z on the left.
   f: bend of the three joints per finger, index first. th: the thumb's path, or null when a scene brings its own. */
const HANDS: Record<string, { f: number[][]; th: Point3[] | null }> = {
  relax: {
    f: [
      [0.14, 0.36, 0.52],
      [0.18, 0.44, 0.62],
      [0.22, 0.52, 0.72],
      [0.28, 0.6, 0.84],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.016, 0.05, 0.044],
      [0.025, 0.08, 0.05],
      [0.032, 0.104, 0.045],
    ],
  },
  type: {
    f: [
      [0.22, 0.72, 1.05],
      [0.26, 0.8, 1.15],
      [0.26, 0.8, 1.15],
      [0.24, 0.72, 1.05],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.014, 0.05, 0.047],
      [0.024, 0.078, 0.052],
      [0.034, 0.1, 0.044],
    ],
  },
  flat: {
    f: [
      [0.03, 0.08, 0.12],
      [0.03, 0.08, 0.12],
      [0.04, 0.1, 0.14],
      [0.06, 0.12, 0.16],
    ],
    th: [
      [0.004, 0.02, 0.022],
      [0.008, 0.05, 0.05],
      [0.012, 0.078, 0.062],
      [0.016, 0.1, 0.064],
    ],
  },
  under: {
    f: [
      [0, 0.02, 0.04],
      [0, 0.02, 0.04],
      [0, 0.02, 0.04],
      [0, 0.04, 0.08],
    ],
    th: null,
  },
  cradle: {
    f: [
      [0.05, 0.5, 1.15],
      [0.05, 0.5, 1.2],
      [0.05, 0.5, 1.2],
      [0.1, 0.55, 1.2],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.026, 0.045, 0.052],
      [0.042, 0.075, 0.058],
      [0.046, 0.104, 0.05],
    ],
  },
  point: {
    f: [
      [0.04, 0.16, 0.3],
      [0.75, 1.75, 2.5],
      [0.85, 1.9, 2.7],
      [0.9, 2, 2.8],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.026, 0.045, 0.044],
      [0.046, 0.072, 0.034],
      [0.056, 0.092, 0.018],
    ],
  },
  pen: {
    f: [
      [0.08, 0.2, 0.36],
      [0.35, 0.86, 1.2],
      [0.6, 1.4, 2.1],
      [0.7, 1.6, 2.4],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.024, 0.054, 0.05],
      [0.044, 0.094, 0.057],
      [0.05, 0.136, 0.042],
    ],
  },
  // Something thin between fingers and thumb.
  pinch: {
    f: [
      [0.15, 0.3, 0.4],
      [0.15, 0.3, 0.4],
      [0.17, 0.33, 0.44],
      [0.2, 0.38, 0.5],
    ],
    th: [
      [0.006, 0.02, 0.022],
      [0.024, 0.045, 0.042],
      [0.044, 0.078, 0.046],
      [0.046, 0.12, 0.032],
      [0.0445, 0.15, 0.012],
    ],
  },
};
export function openHand(name: string, s: number) {
  const k = new Kit(),
    { f, th } = HANDS[name],
    flat = { edges: 0, ao: 1 };
  k.surf = 3;
  k.add(
    loft(
      [
        [0, -0.02, 0, 0.02, 0.026],
        [0, 0.03, 0, 0.018, 0.037],
        [0, 0.065, 0, 0.0162, 0.0425],
        [0, 0.088, 0, 0.0122, 0.041],
        [0, 0.1, 0, 0.007, 0.036],
      ],
      14,
      2.4,
    ),
    C.skin,
    flat,
  );
  k.ball(1, 0.007, 0.037, -s * 0.024, C.skin, {
    s: [0.0145, 0.03, 0.0155],
    ao: 1,
  });
  f.forEach((bend, i) => {
    const L = [0.07, 0.078, 0.072, 0.057][i],
      r = [0.0098, 0.0102, 0.0098, 0.0087][i],
      z0 = -0.0315 + i * 0.021;
    let x = 0,
      y = [0.086, 0.09, 0.087, 0.08][i],
      run = 0;
    const p: Point3[] = [
      [0, y - 0.025, s * z0 * 0.96],
      [0, y, s * z0],
    ];
    bend.forEach((a, j) => {
      const l = L * [0.44, 0.31, 0.25][j];
      x += Math.sin(a) * l;
      y += Math.cos(a) * l;
      run += l;
      p.push([x, y, s * z0 * (1 + 1.6 * run * Math.max(0, Math.cos(a)))]);
    });
    k.tube(p, r, C.skin, { ao: 1, steps: 20, sides: 8 });
    k.ball(r, ...p[p.length - 1], C.skin, { ao: 1 });
  });
  if (th)
    thumb(
      k,
      th.map(([x, y, z]) => [x, y, -s * z]),
    );
  return k;
}
export const thumb = (k: Kit, pts: readonly Point3[]) => {
  k.surf = 3;
  k.tube(pts, 0.0116, C.skin, { ao: 1, steps: 18, sides: 8 });
  return k.ball(0.0116, ...pts[pts.length - 1], C.skin, { ao: 1 });
};
export const GRIP = { y: 0.088, x: (r: number) => r + 0.014 };
// A hand closed around something of radius r. The object's axis runs along the hand's own z.
function closedHand(r: number) {
  const k = new Kit(),
    cx = GRIP.x(r),
    cy = GRIP.y;
  k.surf = 3;
  k.add(
    loft(
      [
        [0, -0.02, 0, 0.02, 0.026],
        [0, 0.03, 0, 0.018, 0.038],
        [-0.002, 0.075, 0, 0.015, 0.041],
        [-0.002, 0.1, 0, 0.011, 0.039],
      ],
      12,
      2.4,
    ),
    C.skin,
    { edges: 0, ao: 1 },
  );
  const round = (a: number, up: number): [number, number] => [
    cx - Math.cos(a) * (r + up),
    cy + Math.sin(a) * (r + up),
  ];
  [-0.031, -0.0105, 0.0105, 0.031].forEach((z, i) => {
    const end = [2.5, 2.75, 2.7, 2.45][i] * (r > 0.04 ? 0.82 : 1),
      p: Point3[] = [];
    for (let q = 0; q <= 5; q++) {
      const [x, y] = round(0.1 + (end - 0.1) * (q / 5), 0.009);
      p.push([x, y, z * (1 - 0.12 * (q / 5))]);
    }
    k.tube(p, 0.0108, C.skin, { ao: 1, steps: 22, sides: 8 });
    k.ball(0.0108, ...p[p.length - 1], C.skin, { ao: 1 });
  });
  const th: Point3[] = [
    [0.004, 0.02, -0.024],
    [...round(-0.75, 0.011), -0.041],
    [...round(-1.5, 0.01), -0.036],
    [...round(-2.05, 0.009), -0.028],
  ];
  k.tube(th, 0.0125, C.skin, { ao: 1, steps: 18, sides: 8 });
  k.ball(0.0125, ...th[th.length - 1], C.skin, { ao: 1 });
  return k;
}

// Six of him on the page, one sculpture.
const once: Record<string, Kit> = {},
  reuse = (key: string, make: () => Kit) => (once[key] ||= make());

export class Jan {
  g: THREE.Group;
  pose: PersonPose;
  torso: THREE.Group;
  head: THREE.Group;
  neck: THREE.Group;
  arm: Record<Side, Arm>;
  leg: Record<Side, Leg>;
  targets: Record<"hL" | "hR" | "fL" | "fR", THREE.Vector3>;
  handDir: Record<Side, THREE.Vector3 | undefined>;
  palm: Record<Side, THREE.Vector3 | undefined>;
  footPitch: Record<Side, number>;

  constructor(mats: SceneMaterials, pose: PersonPose) {
    this.g = new THREE.Group();
    this.pose = pose;
    const { lean = 0, head = [0, 0, 0], twist = 0 } = pose;
    // Torso
    this.torso = new THREE.Group();
    this.torso.rotation.order = "YXZ";
    this.torso.add(reuse("torso", buildTorso).mesh(mats));
    this.torso.position.set(...pose.hip);
    this.torso.rotation.set(0, twist, -lean);
    // Head
    this.head = new THREE.Group();
    this.head.rotation.order = "YZX";
    this.head.add(
      reuse(pose.helmet ? "helmet" : pose.brow ? "browsUp" : "head", () =>
        buildHead(pose.helmet, pose.brow),
      ).mesh(mats),
    );
    this.head.scale.setScalar(1.1);
    this.neck = new THREE.Group();
    this.neck.rotation.order = "YZX";
    this.neck.position.copy(NECK);
    this.neck.add(reuse("neck", buildNeck).mesh(mats));
    this.torso.add(this.neck);
    this.head.rotation.set(head[2] || 0, head[0], head[1] + 0.1 + lean * 0.85);
    this.torso.add(this.head);
    this.g.add(this.torso);

    this.arm = {} as Record<Side, Arm>;
    this.leg = {} as Record<Side, Leg>;
    for (const s of ["L", "R"] as const) {
      const up = seg(mats, 0.3, [
        [0, 0.6, 0.053, 0.056, C.shirt],
        [0.52, 0.64, 0.0585, 0.0585, C.trim],
        [0.3, 1, 0.042, 0.039, C.skin],
      ]);
      const lo = seg(mats, 0.265, [[0, 1, 0.04, 0.028, C.skin]]);
      if (s === "R") {
        const w = new Kit();
        w.cyl(0.0335, 0.0335, 0.02, 0, 0.222, 0, "#5b6067", {
          ao: 1,
          edges: 0,
          seg: 18,
        });
        w.cyl(0.017, 0.017, 0.008, 0, 0, 0, "#ddd5c4", {
          ao: 1,
          edges: 0,
          x: 0.03,
          y: 0.232,
          rz: Math.PI / 2,
        });
        lo.add(w.mesh(mats));
      }
      const grip = pose[`grip${s}`],
        kind = pose[`hand${s}`] || "relax",
        hand = reuse(grip ? `grip ${grip}` : `${kind} ${s}`, () =>
          grip ? closedHand(grip) : openHand(kind, s === "R" ? 1 : -1),
        ).mesh(mats);
      this.arm[s] = { up, lo, hand, a: 0.3, b: 0.265 };
      const th = seg(mats, 0.45, [[0, 1, 0.09, 0.062, C.jeans]]),
        sh = seg(mats, 0.43, [[0, 0.97, 0.062, 0.055, C.jeans]]);
      const fk = new Kit();
      fk.add(
        loft(
          [
            [0.05, -0.075, 0, 0.145, 0.05],
            [0.05, -0.05, 0, 0.148, 0.052],
          ],
          20,
          2.6,
        ),
        C.sole,
        { edges: 0, ao: 0.9 },
      );
      fk.add(
        loft(
          [
            [0.045, -0.05, 0, 0.14, 0.048],
            [0.03, -0.015, 0, 0.115, 0.046],
            [-0.01, 0.02, 0, 0.068, 0.044],
            [-0.02, 0.05, 0, 0.05, 0.042],
          ],
          20,
          2.4,
        ),
        C.shoe,
        { edges: 0, ao: 0.95 },
      );
      const foot = fk.mesh(mats);
      this.leg[s] = { up: th, lo: sh, foot, a: 0.45, b: 0.43 };
      this.g.add(up, lo, hand, th, sh, foot);
    }
    this.targets = {
      hL: V(...pose.hL),
      hR: V(...pose.hR),
      fL: V(...pose.fL),
      fR: V(...pose.fR),
    };
    this.handDir = { L: pose.dL && V(...pose.dL), R: pose.dR && V(...pose.dR) };
    this.palm = {
      L: pose.palmL && V(...pose.palmL),
      R: pose.palmR && V(...pose.palmR),
    };
    this.footPitch = { L: pose.pL || 0, R: pose.pR || 0 };
    this.solve();
  }
  static place(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
    m.position.copy(a);
    m.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
  }
  static ik(S: THREE.Vector3, T: THREE.Vector3, a: number, b: number, pole: THREE.Vector3) {
    const d = T.clone().sub(S),
      l = Math.min(d.length(), (a + b) * 0.999);
    d.normalize();
    const x = (a * a - b * b + l * l) / (2 * l),
      h = Math.sqrt(Math.max(0, a * a - x * x));
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return [
      S.clone().addScaledVector(d, x).addScaledVector(p, h),
      S.clone().addScaledVector(d, l),
    ];
  }
  solve() {
    const h = this.head,
      n = this.neck;
    n.rotation.set(h.rotation.x * 0.4, h.rotation.y * 0.35, h.rotation.z * 0.5);
    h.position
      .copy(ATLAS)
      .applyQuaternion(n.quaternion)
      .add(NECK)
      .add(V(0, 0, 0).copy(SKULL).applyQuaternion(h.quaternion));
    this.torso.updateMatrix();
    const M = this.torso.matrix,
      p = this.pose,
      yaw = this.torso.rotation.y;
    for (const [s, z] of [
      ["L", -1],
      ["R", 1],
    ] as const) {
      const A = this.arm[s],
        S = V(0, 0.43, z * 0.172).applyMatrix4(M);
      const [E, W] = Jan.ik(
        S,
        this.targets[`h${s}`],
        A.a,
        A.b,
        V(...(p[`e${s}`] || [-0.5, -1, z * 0.55])),
      );
      Jan.place(A.up, S, E);
      Jan.place(A.lo, E, W);
      const dir = this.handDir[s] || W.clone().sub(E).normalize();
      A.hand.position.copy(W);
      dir.normalize();
      const palm = this.palm[s];
      const x = palm
          ? palm
              .clone()
              .addScaledVector(dir, -dir.dot(palm))
              .normalize()
          : V(0, 0, 0)
              .crossVectors(dir, V(0, 0, 1).applyAxisAngle(Y, yaw))
              .normalize(),
        zz = V(0, 0, 0).crossVectors(x, dir);
      A.hand.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(x, dir.clone().normalize(), zz),
      );
      const L = this.leg[s],
        H = V(0, -0.03, z * 0.09).applyMatrix4(M);
      const [K, F] = Jan.ik(
        H,
        this.targets[`f${s}`],
        L.a,
        L.b,
        V(...(p[`k${s}`] || [1, 0.25, z * 0.12])),
      );
      Jan.place(L.up, H, K);
      Jan.place(L.lo, K, F);
      L.foot.position.copy(F);
      L.foot.rotation.set(
        0,
        (p[`y${s}`] || 0) + yaw * 0.6,
        this.footPitch[s],
        "YXZ",
      );
    }
  }
}
