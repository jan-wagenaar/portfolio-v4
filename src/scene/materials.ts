// The "lithograph" look: light is computed in a few printed tones, and grain
// carries the transitions between them. Everything works in display colour space.
import * as THREE from "three";
import type { SceneMaterials } from "./types";

interface FloorLighting {
  index: number;
  base: number;
  amb: number;
  sun: number;
  sunDir: number[];
  sunCol: string;
  shade: string;
  win: number[];
  pane: number[];
  pools?: number[][];
}

THREE.ColorManagement.enabled = false;

export const shared = {
  uPx: { value: 100 }, // device pixels per world unit
  uCell: { value: 1.3 }, // grain cell in device pixels
  uTime: { value: 0 },
  uPower: { value: 1 }, // intro: lights coming on
  uLamp: { value: new THREE.Vector4(4.2, 5, 0, 1) }, // xyz of lamp mouth, w = intensity
  uLantern: { value: new THREE.Vector4(4.2, 1, 0, 0) }, // centre of closed lantern, w = glow
  uLampCol: { value: new THREE.Color("#ffd68a") },
  tDyn: { value: null as THREE.Texture | null },
  uDynM: { value: new THREE.Matrix4() },
  uDynFloor: { value: 0 },
};

const vert = /* glsl */ `
attribute vec3 tint;
attribute vec3 fx; // x emissive, y ao, z surface (1 floor, 2 wall)
varying vec3 vP, vN, vC, vF;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.);
  vP = w.xyz;
  #ifdef LINES
    vN = vec3(0., 1., 0.);
  #else
    vN = transpose(inverse(mat3(m))) * normal;
  #endif
  vC = tint;
  #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor.rgb;
  #endif
  vF = fx;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const frag = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec3 vP, vN, vC, vF;
uniform float uPx, uCell, uTime, uPower, uBase, uAmb, uSun, uIndex, uDynFloor, uLine;
uniform vec4 uLamp, uLantern, uWin;
uniform vec2 uPane;
uniform vec3 uLampCol, uSunDir, uSunCol, uShade, uGlowCol;
uniform vec4 uPools[4];
uniform float uPoolI[4];
uniform sampler2D tSun, tDyn, tAoF, tAoW;
uniform mat4 uSunM, uDynM;

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

float tap(sampler2D t, vec3 c){ return step(c.z, texture2D(t, c.xy).r); }
float shadow(sampler2D t, mat4 m, vec3 p, float n){
  vec4 h = m * vec4(p, 1.);
  vec3 c = h.xyz * .5 + .5;
  if (c.x < .0 || c.y < .0 || c.x > 1. || c.y > 1. || c.z > 1.) return 1.;
  float a = n * 6.283, r = .0021;
  vec2 d = vec2(cos(a), sin(a)) * r, e = vec2(-d.y, d.x) * .55;
  return (tap(t, c) + tap(t, c + vec3(d, 0.)) + tap(t, c - vec3(d, 0.)) + tap(t, c + vec3(e, 0.)) + tap(t, c - vec3(e, 0.))) * .2;
}

// Sunlight only arrives through an off-screen window: bays, mullions, one transom.
float window_(vec3 p){
  vec3 A = normalize(cross(vec3(0., 1., 0.), uSunDir)), B = cross(uSunDir, A);
  float a = dot(p, A), b = dot(p, B), s = .035;
  float m = smoothstep(uWin.x - s, uWin.x + s, a) * (1. - smoothstep(uWin.y - s, uWin.y + s, a));
  m *= smoothstep(uWin.z - s, uWin.z + s, b) * (1. - smoothstep(uWin.w - s, uWin.w + s, b));
  float u = abs(fract((a - uWin.x) / uPane.x + .5) - .5) * uPane.x;
  float v = abs(b - mix(uWin.z, uWin.w, uPane.y));
  return m * smoothstep(.07 - s, .07 + s, u) * smoothstep(.06 - s, .06 + s, v);
}

float spot(vec3 p, vec3 N, vec3 L, float wide, float reach){
  vec3 d = L - p; float l = length(d); d /= l;
  float cone = smoothstep(wide, wide + .28, d.y);
  return cone * (max(dot(N, d), 0.) * .8 + .2) / (1. + l * l / (reach * reach));
}

void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec2 g = floor(vec2((vP.x - vP.z) * .70711, (-vP.x + 2. * vP.y - vP.z) * .40825) * uPx / uCell + .5);
  float n = hash(g + 7.), n2 = hash(g * 1.7 + 91.);
  vec3 p = vP - vec3(0., uBase, 0.);

  float ao = vF.y, soft = step(2.5, vF.z); // skin and hair are printed with a finer screen
  if (vF.z > .5 && vF.z < 1.5) ao *= 1. - .8 * texture2D(tAoF, vec2(p.x / 9., (p.z + 14.) / 28.)).r;
  if (vF.z > 1.5 && vF.z < 2.5) {
    ao *= 1. - .7 * texture2D(tAoW, vec2((p.z + 14.) / 28., p.y / 10.)).r;
    ao *= mix(.86, 1., smoothstep(0., 1.6, p.y));
  }

  float hemi = N.y * .5 + .5;
  float amb = uAmb * mix(.62, 1.12, hemi) * mix(.86, 1.1, clamp(N.x, 0., 1.)) * ao;

  float sun = 0.;
  if (uSun > .001) {
    #ifdef LINES
      float ndl = .75;
    #else
      float ndl = max(dot(N, uSunDir), 0.);
    #endif
    if (vF.z > 1.5 && vF.z < 2.5) ndl = .62;
    vec3 q = vP + N * .035;
    float s = shadow(tSun, uSunM, q, n);
    if (abs(uDynFloor - uIndex) < .5) s = min(s, shadow(tDyn, uDynM, q, n));
    sun = uSun * ndl * window_(p) * s;
  }

  float warm = 0.;
  // Slabs are solid: a light only reaches the floor it is on.
  float yl = uLamp.y - uBase, yc = uLantern.y - uBase, top = 18.9;
  float inLan = smoothstep(-2.6, -.6, yc) * (1. - smoothstep(top - 1., top + 1.4, yc));
  if (uLamp.w > .001 && yl > 0. && yl < top) warm += uLamp.w * spot(vP, N, uLamp.xyz, .5, 3.6) * mix(.6, 1., ao);
  if (uLantern.w > .001) {
    vec3 d = uLantern.xyz - vP; float l = length(d);
    warm += inLan * uLantern.w * (max(dot(N, d / l), 0.) * .75 + .25) * 2.3 / (1. + l * l * .22) * mix(.5, 1., ao);
  }
  for (int i = 0; i < 4; i++) if (uPoolI[i] > .001)
    warm += uPoolI[i] * spot(p, N, uPools[i].xyz, .62, uPools[i].w) * mix(.6, 1., ao);
  #ifdef LINES
    warm *= .8;
  #endif

  float L = amb + sun + warm;
  L = (L + soft * .13) * uPower;
  float K = 5.5;
  float q = floor(L * K + mix(.5, n, .86)) / K;
  q = mix(q, L, mix(.22, .8, soft));

  vec3 key = mix(uSunCol, uLampCol, clamp(warm / (sun + warm + .08), 0., 1.));
  vec3 lo = vC * uShade;
  vec3 col = mix(lo, vC, smoothstep(0., .62, q));
  col = mix(col, min(vC * key * 1.55 + key * .05, vec3(1.)), smoothstep(.6, 1.65, q));
  col *= mix(.55, 1., smoothstep(-.05, .3, q));

  #ifdef LINES
    col = mix(col, col * 1.5 + uShade * .06, .8);
    gl_FragColor = vec4(col, uLine);
    return;
  #endif

  // Emissive surfaces keep their own colour, printed with the same grain.
  if (vF.x > .001) {
    vec3 e = vC * mix(.86, 1.1, step(n, .5 + .5 * N.y));
    col = mix(col, e, vF.x * uPower);
  }
  col += (n2 - .5) * .028;
  gl_FragColor = vec4(col, 1.);
}`;

