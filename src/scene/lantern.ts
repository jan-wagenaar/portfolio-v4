import * as THREE from "three";
import { Kit } from "./geometry.js";
import { hiddenMaterial } from "./materials.js";
import type { SceneMaterials } from "./types";

function pleatedShade(width: number, depth: number, folds: number) {
  const points: [number, number, number, number][] = [];
  const radius = 0.42;
  for (const [x, z, start] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ]) {
    for (let i = 0; i <= 9; i++) {
      const angle = ((start + i / 9) * Math.PI) / 2;
      points.push([
        x * (width / 2 - radius),
        z * (depth / 2 - radius),
        Math.cos(angle),
        Math.sin(angle),
      ]);
    }
  }
  const positions: number[] = [],
    heights: number[] = [],
    levels = folds * 2;
  const at = (level: number, index: number): [number, number, number] => {
    const point = points[index % points.length];
    const r = radius - (level % 2 ? 0.1 : 0);
    return [point[0] + point[2] * r, level / levels, point[1] + point[3] * r];
  };
  for (let level = 0; level < levels; level++) {
    for (let i = 0; i < points.length; i++) {
      const a = at(level, i),
        b = at(level, i + 1),
        c = at(level + 1, i),
        d = at(level + 1, i + 1);
      positions.push(...a, ...c, ...b, ...b, ...c, ...d);
      heights.push(a[1], c[1], b[1], b[1], c[1], d[1]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("t", new THREE.Float32BufferAttribute(heights, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export function createLantern(
  materials: SceneMaterials,
  paper: THREE.Material,
  width: number,
  depth: number,
) {
  const group = new THREE.Group();
  const shade = new THREE.Mesh(
    pleatedShade(width - 0.16, depth - 0.16, 15),
    paper,
  );
  shade.renderOrder = 3;
  const hidden = new THREE.Mesh(shade.geometry, hiddenMaterial);
  hidden.renderOrder = 9;
  hidden.userData.ghost = true;
  group.add(shade, hidden);

  const cap = new Kit();
  cap.box(width - 0.1, 0.09, depth - 0.1, 0, 0, 0, "#4a2f1e", { ao: 1 });
  cap.box(width - 0.5, 0.05, depth - 0.5, 0, 0.09, 0, "#5d3b24", { ao: 1 });
  cap.cyl(0.2, 0.2, 0.12, 0, 0.13, 0, "#c79a4a", { ao: 1 });
  for (const side of [-1, 1])
    cap.box(0.16, 0.2, 0.18, 0, -0.04, side * (depth / 2 + 0.05), "#c79a4a", {
      ao: 1,
    });
  const capMesh = cap.mesh(materials);
  group.add(capMesh);

  const hem = new Kit();
  for (const side of [-1, 1]) {
    hem.box(
      width - 0.12,
      0.05,
      0.06,
      0,
      0,
      side * (depth / 2 - 0.09),
      "#4a2f1e",
      { ao: 1 },
    );
    hem.box(
      0.06,
      0.05,
      depth - 0.12,
      side * (width / 2 - 0.09),
      0,
      0,
      "#4a2f1e",
      { ao: 1 },
    );
  }
  const hemMesh = hem.mesh(materials);
  group.add(hemMesh);

  const rope = new Kit();
  for (const side of [-0.09, 0.09])
    rope.rod([0, 0, side], [0, 60, side], 0.018, "#2a201a", { ao: 1 });
  const ropeMesh = rope.mesh(materials);
  group.add(ropeMesh);
  function setPose(bottom: number, height: number) {
    shade.position.y = hidden.position.y = bottom;
    shade.scale.y = hidden.scale.y = height;
    hemMesh.position.y = bottom - 0.02;
    capMesh.position.y = bottom + height;
    ropeMesh.position.y = bottom + height + 0.2;
  }
  return { group, hidden, rope: ropeMesh, setPose };
}
