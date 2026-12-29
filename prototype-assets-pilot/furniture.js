import * as THREE from '/vendor/three/build/three.module.js';

const colors = {
  wood: '#b57a45',
  darkWood: '#8f5a31',
  brass: '#c79a4a',
  butter: '#f2bd5c',
  bone: '#efe6d2',
  ink: '#1d1719',
  putty: '#d6c9ab',
  steel: '#aeb0aa',
  clay: '#b9553a',
  leaf: '#4c7a4b'
};

export function buildFurniture() {
  const group = new THREE.Group();
  group.name = 'First-floor static furniture';
  const materials = new Map();
  const material = (color) => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.86 }));
    return materials.get(color);
  };
  const add = (geometry, color, position, rotation) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(...position);
    if (rotation) mesh.rotation.set(...rotation);
    group.add(mesh);
    return mesh;
  };
  const box = (size, color, position, rotation) => add(new THREE.BoxGeometry(...size), color, position, rotation);
  const cylinder = (top, bottom, height, color, position, sides = 20) =>
    add(new THREE.CylinderGeometry(top, bottom, height, sides), color, position);
  const lathe = (points, color, position, sides = 20) =>
    add(new THREE.LatheGeometry(points.map(([radius, y]) => new THREE.Vector2(radius, y)), sides), color, position);
  const rod = (a, b, radius, color) => {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const mesh = add(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), color,
      start.clone().add(end).multiplyScalar(0.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  };

  box([0.9, 0.78, 3], colors.wood, [0.62, 0.2, -6.5]);
  for (const z of [-7.5, -6.5, -5.5]) box([0.02, 0.62, 0.94], '#c98d54', [1.08, 0.28, z]);
  for (const z of [-7.8, -5.2]) box([0.7, 0.2, 0.06], colors.ink, [0.62, 0, z]);

  const books = [
    [0.11, 0.56, '#d9653b'], [0.08, 0.48, colors.bone], [0.13, 0.59, '#24424f'],
    [0.09, 0.43, '#e0a94f'], [0.12, 0.52, '#7c9a83'], [0.10, 0.46, '#8f3b2c'],
    [0.14, 0.57, '#d9653b'], [0.09, 0.50, colors.bone], [0.12, 0.54, '#24424f']
  ];
  let bookZ = -6.1;
  for (const [width, height, color] of books) {
    box([0.34, height, width], color, [0.5, 0.98, bookZ - width / 2]);
    bookZ -= width + 0.005;
  }

  cylinder(0.17, 0.15, 0.035, colors.brass, [0.6, 0.98, -5.62]);
  lathe([[0.05, 0.03], [0.1, 0.09], [0.115, 0.17], [0.085, 0.26], [0.03, 0.31], [0.022, 0.4]], '#d9653b', [0.6, 0.98, -5.62]);
  lathe([[0.32, 0.36], [0.215, 0.72]], colors.butter, [0.6, 0.98, -5.62]);
  cylinder(0.215, 0.215, 0.004, '#ffe9b0', [0.6, 1.696, -5.62]);
  add(new THREE.TorusGeometry(0.32, 0.009, 6, 40), colors.brass, [0.6, 1.34, -5.62], [Math.PI / 2, 0, 0]);
  add(new THREE.TorusGeometry(0.215, 0.009, 6, 40), colors.brass, [0.6, 1.7, -5.62], [Math.PI / 2, 0, 0]);

  lathe([[0, 0], [0.273, 0], [0.357, 0.525], [0.315, 0.525], [0.294, 0.441], [0, 0.441]], colors.clay, [1.15, 0, -4.35]);
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.4 + (i % 5) * 0.17;
    const length = (0.9 + (i % 4) * 0.18) * 1.05;
    const reach = (0.25 + (i % 3) * 0.15) * 1.05;
    const leaf = add(new THREE.SphereGeometry(0.14, 8, 6), i % 3 ? colors.leaf : '#6f9a57', [1.15, 0.44 + length * 0.57, -4.35]);
    leaf.scale.set(0.11, length * 0.62, 0.11);
    leaf.rotation.z = Math.cos(angle) * 0.7;
    leaf.rotation.x = Math.sin(angle) * 0.7;
    leaf.position.x += Math.cos(angle) * reach;
    leaf.position.z += Math.sin(angle) * reach;
  }

  const chairX = 4.7, chairZ = 5.3, chairScale = 1.35;
  const chairPart = (size, color, offset, rotation = [0, 0, 0]) => {
    const mesh = box(size.map((value) => value * chairScale), color,
      [chairX + offset[0] * chairScale, offset[1] * chairScale, chairZ + offset[2] * chairScale], rotation);
    return mesh;
  };
  chairPart([0.57, 0.11, 0.55], '#d8a545', [0, 0.29, 0]);
  chairPart([0.11, 0.6, 0.55], '#d8a545', [-0.272, 0.345, 0], [0, 0, 0.25]);
  for (const side of [-0.31, 0.31]) {
    rod([chairX + 0.29 * chairScale, 0, chairZ + side * chairScale],
      [chairX + 0.235 * chairScale, 0.56 * chairScale, chairZ + side * chairScale], 0.018 * chairScale, colors.wood);
    rod([chairX - 0.37 * chairScale, 0, chairZ + side * chairScale],
      [chairX - 0.235 * chairScale, 0.53 * chairScale, chairZ + side * chairScale], 0.018 * chairScale, colors.wood);
    rod([chairX + 0.262 * chairScale, 0.29 * chairScale, chairZ + side * chairScale],
      [chairX - 0.3 * chairScale, 0.245 * chairScale, chairZ + side * chairScale], 0.015 * chairScale, colors.wood);
    box([0.6, 0.026, 0.058].map((value) => value * chairScale), colors.wood,
      [chairX - 0.02 * chairScale, 0.545 * chairScale, chairZ + side * chairScale], [0, 0, 0.05]);
  }
  box([0.21, 0.025, 0.15].map((value) => value * chairScale), '#24424f',
    [chairX + 0.06 * chairScale, 0.405 * chairScale, chairZ + 0.05 * chairScale], [0, 0.4, 0.09]);

  cylinder(0.36, 0.36, 0.04, '#8f3b2c', [6.1, 0.62, 5]);
  cylinder(0.03, 0.03, 0.62, colors.ink, [6.1, 0.31, 5]);
  cylinder(0.22, 0.2, 0.03, colors.ink, [6.1, 0.015, 5]);
  cylinder(0.115, 0.1, 0.12, colors.bone, [6.1, 0.775, 5]);
  cylinder(0.1, 0.055, 0.09, colors.bone, [6.1, 0.88, 5]);
  cylinder(0.102, 0.102, 0.005, '#b9793f', [6.1, 0.936, 5]);
  cylinder(0.06, 0.06, 0.003, '#f3e4c4', [6.1, 0.939, 5]);
  add(new THREE.TorusGeometry(0.042, 0.013, 6, 14, Math.PI * 1.3), colors.bone,
    [6.19, 0.87, 5.07], [0, -0.7, -2]);

  return group;
}