export function floorUniforms(o: FloorLighting) {
  const c = (v: string) => ({ value: new THREE.Color(v) });
  return {
    ...shared,
    uIndex: { value: o.index },
    uBase: { value: o.base },
    uAmb: { value: o.amb },
    uSun: { value: o.sun },
    uSunDir: { value: new THREE.Vector3(o.sunDir[0], o.sunDir[1], o.sunDir[2]).normalize() },
    uSunCol: c(o.sunCol),
    uShade: c(o.shade),
    uWin: { value: new THREE.Vector4(o.win[0], o.win[1], o.win[2], o.win[3]) },
    uPane: { value: new THREE.Vector2(o.pane[0], o.pane[1]) },
    uPools: {
      value: [0, 1, 2, 3].map(
        (i) => {
          const pool = o.pools?.[i] || [0, 5, 0, 3];
          return new THREE.Vector4(pool[0], pool[1], pool[2], pool[3]);
        },
      ),
    },
    uPoolI: { value: [0, 1, 2, 3].map((i) => o.pools?.[i]?.[4] || 0) },
    tSun: { value: null as THREE.Texture | null },
    uSunM: { value: new THREE.Matrix4() },
    tAoF: { value: null as THREE.Texture | null },
    tAoW: { value: null as THREE.Texture | null },
    uLine: { value: 0.55 },
  };
}

