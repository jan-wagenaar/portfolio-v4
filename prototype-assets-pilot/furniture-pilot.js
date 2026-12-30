import * as THREE from '/vendor/three/build/three.module.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';
import { buildFurniture } from './furniture.js';

const target = new THREE.Vector3(3.2, 0.8, -1.2);
const canvasIds = ['furniture-runtime', 'furniture-prebuilt'];
const maxSvgChangedChannels = 50_000;
const maxSvgLeftMaskDifference = 500;
const floorColorSample = { x: 700, y: 350 };

function dispose(group) {
  if (!group) return;
  const geometries = new Set();
  const materials = new Set();
  group.traverse((object) => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

function geometryStats(group) {
  let meshCount = 0;
  let vertexCount = 0;
  let bytes = 0;
  group.traverse((object) => {
    if (!object.isMesh) return;
    meshCount++;
    for (const attribute of Object.values(object.geometry.attributes)) {
      bytes += attribute.array.byteLength;
    }
    vertexCount += object.geometry.attributes.position.count;
    if (object.geometry.index) bytes += object.geometry.index.array.byteLength;
  });
  return { meshCount, vertexCount, geometryBufferBytes: bytes };
}

function samplePixelColor(view, x, y) {
  const gl = view.renderer.getContext();
  const pixel = new Uint8Array(4);
  gl.readPixels(x, view.canvas.height - y - 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return new THREE.Color().setRGB(
    pixel[0] / 255,
    pixel[1] / 255,
    pixel[2] / 255,
    THREE.SRGBColorSpace
  );
}

function objectMaskDifference(referenceContext, candidateContext) {
  const width = referenceContext.canvas.width;
  const height = referenceContext.canvas.height;
  const reference = referenceContext.getImageData(0, 0, width, height).data;
  const candidate = candidateContext.getImageData(0, 0, width, height).data;
  const sample = (data, x, y) => {
    const index = (y * width + x) * 4;
    return [data[index], data[index + 1], data[index + 2]];
  };
  const floor = sample(reference, floorColorSample.x, floorColorSample.y);
  const background = sample(reference, 700, 10);
  const isObject = (data, index) => {
    const floorDistance = Math.hypot(data[index] - floor[0], data[index + 1] - floor[1], data[index + 2] - floor[2]);
    const backgroundDistance = Math.hypot(
      data[index] - background[0],
      data[index + 1] - background[1],
      data[index + 2] - background[2]
    );
    return floorDistance > 30 && backgroundDistance > 30;
  };
  let changedPixels = 0;
  let leftChangedPixels = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      if (isObject(reference, index) === isObject(candidate, index)) continue;
      changedPixels++;
      if (x < 270) leftChangedPixels++;
    }
  }
  return { comparedPixels: width * height, changedPixels, leftChangedPixels };
}

function makeView(canvasId, angleInput) {
  const canvas = document.querySelector(`#${canvasId}`);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(720, 360, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eee9df');
  scene.add(new THREE.HemisphereLight('#fff8e9', '#53473d', 2.2));
  const key = new THREE.DirectionalLight('#fff1d2', 2.4);
  key.position.set(-5, 12, 8);
  scene.add(key);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 30),
    new THREE.MeshStandardMaterial({ color: '#3c7768', roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(3.5, -0.035, -1.2);
  floor.name = 'pilot-floor';
  scene.add(floor);

  const camera = new THREE.OrthographicCamera(-8.5, 8.5, 4.25, -4.25, 0.1, 100);
  let group = null;
  const render = () => {
    const angle = Number(angleInput.value) * Math.PI / 180;
    camera.position.set(target.x + Math.sin(angle) * 23, 13, target.z + Math.cos(angle) * 23);
    camera.lookAt(target);
    renderer.render(scene, camera);
  };
  angleInput.addEventListener('input', render);

  return {
    canvas,
    renderer,
    scene,
    camera,
    render,
    setGroup(next) {
      if (group) {
        scene.remove(group);
        dispose(group);
      }
      group = next;
      scene.add(group);
      render();
    },
    getGroup: () => group
  };
}

export async function initializeFurniturePilot() {
  const angleInput = document.querySelector('#furniture-angle');
  const runtime = makeView(canvasIds[0], angleInput);
  const prebuilt = makeView(canvasIds[1], angleInput);
  const imageCanvas = document.querySelector('#furniture-image');
  const imageContext = imageCanvas.getContext('2d', { alpha: false });
  const svgCanvas = document.querySelector('#furniture-svg');
  const svgContext = svgCanvas.getContext('2d', { alpha: false });
  const status = document.querySelector('#furniture-status');

  async function buildAsset() {
    const group = buildFurniture();
    const bytes = await new Promise((resolve, reject) => {
      new GLTFExporter().parse(group, resolve, reject, { binary: true });
    });
    const response = await fetch('/__build-furniture', {
      method: 'POST',
      headers: { 'Content-Type': 'model/gltf-binary' },
      body: bytes
    });
    if (!response.ok) throw new Error(await response.text());

    const previousAngle = angleInput.value;
    try {
      angleInput.value = '120';
      angleInput.dispatchEvent(new Event('input', { bubbles: true }));
      runtime.setGroup(group);
      drawAndWait(runtime);
      const imageResponse = await fetch('/__build-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: runtime.canvas.toDataURL('image/png') })
      });
      if (!imageResponse.ok) throw new Error(await imageResponse.text());

      const vectorRenderer = new SVGRenderer();
      vectorRenderer.setQuality('high');
      vectorRenderer.setSize(720, 360);
      vectorRenderer.setClearColor('#eee9df');
      const svgScene = runtime.scene.clone(true);
      const svgFloor = svgScene.getObjectByName('pilot-floor');
      if (!svgFloor?.isMesh) throw new Error('SVG floor calibration target is missing.');
      const svgFloorMaterial = new THREE.MeshBasicMaterial({
        color: samplePixelColor(runtime, floorColorSample.x, floorColorSample.y)
      });
      svgFloor.material = svgFloorMaterial;
      const floorScene = new THREE.Scene();
      floorScene.background = svgScene.background;
      floorScene.add(svgFloor.clone());
      const objectsScene = svgScene.clone(true);
      objectsScene.getObjectByName('pilot-floor').visible = false;
      const svgMaterials = [];
      objectsScene.traverse((object) => {
        if (!object.isMesh || object.name === 'pilot-floor') return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const flatMaterials = materials.map((material) => {
          const flatMaterial = new THREE.MeshBasicMaterial({ color: material.color, side: material.side });
          svgMaterials.push(flatMaterial);
          return flatMaterial;
        });
        object.material = Array.isArray(object.material) ? flatMaterials : flatMaterials[0];
      });
      const objectRenderer = new SVGRenderer();
      objectRenderer.setQuality('high');
      objectRenderer.setSize(720, 360);
      objectRenderer.setClearColor('#eee9df');
      try {
        vectorRenderer.render(floorScene, runtime.camera);
        objectRenderer.render(objectsScene, runtime.camera);
        for (const element of [...objectRenderer.domElement.childNodes]) {
          vectorRenderer.domElement.appendChild(element.cloneNode(true));
        }
        const svgResponse = await fetch('/__build-svg', {
          method: 'POST',
          headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' },
          body: new XMLSerializer().serializeToString(vectorRenderer.domElement)
        });
        if (!svgResponse.ok) throw new Error(await svgResponse.text());
      } finally {
        svgFloorMaterial.dispose();
        svgMaterials.forEach((material) => material.dispose());
      }
    } finally {
      angleInput.value = previousAngle;
      angleInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await drawStaticAsset('png', 'build');
    await drawStaticAsset('svg', 'build');
  }

  async function loadPrebuilt() {
    const response = await fetch(`/assets/first-floor-furniture.glb?run=${crypto.randomUUID()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Prebuilt furniture model is missing. Build the pilot assets first.');
    const loader = new GLTFLoader();
    return loader.parseAsync(await response.arrayBuffer(), '');
  }

  async function drawStaticAsset(format, purpose) {
    const response = await fetch(`/assets/first-floor-furniture.${format}?${purpose}=${crypto.randomUUID()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Pre-rendered furniture ${format.toUpperCase()} is missing. Build the pilot assets first.`);
    const image = new Image();
    const objectUrl = URL.createObjectURL(await response.blob());
    image.src = objectUrl;
    await image.decode();
    const canvas = format === 'png' ? imageCanvas : svgCanvas;
    const context = format === 'png' ? imageContext : svgContext;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(objectUrl);
    return { width: image.naturalWidth, height: image.naturalHeight };
  }

  function drawAndWait(view) {
    view.render();
    view.renderer.getContext().finish();
  }

  function pixelDifference() {
    const contexts = [runtime, prebuilt].map((view) => view.renderer.getContext());
    const pixels = contexts.map((gl) => {
      const data = new Uint8Array(720 * 360 * 4);
      gl.readPixels(0, 0, 720, 360, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    });
    let changedChannels = 0;
    let maxDelta = 0;
    for (let i = 0; i < pixels[0].length; i++) {
      const delta = Math.abs(pixels[0][i] - pixels[1][i]);
      if (delta) changedChannels++;
      if (delta > maxDelta) maxDelta = delta;
    }
    return { comparedChannels: pixels[0].length, changedChannels, maxChannelDelta: maxDelta };
  }

  function imagePixelDifference(context) {
    const previousAngle = angleInput.value;
    angleInput.value = '120';
    angleInput.dispatchEvent(new Event('input', { bubbles: true }));
    runtime.render();
    const current = document.createElement('canvas');
    current.width = imageCanvas.width;
    current.height = imageCanvas.height;
    const currentContext = current.getContext('2d', { willReadFrequently: true });
    currentContext.drawImage(runtime.canvas, 0, 0);
    const a = currentContext.getImageData(0, 0, current.width, current.height).data;
    const b = context.getImageData(0, 0, imageCanvas.width, imageCanvas.height).data;
    let changedChannels = 0;
    let maxDelta = 0;
    for (let i = 0; i < a.length; i++) {
      const delta = Math.abs(a[i] - b[i]);
      if (delta) changedChannels++;
      if (delta > maxDelta) maxDelta = delta;
    }
    angleInput.value = previousAngle;
    angleInput.dispatchEvent(new Event('input', { bubbles: true }));
    return { comparedChannels: a.length, changedChannels, maxChannelDelta: maxDelta };
  }

  async function measure() {
    const info = await fetch('/__furniture-info').then((response) => response.json());
    const imageInfo = await fetch('/__image-info').then((response) => response.json());
    const svgInfo = await fetch('/__svg-info').then((response) => response.json());
    if (!info || !imageInfo || !svgInfo) throw new Error('Build the pilot assets before running the comparison.');

    runtime.setGroup(buildFurniture());
    drawAndWait(runtime);
    prebuilt.setGroup((await loadPrebuilt()).scene);
    drawAndWait(prebuilt);

    const baselineTimes = [];
    const pilotTimes = [];
    const imageTimes = [];
    const svgTimes = [];
    let baselineStats;
    for (let run = 0; run < 9; run++) {
      const runBaseline = () => {
        const start = performance.now();
        const group = buildFurniture();
        baselineStats = geometryStats(group);
        runtime.setGroup(group);
        drawAndWait(runtime);
        return performance.now() - start;
      };
      const runPilot = async () => {
        const start = performance.now();
        const gltf = await loadPrebuilt();
        const group = gltf.scene;
        prebuilt.setGroup(group);
        drawAndWait(prebuilt);
        return performance.now() - start;
      };
      const runImage = async () => {
        const start = performance.now();
        await drawStaticAsset('png', `measure-${run}`);
        return performance.now() - start;
      };
      const runSvg = async () => {
        const start = performance.now();
        await drawStaticAsset('svg', `measure-${run}`);
        return performance.now() - start;
      };
      if (run % 2 === 0) {
        baselineTimes.push(runBaseline());
        pilotTimes.push(await runPilot());
        imageTimes.push(await runImage());
        svgTimes.push(await runSvg());
      } else {
        svgTimes.push(await runSvg());
        imageTimes.push(await runImage());
        pilotTimes.push(await runPilot());
        baselineTimes.push(runBaseline());
      }
    }

    const binary = await fetch('/assets/first-floor-furniture.glb', { cache: 'no-store' }).then((response) => response.arrayBuffer());
    runtime.render();
    prebuilt.render();
    const svgPixelDifference = imagePixelDifference(svgContext);
    const svgObjectMaskDifference = objectMaskDifference(imageContext, svgContext);
    if (
      svgPixelDifference.changedChannels > maxSvgChangedChannels ||
      svgObjectMaskDifference.leftChangedPixels > maxSvgLeftMaskDifference
    ) {
      throw new Error(
        `SVG fidelity check failed: ${svgPixelDifference.changedChannels} changed channels, ` +
        `${svgObjectMaskDifference.leftChangedPixels} left-region object-mask pixels changed.`
      );
    }
    return {
      assetBytes: info.bytes,
      glbBytes: binary.byteLength,
      baselineGeometry: baselineStats,
      prebuilt: geometryStats(prebuilt.getGroup()),
      renderedImage: {
        assetBytes: imageInfo.bytes,
        width: imageCanvas.width,
        height: imageCanvas.height,
        fixedCameraAngleDegrees: 120,
        timingMs: { trials: 9, median: median(imageTimes), trialsMs: imageTimes },
        pixelDifference: imagePixelDifference(imageContext),
        limitation: 'One fixed camera image: no orbit, parallax, dynamic lighting, or 3D occlusion changes.'
      },
      renderedSvg: {
        assetBytes: svgInfo.bytes,
        width: svgCanvas.width,
        height: svgCanvas.height,
        fixedCameraAngleDegrees: 120,
        timingMs: { trials: 9, median: median(svgTimes), trialsMs: svgTimes },
        pixelDifference: svgPixelDifference,
        objectMaskDifference: svgObjectMaskDifference,
        method: 'Two SVGRenderer passes: the floor color is sampled from the fixed WebGL reference, then flat-colored furniture paths are layered above it.',
        limitation: 'One fixed orthographic view; flat materials approximate lighting and do not preserve camera orbit, dynamic lighting, or shadows.'
      },
      timingMs: {
        trials: 9,
        runtimeMedian: median(baselineTimes),
        prebuiltMedian: median(pilotTimes),
        runtimeTrials: baselineTimes,
        prebuiltTrials: pilotTimes
      },
      pixelDifference: pixelDifference(),
      method: 'Runtime builds the room furniture mesh group; GLB fetches/parses one binary asset; PNG and SVG fetch/decode/draw one fixed-view asset each. The SVG uses separate floor and furniture SVGRenderer passes, a WebGL-sampled floor color, and flat furniture materials. Three.js 0.188.0 model paths use the same lights, camera, materials, and forced GPU completion. Model paths are warmed once before nine alternating measured trials; localhost, no throttling.'
    };
  }

  return {
    buildAsset,
    measure,
    selectFloor(index) {
      status.textContent = index === 0
        ? 'First-floor static furniture: sideboard, books, lamp, plant, lounge chair, side table, and cup.'
        : 'Floor sign selection changed; the first-floor furniture comparison remains available below.';
    },
    setStatus(message) {
      status.textContent = message;
    }
  };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
