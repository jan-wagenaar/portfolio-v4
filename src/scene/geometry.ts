// Small modelling kit: primitives are merged into one mesh plus one set of drawn edges.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Point3, SceneMaterials } from "./types";

type Point2 = readonly [number, number];
type RibbonPoint = readonly [number, number, number?];
type Ring = readonly [number, number, number, number, number];
interface GeometryOptions {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  s?: number | Point3;
  glow?: number;
  ao?: number;
  edges?: number;
  order?: THREE.EulerOrder;
  seg?: number;
  open?: boolean;
  straight?: boolean;
  tension?: number;
  steps?: number;
  sides?: number;
  r2?: number;
  holes?: readonly (readonly Point2[])[];
  bevel?: number;
}

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const rng = (s: number) => () =>
  ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const _c = new THREE.Color();
const e3 = new THREE.Euler();

export class Kit {
  p: number[];
  n: number[];
  c: number[];
  f: number[];
  lp: number[];
  lc: number[];
  lf: number[];
  m: THREE.Matrix4;
  stack: THREE.Matrix4[];
  surf: number;

  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.f = [];
    this.lp = [];
    this.lc = [];
    this.lf = [];
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.surf = 0;
  }
  // Run fn inside a local transform.
  at(x: number, y: number, z: number, ry: number, fn: (kit: Kit) => void) {
    this.stack.push(this.m.clone());
    this.m.multiply(
      new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z),
    );
    fn(this);
    this.m = this.stack.pop()!;
    return this;
  }
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    const {
      x = 0,
      y = 0,
      z = 0,
      rx = 0,
      ry = 0,
      rz = 0,
      s = 1,
      glow = 0,
      ao,
      edges = 28,
      order = "XYZ",
    } = o;
    const sc = typeof s === "number" ? V(s, s, s) : V(...s);
    const M = new THREE.Matrix4()
      .compose(
        V(x, y, z),
        new THREE.Quaternion().setFromEuler(e3.set(rx, ry, rz, order)),
        sc,
      )
      .premultiply(this.m);
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(M);
    // A mirrored part keeps its outside on the outside.
    if (M.determinant() < 0)
      for (const { array: a } of Object.values(g.attributes) as THREE.BufferAttribute[])
        for (let i = 0; i < a.length; i += 9)
          for (let k = 3; k < 6; k++) {
            const q = a[i + k];
            a[i + k] = a[i + k + 3];
            a[i + k + 3] = q;
          }
    const P = (g.attributes.position as THREE.BufferAttribute).array,
      N = (g.attributes.normal as THREE.BufferAttribute).array,
      G = (g.attributes.tint as THREE.BufferAttribute | undefined)?.array;
    _c.set(color);
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]);
      this.n.push(N[i], N[i + 1], N[i + 2]);
      if (G) this.c.push(G[i], G[i + 1], G[i + 2]);
      else this.c.push(_c.r, _c.g, _c.b);
      const a =
        ao ?? 0.74 + 0.26 * THREE.MathUtils.smoothstep(P[i + 1], 0, 0.9);
      this.f.push(glow, a, this.surf);
    }
    if (edges) {
      const E = new THREE.EdgesGeometry(g, edges).attributes.position.array;
      for (let i = 0; i < E.length; i += 3) {
        this.lp.push(E[i], E[i + 1], E[i + 2]);
        this.lc.push(_c.r, _c.g, _c.b);
        this.lf.push(0, 1, 0);
      }
    }
    g.dispose();
    return this;
  }
  // Boxes stand on y (base), centred on x/z.
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, {
      x,
      y: y + h / 2,
      z,
      ...o,
    });
  }
  soft(w: number, h: number, d: number, r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    return this.add(new RoundedBoxGeometry(w, h, d, 3, r), color, {
      x,
      y: y + h / 2,
      z,
      edges: 0,
      ...o,
    });
  }
  cyl(r1: number, r2: number, h: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    return this.add(
      new THREE.CylinderGeometry(r2, r1, h, o.seg || 28, 1, !!o.open),
      color,
      { x, y: y + h / 2, z, edges: 40, ...o },
    );
  }
  ball(r: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    return this.add(new THREE.SphereGeometry(r, 18, 12), color, {
      x,
      y,
      z,
      edges: 0,
      ...o,
    });
  }
  lathe(pts: readonly Point2[], x: number, y: number, z: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    return this.add(
      new THREE.LatheGeometry(
        pts.map((p) => new THREE.Vector2(...p)),
        o.seg || 30,
      ),
      color,
      { x, y, z, edges: 40, ...o },
    );
  }
  tube(pts: readonly Point3[], r: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    const v = pts.map((p) => V(...p));
    const c = o.straight
      ? (() => {
          const k = new THREE.CurvePath<THREE.Vector3>();
          for (let i = 1; i < v.length; i++)
            k.add(new THREE.LineCurve3(v[i - 1], v[i]));
          return k;
        })()
      : new THREE.CatmullRomCurve3(v, false, "catmullrom", o.tension ?? 0.5);
    return this.add(
      new THREE.TubeGeometry(c, o.steps || v.length * 8, r, o.sides || 8),
      color,
      { edges: 0, ...o },
    );
  }
  rod(a: Point3, b: Point3, r: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    const A = V(...a),
      B = V(...b),
      d = B.clone().sub(A),
      l = d.length();
    const g = new THREE.CylinderGeometry(
      o.r2 ?? r,
      r,
      l,
      o.sides || 10,
    ).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
    );
    return this.add(g, color, {
      x: (A.x + B.x) / 2,
      y: (A.y + B.y) / 2,
      z: (A.z + B.z) / 2,
      edges: 0,
      ...o,
    });
  }
  slab(shapePts: readonly Point2[], depth: number, color: THREE.ColorRepresentation, o: GeometryOptions = {}) {
    const s = new THREE.Shape(shapePts.map((p) => new THREE.Vector2(...p)));
    for (const h of o.holes || [])
      s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p))));
    return this.add(
      new THREE.ExtrudeGeometry(s, {
        depth,
        bevelEnabled: !!o.bevel,
        bevelSize: o.bevel || 0,
        bevelThickness: o.bevel || 0,
        bevelSegments: 2,
        curveSegments: 16,
      }),
      color,
      o,
    );
  }
  geo() {
    const g = new THREE.BufferGeometry();
    const f = (a: number[], n = 3) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute("position", f(this.p));
    g.setAttribute("normal", f(this.n));
    g.setAttribute("tint", f(this.c));
    g.setAttribute("fx", f(this.f));
    return g;
  }
  lineGeo() {
    const g = new THREE.BufferGeometry();
    const f = (a: number[]) => new THREE.BufferAttribute(new Float32Array(a), 3);
    g.setAttribute("position", f(this.lp));
    g.setAttribute("tint", f(this.lc));
    g.setAttribute("fx", f(this.lf));
    return g;
  }
  // Mesh with its drawn edges as a child.
  mesh(mats: SceneMaterials) {
    const m = new THREE.Mesh(this.geo(), mats.surface);
    if (this.lp.length) {
      const l = new THREE.LineSegments(this.lineGeo(), mats.line);
      l.userData.line = true;
      l.layers.set(1);
      m.add(l);
    }
    return m;
  }
}