export function surfaceMaterial(uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    ...extra,
  });
}
export function lineMaterial(uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms,
    defines: { LINES: 1 },
    transparent: true,
    depthWrite: false,
  });
}

// The paper lantern: glows from within, folds darken where they face up.
export function lanternMaterial(u: { closed: THREE.IUniform<number>; on: THREE.IUniform<number> }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uClosed: u.closed, uOn: u.on },
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: /* glsl */ `varying vec3 vP,vN; varying float vT; attribute float t;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vP=w.xyz; vT=t; vN = transpose(inverse(mat3(modelMatrix)))*normal; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `precision highp float; varying vec3 vP,vN; varying float vT; uniform float uPx,uCell,uClosed,uPower,uOn;
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){
        vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
        vec2 g=floor(vec2((vP.x-vP.z)*.70711,(-vP.x+2.*vP.y-vP.z)*.40825)*uPx/uCell+.5);
        float n=hash(g+7.);
        float l=.6 - N.y*.28 + .1*N.x;
        l += .16*(1.-abs(vT-.5)*2.)*uClosed;
        l *= .35 + .65*uPower*uOn;
        float K=5.; l=floor(l*K+mix(.5,n,.85))/K;
        vec3 a=vec3(.70,.36,.13), b=vec3(.96,.71,.33), c=vec3(1.,.93,.72);
        vec3 col = l<.5 ? mix(a,b,l*2.) : mix(b,c,l*2.-1.);
        gl_FragColor=vec4(col,1.);
      }`,
  });
}

const depthMat = new THREE.MeshBasicMaterial({
  side: THREE.DoubleSide,
  colorWrite: false,
});
export function depthTarget(size: number) {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: true,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  return rt;
}
export function renderDepth(renderer: THREE.WebGLRenderer, root: THREE.Scene, rt: THREE.WebGLRenderTarget, dir: THREE.Vector3, centre: THREE.Vector3, ext: number, matrixOut: THREE.Matrix4) {
  const cam = new THREE.OrthographicCamera(-ext, ext, ext, -ext, 0.1, 60);
  cam.position.copy(centre).addScaledVector(dir, 30);
  cam.lookAt(centre);
  cam.updateMatrixWorld();
  const scene = root.isScene ? root : null;
  if (!scene) throw new Error("renderDepth expects a scene");
  const prev = scene.overrideMaterial;
  scene.overrideMaterial = depthMat;
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = prev;
  matrixOut.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
}

// Contact shadows for floor and wall: a blurred proximity map, baked once.
const proxMat = new THREE.ShaderMaterial({
  uniforms: { uWall: { value: 0 }, uBase: { value: 0 } },
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendEquation: THREE.MaxEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  depthTest: false,
  depthWrite: false,
  vertexShader: `varying vec3 vP; void main(){ mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
    m=m*instanceMatrix;
    #endif
    vec4 w=m*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vP; uniform float uWall,uBase; void main(){ float h=mix(vP.y-uBase,vP.x,uWall); gl_FragColor=vec4(vec3(exp(-max(h,0.)*1.7)),1.); }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const quadScene = new THREE.Scene().add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blurMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
  depthTest: false,
  vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ float s=0.,w=0.; for(int i=-10;i<=10;i++){ float f=float(i)/10.; float k=exp(-f*f*3.); s+=texture2D(t,v+d*f).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`,
});
quad.material = blurMat;
export function bakeContact(renderer: THREE.WebGLRenderer, scene: THREE.Scene, axis: "x" | "y", base: number) {
  const w = axis === "y" ? 288 : 896,
    h = axis === "y" ? 896 : 320;
  const mk = () => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const a = mk(),
    b = mk();
  let cam;
  if (axis === "y") {
    // u = x/9, v = (z+14)/28
    cam = new THREE.OrthographicCamera(0, 9, 28, 0, 0, 12);
    cam.matrixAutoUpdate = false;
    cam.matrix
      .makeBasis(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, -1, 0),
      )
      .setPosition(0, base - 0.5, -14);
  } else {
    // u = (z+14)/28, v = y/10
    cam = new THREE.OrthographicCamera(0, 28, 10, 0, 0, 10);
    cam.matrixAutoUpdate = false;
    cam.matrix
      .makeBasis(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-1, 0, 0),
      )
      .setPosition(-0.5, base, -14);
  }
  cam.matrixWorldNeedsUpdate = true;
  cam.updateMatrixWorld(true);
  scene.overrideMaterial = proxMat;
  proxMat.uniforms.uWall.value = axis === "y" ? 0 : 1;
  proxMat.uniforms.uBase.value = base;
  renderer.setRenderTarget(a);
  renderer.clear();
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  const r = 0.42;
  const du = axis === "y" ? r / 9 : r / 28,
    dv = axis === "y" ? r / 28 : r / 10;
  blurMat.uniforms.t.value = a.texture;
  blurMat.uniforms.d.value.set(du, 0);
  renderer.setRenderTarget(b);
  renderer.render(quadScene, quadCam);
  blurMat.uniforms.t.value = b.texture;
  blurMat.uniforms.d.value.set(0, dv);
  renderer.setRenderTarget(a);
  renderer.render(quadScene, quadCam);
  renderer.setRenderTarget(null);
  b.dispose();
  return a.texture;
}

// Jan's shadow on the inside of the paper.
export const silhouetteMaterial = new THREE.ShaderMaterial({
  uniforms: shared,
  depthFunc: THREE.GreaterDepth,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
  vertexShader: `varying vec3 vP; void main(){ mat4 m=modelMatrix;
    vec4 w=m*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `precision highp float; varying vec3 vP; uniform float uPx,uCell;
    float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec2 g=floor(vec2((vP.x-vP.z)*.70711,(-vP.x+2.*vP.y-vP.z)*.40825)*uPx/uCell+.5);
      if(hash(g+3.)>.88) discard; gl_FragColor=vec4(.50,.24,.10,1.); }`,
});

// Hidden-line pass: where a slab covers the lantern, hatching is printed on the slab itself,
// so furniture standing in front still covers it.
export const hiddenMaterial = new THREE.ShaderMaterial({
  uniforms: { ...shared, uSlab: { value: new THREE.Vector2() } },
  depthWrite: false,
  transparent: true,
  side: THREE.DoubleSide,
  stencilWrite: true,
  stencilRef: 0,
  stencilFunc: THREE.EqualStencilFunc,
  stencilZPass: THREE.IncrementStencilOp,
  stencilFuncMask: 0x7f,
  stencilWriteMask: 0x7f,
  vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `precision highp float; varying vec3 vP; uniform vec2 uSlab; uniform float uPower;
    void main(){
      float rise=uSlab.x-vP.y, t=min(rise,8.5-vP.x); // walk towards the camera until we leave the slab
      if(rise<0.||vP.y+t<uSlab.x-.9) discard;
      vec2 q=vP.xz+rise; float hole=step(abs(q.x-4.2),1.3)*step(abs(q.y),1.25);
      float R=(vP.x-vP.z)*.70711, U=(-vP.x+2.*vP.y-vP.z)*.40825;
      float h=abs(fract((R*.5+U*.866)*6.)-.5)*2., a=(1.-smoothstep(.14,.24,h))*mix(1.,uSlab.y,hole); if(a<.02) discard;
      gl_FragDepth=gl_FragCoord.z-(t*1.7320508+.03)/219.9;
      gl_FragColor=vec4(1.,.84,.52,a*.5); }`,
});

// Grain dissolve between two floors standing in the same place: a random part of the pixels gets a
// stencil bit, one floor prints where it is set and the other where it isn't.
export const grainMask = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { uMix: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    colorWrite: false,
    stencilWrite: true,
    stencilRef: 0x80,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    stencilWriteMask: 0x80,
    vertexShader: `void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `precision highp float; uniform float uMix;
    void main(){ vec3 q=fract(vec3(floor(gl_FragCoord.xy*.5).xyx)*.1031); q+=dot(q,q.yzx+33.33); if(fract((q.x+q.y)*q.z)>=uMix) discard; gl_FragColor=vec4(1.); }`,
  }),
);
grainMask.renderOrder = -10;
grainMask.frustumCulled = false;
grainMask.visible = false;
export function grainSide(mats: SceneMaterials, side: number) {
  // 0 whole, 1 where the grain has come in, -1 where it hasn't yet
  for (const m of Object.values(mats)) {
    m.stencilWrite = side !== 0;
    m.stencilRef = side > 0 ? 0x80 : 0;
    m.stencilFunc = THREE.EqualStencilFunc;
    m.stencilFuncMask = 0x80;
    m.stencilWriteMask = 0;
  }
}

export function warmUp(renderer: THREE.WebGLRenderer, lantern: THREE.Material) {
  const u = floorUniforms({
    index: 0,
    base: 0,
    amb: 0,
    sun: 0,
    sunDir: [0, 1, 0],
    sunCol: "#000",
    shade: "#000",
    win: [0, 0, 0, 0],
    pane: [1, 1],
  });
  const geo = new THREE.BufferGeometry();
  for (const [n, k] of [
    ["position", 3],
    ["normal", 3],
    ["tint", 3],
    ["fx", 3],
    ["t", 1],
  ] as const)
    geo.setAttribute(
      n,
      new THREE.Float32BufferAttribute(new Float32Array(k * 3), k),
    );
  const cam = new THREE.OrthographicCamera(),
    compile = (...objects: THREE.Object3D[]) =>
      renderer.compile(new THREE.Scene().add(...objects), cam),
    mesh = (m: THREE.Material) => new THREE.Mesh(geo, m);
  compile(
    mesh(surfaceMaterial(u)),
    new THREE.LineSegments(geo, lineMaterial(u)),
    mesh(lantern),
    mesh(silhouetteMaterial),
    mesh(hiddenMaterial),
    new THREE.Mesh(grainMask.geometry, grainMask.material),
  );
  const rt = new THREE.WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(rt);
  compile(
    mesh(depthMat),
    new THREE.LineSegments(geo, depthMat),
    mesh(proxMat),
    new THREE.Mesh(quad.geometry, blurMat),
  );
  renderer.setRenderTarget(null);
  rt.dispose();
}