// Loft through superelliptic rings: [x, y, z, halfDepthX, halfWidthZ].
export function loft(rings: readonly Ring[], seg = 20, pow = 2.3, cap = true) {
  const pos: number[] = [],
    idx: number[] = [];
  const ring = (r: Ring) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      const k = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / pow);
      pos.push(r[0] + k(c) * r[3], r[1], r[2] + k(s) * r[4]);
    }
  };
  rings.forEach(ring);
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i,
        b = j * seg + ((i + 1) % seg),
        c = a + seg,
        d = b + seg;
      idx.push(a, c, b, b, c, d);
    }
  if (cap)
    for (const [j, f] of [
      [0, 1],
      [rings.length - 1, -1],
    ]) {
      const k = pos.length / 3;
      pos.push(rings[j][0], rings[j][1], rings[j][2]);
      for (let i = 0; i < seg; i++) {
        const a = j * seg + i,
          b = j * seg + ((i + 1) % seg);
        f > 0 ? idx.push(k, a, b) : idx.push(k, b, a);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A painted stripe on a plane. `path` is a list of [u, v] points, optional corner radius; map(u,v) -> world.
export function ribbonPoints(path: readonly RibbonPoint[], r = 0.5): Point2[] {
  const out: Point2[] = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i],
      a = path[i - 1],
      b = path[i + 1],
      q = p[2] ?? r;
    if (!a || !b || !q) {
      out.push([p[0], p[1]]);
      continue;
    }
    const da = [a[0] - p[0], a[1] - p[1]],
      db = [b[0] - p[0], b[1] - p[1]],
      la = Math.hypot(...da),
      lb = Math.hypot(...db);
    const ua = [da[0] / la, da[1] / la],
      ub = [db[0] / lb, db[1] / lb];
    const th = Math.acos(
        THREE.MathUtils.clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1),
      ),
      t = Math.min(q / Math.tan(th / 2), la * 0.499, lb * 0.499),
      R = t * Math.tan(th / 2);
    const s = [p[0] + ua[0] * t, p[1] + ua[1] * t],
      e = [p[0] + ub[0] * t, p[1] + ub[1] * t];
    const bis = [ua[0] + ub[0], ua[1] + ub[1]],
      bl = Math.hypot(...bis),
      cl = R / Math.sin(th / 2),
      c = [p[0] + (bis[0] / bl) * cl, p[1] + (bis[1] / bl) * cl];
    let a0 = Math.atan2(s[1] - c[1], s[0] - c[0]),
      a1 = Math.atan2(e[1] - c[1], e[0] - c[0]);
    if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
    if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
    const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 0.14));
    for (let k = 0; k <= n; k++) {
      const an = a0 + ((a1 - a0) * k) / n;
      out.push([c[0] + Math.cos(an) * R, c[1] + Math.sin(an) * R]);
    }
  }
  return out;
}
export function ribbon(path: readonly RibbonPoint[], width: number, map: (u: number, v: number) => Point3, normal: Point3, r?: number) {
  const P = ribbonPoints(path, r),
    L: Point2[] = [],
    Rr: Point2[] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)],
      p = P[i];
    let d0 = [p[0] - a[0], p[1] - a[1]],
      d1 = [b[0] - p[0], b[1] - p[1]];
    const l0 = Math.hypot(...d0) || 1,
      l1 = Math.hypot(...d1) || 1;
    d0 = i ? [d0[0] / l0, d0[1] / l0] : [d1[0] / l1, d1[1] / l1];
    d1 = i < P.length - 1 ? [d1[0] / l1, d1[1] / l1] : d0;
    const t = [d0[0] + d1[0], d0[1] + d1[1]],
      tl = Math.hypot(...t) || 1,
      m = [-t[1] / tl, t[0] / tl];
    const k = width / 2 / Math.max(0.35, m[0] * -d0[1] + m[1] * d0[0]);
    L.push([p[0] + m[0] * k, p[1] + m[1] * k]);
    Rr.push([p[0] - m[0] * k, p[1] - m[1] * k]);
  }
  const pos: number[] = [],
    nor: number[] = [],
    push = (q: Point2) => {
      pos.push(...map(q[0], q[1]));
      nor.push(...normal);
    };
  const cr = V(0, 0, 0);
  for (let i = 0; i < P.length - 1; i++) {
    const q = [L[i], Rr[i], L[i + 1], Rr[i + 1]];
    const A = V(...map(...q[0])),
      B = V(...map(...q[1])),
      C = V(...map(...q[2]));
    cr.crossVectors(B.clone().sub(A), C.clone().sub(A));
    const order =
      cr.dot(V(...normal)) > 0 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1];
    order.forEach((k) => push(q[k]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
