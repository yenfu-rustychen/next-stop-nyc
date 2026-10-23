/**
 * Clay NYC — the 3D view. A warm, toy-model city: the five boroughs as clay islands in a shallow sea,
 * a few hand-made landmarks and bridges, real NYC day and night, and the live subway running on its tracks.
 *
 * Everything is generated in code (no models, no textures but tiny canvas ones). Static things are
 * instanced from a small parts kit, so the whole city is a few dozen draw calls.
 * Units: 1 = 1 km. x = east, z = south, y = up.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import land from "@/data/land.json";
import { landOf } from "@/lib/land";
import { ROUTES, SHAPES, trainLatLon } from "@/lib/subway";
import type { LiveTrain } from "@/lib/feeds";

// ───────────────────────────── projection & constants ─────────────────────────────
const LAT0 = 40.72, LON0 = -73.94, KX = 84.3, KZ = 111.32;
export const toXZ = (lat: number, lon: number): [number, number] => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const TOP = 0.42; // island surface
const WATER_Y = 0;

// seeded random: the same city every load
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const C = {
  coral: 0xdb6a41, ink: 0x211d1d, cream: 0xfff8f4, yellow: 0xfcea8b, stone: 0xc5b5a7, green: 0x71806a,
  glass: 0x86a8a6, wood: 0xb48560, teal: 0x3e7c8c, leaf: [0x9cc27a, 0x8db86f, 0x728f5f], glow: 0xffc777,
};
const BOROUGH_TINT: Record<string, number> = {
  Manhattan: 0xf3e6d3, "Brooklyn & Queens": 0xeddcc2, Bronx: 0xeadfc6, "Staten Island": 0xe6dbbd, Rockaway: 0xf1e3c6,
};

// ───────────────────────────── day & night ─────────────────────────────
// minute, skyTop, horizon, sun, sunI, hemiSky, hemiGround, hemiI, night, water
type Key = [number, string, string, string, number, string, string, number, number, string];
const KEYS: Key[] = [
  [0, "1e2c58", "3f4f80", "b4c2ff", 1.15, "94a2d8", "64566a", 1.85, 1, "5a88b2"],
  [300, "26365f", "4c5688", "b8c4ff", 1.0, "96a4da", "66586c", 1.85, 1, "5c8ab4"],
  [360, "7f8fc4", "f6c3a6", "ffb48a", 1.3, "f3c6b5", "6b5a5a", 1.1, 0.55, "8fb7c4"],
  [450, "a9d1ea", "fbe6d3", "ffe2c4", 2.4, "eaf2f6", "8a7a68", 1.25, 0, "9fcfd6"],
  [720, "9fd0ec", "f4eee3", "fff1de", 2.9, "eef6fa", "8f8270", 1.35, 0, "a9d8db"],
  [960, "a6cfe6", "f8e7d2", "ffe3c0", 2.5, "f1efe8", "8a7a66", 1.25, 0, "9fcbd2"],
  [1065, "8b8fc4", "f7b98f", "ff9f6a", 1.8, "f6d2bc", "7d6660", 1.2, 0.3, "93a9bd"],
  [1140, "5a5e9e", "d99aa6", "ff9a7a", 1.3, "c0b2e0", "655868", 1.35, 0.75, "6a7cab"],
  [1260, "22325f", "445488", "c0ccff", 1.2, "98a8dc", "685a6e", 1.9, 1, "5a88b2"],
  [1440, "1e2c58", "3f4f80", "b4c2ff", 1.15, "94a2d8", "64566a", 1.85, 1, "5a88b2"],
];
function dayAt(min: number) {
  const m = ((min % 1440) + 1440) % 1440;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= m) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (m - a[0]) / (b[0] - a[0]);
  const col = (k: number) => new THREE.Color(`#${a[k]}`).lerp(new THREE.Color(`#${b[k]}`), t);
  const num = (k: number) => (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t;
  return { top: col(1), horizon: col(2), sun: col(3), sunI: num(4), hemiSky: col(5), hemiGround: col(6), hemiI: num(7), night: num(8), water: col(9) };
}

// ───────────────────────────── land ─────────────────────────────
type Ring = [number, number][]; // [lat, lon]
function decodeRings(): { name: string; rings: Ring[] }[] {
  return (land as unknown as { masses: { name: string; rings: number[][] }[] }).masses.map((m) => ({
    name: m.name,
    rings: m.rings.map((d) => {
      const out: Ring = [];
      let lat = 0, lon = 0;
      for (let i = 0; i < d.length; i += 2) {
        lat += d[i]; lon += d[i + 1];
        out.push([lat / 1e5, lon / 1e5]);
      }
      return out;
    }),
  }));
}

/** The mainland around the five boroughs (New Jersey, Westchester, Nassau) — rough, muted, just to frame the city. */
const MAINLAND: Ring[] = [
  // New Jersey: the Palisades to Bayonne and down the Arthur Kill — a strip a few km deep, then open sea
  [[40.98, -73.925], [40.95, -73.93], [40.88, -73.955], [40.85, -73.964], [40.8, -73.988], [40.76, -74.019], [40.73, -74.029], [40.71, -74.039], [40.69, -74.057], [40.665, -74.072], [40.648, -74.087], [40.645, -74.16], [40.6, -74.208], [40.55, -74.246], [40.51, -74.263], [40.47, -74.262], [40.46, -74.33], [40.62, -74.3], [40.7, -74.16], [40.8, -74.07], [40.9, -74.0], [40.98, -73.99]],
  // Westchester, just north of the Bronx
  [[40.918, -73.915], [40.99, -73.905], [40.99, -73.76], [40.95, -73.7], [40.905, -73.78], [40.9, -73.83], [40.915, -73.86]],
  // Nassau, just east of Queens
  [[40.79, -73.705], [40.83, -73.62], [40.6, -73.62], [40.6, -73.728], [40.66, -73.726], [40.73, -73.7]],
];

function shapeOf(ring: Ring, maxPts: number) {
  const step = Math.max(1, Math.ceil(ring.length / maxPts));
  const s = new THREE.Shape();
  for (let i = 0; i < ring.length; i += step) {
    const [x, z] = toXZ(ring[i][0], ring[i][1]);
    if (i === 0) s.moveTo(x, -z);
    else s.lineTo(x, -z);
  }
  s.closePath();
  return s;
}

/** A clay slab: the outline extruded with a soft rounded edge, top at `top`. */
function slab(shapes: THREE.Shape[], top: number, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, top - depth - bevel, 0);
  g.computeVertexNormals();
  return g;
}

// parks (green clay inlays) — rough outlines of the big ones
const PARKS: { name: string; ring?: Ring; center?: [number, number]; r?: [number, number] }[] = [
  { name: "Central Park", ring: [[40.7681, -73.9819], [40.7644, -73.973], [40.7969, -73.9493], [40.8006, -73.9581]] },
  { name: "Prospect Park", center: [40.6612, -73.9698], r: [0.85, 1.05] },
  { name: "Flushing Meadows", center: [40.7405, -73.8412], r: [0.75, 1.9] },
  { name: "Van Cortlandt Park", center: [40.8975, -73.8885], r: [0.9, 1.4] },
  { name: "Pelham Bay Park", center: [40.865, -73.807], r: [1.1, 1.6] },
  { name: "Forest Park", center: [40.7028, -73.856], r: [1.2, 0.6] },
  { name: "Staten Island Greenbelt", center: [40.588, -74.137], r: [1.6, 2.2] },
  { name: "Bronx Park", center: [40.857, -73.877], r: [0.6, 1.3] },
];
function parkRing(p: (typeof PARKS)[number]): Ring {
  if (p.ring) return p.ring;
  const [lat, lon] = p.center!, [rx, rz] = p.r!;
  return Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2, w = 1 + 0.08 * Math.sin(a * 3) + 0.05 * Math.cos(a * 5);
    return [lat + (Math.sin(a) * rz * w) / KZ, lon + (Math.cos(a) * rx * w) / KX] as [number, number];
  });
}
function inRingXZ(x: number, z: number, ring: [number, number][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ───────────────────────────── landmarks & bridges ─────────────────────────────
export type Landmark = { id: string; name: string; blurb: string; lat: number; lon: number };
export const LANDMARKS: Landmark[] = [
  { id: "empire", name: "Empire State Building", blurb: "The Art Deco classic on 34th St — the 86th-floor deck is open-air.", lat: 40.7484, lon: -73.9857 },
  { id: "wtc", name: "One World Trade Center", blurb: "The tallest building in the Western Hemisphere, over the 9/11 Memorial.", lat: 40.713, lon: -74.0132 },
  { id: "chrysler", name: "Chrysler Building", blurb: "The steel sunburst crown on 42nd and Lex.", lat: 40.7516, lon: -73.9755 },
  { id: "liberty", name: "Statue of Liberty", blurb: "Ferries from the Battery; book pedestal or crown tickets ahead.", lat: 40.6892, lon: -74.0445 },
  { id: "unisphere", name: "Unisphere", blurb: "The 1964 World's Fair globe in Flushing Meadows.", lat: 40.7465, lon: -73.8448 },
  { id: "yankee", name: "Yankee Stadium", blurb: "The Bronx ballpark — take the 4, B or D to 161 St.", lat: 40.8296, lon: -73.9262 },
  { id: "wheel", name: "Wonder Wheel", blurb: "Coney Island's 1920 Ferris wheel, next to the boardwalk.", lat: 40.5741, lon: -73.9785 },
];
const BRIDGES: { name: string; a: [number, number]; b: [number, number]; towers: number[]; arch: number }[] = [
  { name: "Brooklyn Bridge", a: [40.7117, -74.0011], b: [40.7006, -73.9905], towers: [0.3, 0.7], arch: 0.06 },
  { name: "Manhattan Bridge", a: [40.7139, -73.9935], b: [40.7026, -73.9878], towers: [0.32, 0.68], arch: 0.05 },
  { name: "Williamsburg Bridge", a: [40.7168, -73.9826], b: [40.7114, -73.9628], towers: [0.33, 0.67], arch: 0.05 },
  { name: "Queensboro Bridge", a: [40.7598, -73.9606], b: [40.7524, -73.9423], towers: [0.3, 0.5, 0.7], arch: 0.02 },
  { name: "Verrazzano-Narrows Bridge", a: [40.6087, -74.0337], b: [40.6005, -74.0597], towers: [0.22, 0.78], arch: 0.1 },
  { name: "RFK Bridge", a: [40.7987, -73.9283], b: [40.7835, -73.9225], towers: [0.5], arch: 0.03 },
  { name: "Throgs Neck Bridge", a: [40.8115, -73.7988], b: [40.7965, -73.7905], towers: [0.3, 0.7], arch: 0.06 },
];

// ───────────────────────────── shaders ─────────────────────────────
const skyMat = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uNight: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uNight; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = mix(uHorizon, uTop, smoothstep(-.02, .55, d.y));
        c += uSun * pow(max(dot(d, normalize(uSunDir)), 0.), 18.) * .35;
        float s = step(.9965, hash(floor(d * 180.))) * smoothstep(.05, .3, d.y) * uNight;
        c += vec3(s);
        gl_FragColor = vec4(c, 1.);
      }`,
  });

const waterMat = () =>
  new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uShallow: { value: new THREE.Color(0xa4d4da) }, uDeep: { value: new THREE.Color(0x6fa9b8) }, uTime: { value: 0 }, uNight: { value: 0 } }]),
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uShallow, uDeep; uniform float uTime, uNight; varying vec3 vW;
      void main(){
        float d = length(vW.xz);
        float w = sin(vW.x * .9 + uTime * .5) * sin(vW.z * .7 - uTime * .4) * .5 + .5;
        float w2 = sin(vW.x * 2.3 - uTime * .7 + vW.z * 1.1) * .5 + .5;
        vec3 c = mix(uShallow, uDeep, clamp(smoothstep(6., 45., d) * .85 + (w * .6 + w2 * .4) * .14, 0., 1.));
        // glints only where two drifting wave sets crest together, so they never line up into a grid
        float g1 = sin(vW.x * 5.3 + vW.z * 1.7 + uTime * 1.3) * sin(vW.z * 4.1 - vW.x * 2.2 - uTime * 1.1);
        float g2 = sin(vW.x * 1.9 - vW.z * 3.7 + uTime * .8);
        float spark = pow(max(0., g1 * g2), 14.) * .18 * (1. - uNight) * w;
        gl_FragColor = vec4(c + spark, 1.);
        #include <fog_fragment>
      }`,
  });

function windowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#c9c1b8";
  for (let y = 4; y < 64; y += 8) for (let x = 5; x < 64; x += 9) g.fillRect(x, y, 5, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // the lit-window version: only the panes glow
  const e = document.createElement("canvas");
  e.width = e.height = 64;
  const h = e.getContext("2d")!;
  h.fillStyle = "#000";
  h.fillRect(0, 0, 64, 64);
  const rnd = mulberry32(7);
  for (let y = 4; y < 64; y += 8) for (let x = 5; x < 64; x += 9) if (rnd() < 0.62) { h.fillStyle = "#fff"; h.fillRect(x, y, 5, 4); }
  const et = new THREE.CanvasTexture(e);
  et.wrapS = et.wrapT = THREE.RepeatWrapping;
  return { map: t, glow: et };
}

// ───────────────────────────── the scene ─────────────────────────────
export type Pick = { kind: "train"; train: LiveTrain } | { kind: "landmark"; landmark: Landmark } | { kind: "borough"; name: string } | null;
export type CityOptions = { mobile: boolean; reducedMotion: boolean; onPick: (p: Pick) => void; onReady?: () => void };

export const BOROUGHS: { id: string; name: string; lat: number; lon: number; dist: number }[] = [
  { id: "manhattan", name: "Manhattan", lat: 40.765, lon: -73.975, dist: 15 },
  { id: "brooklyn", name: "Brooklyn", lat: 40.655, lon: -73.95, dist: 20 },
  { id: "queens", name: "Queens", lat: 40.72, lon: -73.83, dist: 22 },
  { id: "bronx", name: "The Bronx", lat: 40.845, lon: -73.88, dist: 18 },
  { id: "staten", name: "Staten Island", lat: 40.585, lon: -74.15, dist: 20 },
];

export class City3D {
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private sky!: THREE.ShaderMaterial;
  private water!: THREE.ShaderMaterial;
  private sun = new THREE.DirectionalLight(0xfff1de, 2.8);
  private hemi = new THREE.HemisphereLight(0xeef6fa, 0x8f8270, 1.3);
  private fill = new THREE.DirectionalLight(0xbfd6ff, 0.35);
  private glowMats: THREE.MeshStandardMaterial[] = [];
  private trainMesh!: THREE.InstancedMesh;
  private trains: LiveTrain[] = [];
  private shown: LiveTrain[] = [];
  private landMeshes: { mesh: THREE.Mesh; name: string }[] = [];
  private landmarkGroups: { group: THREE.Object3D; lm: Landmark }[] = [];
  private clouds: THREE.Group[] = [];
  private clock = new THREE.Clock();
  private raf = 0;
  private fly: { t0: number; dur: number; fromP: THREE.Vector3; toP: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3 } | null = null;
  private timeOverride: number | null = null;
  private lastTrainUpdate = 0;
  private lastFrame = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private down = { x: 0, y: 0 };

  constructor(private el: HTMLElement, private opts: CityOptions) {
    const w = el.clientWidth, h = el.clientHeight;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, opts.mobile ? 1.4 : 1.75));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.setSize(w, h);
    Object.assign(this.labels.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none" });
    el.appendChild(this.labels.domElement);

    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.3, 320);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.07, minDistance: 3, maxDistance: 95, minPolarAngle: (20 * Math.PI) / 180, maxPolarAngle: (72 * Math.PI) / 180, screenSpacePanning: false });
    this.controls.addEventListener("start", () => (this.fly = null));
    this.home(false);

    this.build();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.renderer.domElement.addEventListener("pointerdown", this.onDown);
    this.renderer.domElement.addEventListener("pointerup", this.onUp);
    this.loop();
    opts.onReady?.();
  }

  // ── building ──
  private build() {
    const rnd = mulberry32(42);
    const { scene } = this;
    scene.fog = new THREE.Fog(0xf4eee3, 48, 165);

    // sky + water
    this.sky = skyMat();
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(170, 32, 16), this.sky));
    this.water = waterMat();
    const water = new THREE.Mesh(new THREE.CircleGeometry(165, 64).rotateX(-Math.PI / 2), this.water);
    water.position.y = WATER_Y;
    scene.add(water);

    // lights — only the sun casts shadows
    scene.add(this.hemi, this.fill);
    this.fill.position.set(-20, 15, -10);
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(this.opts.mobile ? 1024 : 2048, this.opts.mobile ? 1024 : 2048);
    Object.assign(s.shadow.camera, { left: -26, right: 26, top: 28, bottom: -28, near: 1, far: 110 });
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.045;
    s.shadow.radius = 3;
    scene.add(s, s.target);

    // islands
    const masses = decodeRings();
    const clay = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    const projRings: [number, number][][] = [];
    for (const m of masses) {
      const shapes = m.rings.filter((r) => r.length > 12).map((r) => shapeOf(r, 520));
      const mesh = new THREE.Mesh(slab(shapes, TOP, 0.3, 0.1), clay(BOROUGH_TINT[m.name] ?? 0xeee0c8));
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
      this.landMeshes.push({ mesh, name: m.name });
      for (const r of m.rings) projRings.push(r.map(([la, lo]) => toXZ(la, lo)));
    }
    // a little island for the Statue
    const lib = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.4, 6), clay(0xe9dcc4));
    const [lx, lz] = toXZ(40.6892, -74.0445);
    lib.position.set(lx, TOP - 0.2, lz);
    lib.receiveShadow = true;
    scene.add(lib);
    // the mainland, muted
    const main = new THREE.Mesh(slab(MAINLAND.map((r) => shapeOf(r, 80)), TOP - 0.16, 0.22, 0.12), clay(0xcfd6b4));
    main.receiveShadow = true;
    scene.add(main);

    // parks
    const parkRings = PARKS.map((p) => parkRing(p).map(([la, lo]) => toXZ(la, lo)));
    const parkGeo = mergeGeometries(PARKS.map((p) => {
      const g = new THREE.ShapeGeometry(shapeOf(parkRing(p), 60));
      g.rotateX(-Math.PI / 2);
      return g;
    }));
    const parks = new THREE.Mesh(parkGeo, new THREE.MeshStandardMaterial({ color: 0x9cc27a, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
    parks.position.y = TOP + 0.004;
    parks.receiveShadow = true;
    scene.add(parks);

    // subway: every line as a colored clay tube along its real track
    const lineGeos: THREE.BufferGeometry[] = [];
    const nearLine = new Set<string>(); // grid cells the tracks pass through — kept clear of buildings
    const cell = (x: number, z: number) => `${Math.round(x / 0.16)},${Math.round(z / 0.16)}`;
    for (const r of ROUTES) {
      const shape = SHAPES[r.id];
      if (!shape || shape.length < 2 || r.id === "FERRY") continue;
      const pts: THREE.Vector3[] = [];
      for (const [la, lo] of shape) {
        const [x, z] = toXZ(la, lo);
        const p = new THREE.Vector3(x, TOP + 0.05, z);
        if (!pts.length || pts[pts.length - 1].distanceTo(p) > 0.03) pts.push(p);
        nearLine.add(cell(x, z));
      }
      if (pts.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.1);
      const g = new THREE.TubeGeometry(curve, Math.min(900, pts.length * 3), 0.032, 5, false);
      const col = new THREE.Color(r.color || "#808183");
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      lineGeos.push(g);
    }
    const lines = new THREE.Mesh(mergeGeometries(lineGeos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    scene.add(lines);

    // buildings: towers where the city is dense, little houses with roofs elsewhere
    const { map: winMap, glow: winGlow } = windowTexture();
    const towerMat = new THREE.MeshStandardMaterial({ map: winMap, emissiveMap: winGlow, emissive: new THREE.Color(C.glow), emissiveIntensity: 0, roughness: 0.78 });
    const houseMat = new THREE.MeshStandardMaterial({ map: winMap, emissiveMap: winGlow, emissive: new THREE.Color(C.glow), emissiveIntensity: 0, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    this.glowMats.push(towerMat, houseMat);
    const PEAKS: [number, number, number, number][] = [
      [40.754, -73.984, 1.5, 1.0], [40.708, -74.01, 0.9, 1.05], [40.693, -73.987, 0.75, 0.42], [40.747, -73.944, 0.6, 0.42],
      [40.763, -73.97, 2.2, 0.55], [40.8, -73.955, 2.5, 0.22], [40.818, -73.917, 0.8, 0.15], [40.702, -73.79, 0.6, 0.12],
    ];
    const density = (la: number, lo: number) => {
      let d = 0;
      for (const [pl, po, sig, h] of PEAKS) {
        const dx = (lo - po) * KX, dz = (la - pl) * KZ;
        d = Math.max(d, h * Math.exp(-(dx * dx + dz * dz) / (2 * sig * sig)));
      }
      return d;
    };
    const step = this.opts.mobile ? 0.36 : 0.3;
    const LM_XZ = LANDMARKS.map((l) => toXZ(l.lat, l.lon));
    const towers: THREE.Matrix4[] = [], towerCol: THREE.Color[] = [];
    const houses: THREE.Matrix4[] = [], roofs: THREE.Matrix4[] = [], roofCol: THREE.Color[] = [], houseCol: THREE.Color[] = [];
    const trees: THREE.Matrix4[] = [], treeCol: THREE.Color[] = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const TOWER_COLORS = [0xf2e8da, 0xe9dccb, 0xd9cbbb, 0xc5b5a7, 0xb9cfcc, 0xf0d9c4, 0xe7c8b4];
    const HOUSE_COLORS = [0xf4ebdd, 0xf2e2cc, 0xe8d8c4, 0xf6efe4];
    const ROOF_COLORS = [C.coral, 0xc85f3c, 0xa34e34, 0x8f6e5a, 0x6f7fb5];
    const isLand = (la: number, lo: number) => landOf(la, lo) >= 0;
    const latMin = 40.49, latMax = 40.92, lonMin = -74.26, lonMax = -73.69;
    for (let la = latMin; la < latMax; la += step / KZ) {
      for (let lo = lonMin; lo < lonMax; lo += step / KX) {
        const jl = la + ((rnd() - 0.5) * step * 0.5) / KZ, jo = lo + ((rnd() - 0.5) * step * 0.5) / KX;
        const off = 0.22;
        if (!isLand(jl, jo) || !isLand(jl + off / KZ, jo) || !isLand(jl - off / KZ, jo) || !isLand(jl, jo + off / KX) || !isLand(jl, jo - off / KX)) continue;
        const [x, z] = toXZ(jl, jo);
        if (nearLine.has(cell(x, z))) continue;
        const inPark = parkRings.some((r) => inRingXZ(x, z, r));
        if (inPark) {
          for (let k = 0; k < 3; k++) {
            const s = 0.06 + rnd() * 0.05;
            m4.compose(new THREE.Vector3(x + (rnd() - 0.5) * step, TOP + s * 0.9, z + (rnd() - 0.5) * step), q.setFromAxisAngle(up, rnd() * 6), new THREE.Vector3(s, s * 1.2, s));
            trees.push(m4.clone());
            treeCol.push(new THREE.Color(C.leaf[k % 3]));
          }
          continue;
        }
        const d = density(jl, jo);
        const manhattan = landOf(jl, jo) === masses.findIndex((m) => m.name === "Manhattan");
        if (d > 0.18 || (manhattan && rnd() < 0.85)) {
          // landmarks get a little breathing room and stay the tallest things around
          if (LM_XZ.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 0.3)) continue;
          const h = 0.1 + d * (0.3 + rnd() * 0.85) + (manhattan ? 0.05 + rnd() * 0.1 : 0);
          const fw = 0.14 + rnd() * 0.1, fd = 0.14 + rnd() * 0.1;
          m4.compose(new THREE.Vector3(x, TOP + h / 2, z), q.setFromAxisAngle(up, (rnd() - 0.5) * 0.15 - 0.5), new THREE.Vector3(fw, h, fd));
          towers.push(m4.clone());
          towerCol.push(new THREE.Color(TOWER_COLORS[Math.floor(rnd() * TOWER_COLORS.length)]));
        } else if (rnd() < 0.55) {
          const fw = 0.09 + rnd() * 0.05, h = 0.06 + rnd() * 0.04;
          const rot = q.setFromAxisAngle(up, (rnd() - 0.5) * 0.4 - 0.5).clone();
          m4.compose(new THREE.Vector3(x, TOP + h / 2, z), rot, new THREE.Vector3(fw, h, fw * 1.2));
          houses.push(m4.clone());
          houseCol.push(new THREE.Color(HOUSE_COLORS[Math.floor(rnd() * HOUSE_COLORS.length)]));
          const rr = new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 4).premultiply(rot);
          m4.compose(new THREE.Vector3(x, TOP + h + 0.022, z), rr, new THREE.Vector3(fw * 0.82, 0.045, fw * 0.95));
          roofs.push(m4.clone());
          roofCol.push(new THREE.Color(ROOF_COLORS[Math.floor(rnd() * ROOF_COLORS.length)]));
        } else if (rnd() < 0.5) {
          const s = 0.05 + rnd() * 0.035;
          m4.compose(new THREE.Vector3(x, TOP + s, z), q.setFromAxisAngle(up, rnd() * 6), new THREE.Vector3(s, s * 1.25, s));
          trees.push(m4.clone());
          treeCol.push(new THREE.Color(C.leaf[Math.floor(rnd() * 3)]));
        }
      }
    }
    // the mainland gets a light scatter of trees and a few low houses so it reads as land, not a slab
    const mainRings = MAINLAND.map((r) => r.map(([la, lo]) => toXZ(la, lo)));
    for (const ring of mainRings) {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.55)
        for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.55) {
          const jx = x + (rnd() - 0.5) * 0.4, jz = z + (rnd() - 0.5) * 0.4;
          if (!inRingXZ(jx, jz, ring) || rnd() > 0.45) continue;
          const sz = 0.07 + rnd() * 0.06;
          m4.compose(new THREE.Vector3(jx, TOP - 0.16 + sz, jz), q.setFromAxisAngle(up, rnd() * 6), new THREE.Vector3(sz, sz * 1.25, sz));
          trees.push(m4.clone());
          treeCol.push(new THREE.Color(C.leaf[Math.floor(rnd() * 3)]).multiplyScalar(0.92));
        }
    }
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], cols: THREE.Color[], shadow = true) => {
      const im = new THREE.InstancedMesh(geo, mat, ms.length);
      ms.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, cols[i]);
      });
      im.castShadow = shadow;
      im.receiveShadow = true;
      scene.add(im);
      return im;
    };
    inst(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), towerMat, towers, towerCol);
    inst(new RoundedBoxGeometry(1, 1, 1, 1, 0.1), houseMat, houses, houseCol);
    inst(new THREE.ConeGeometry(0.71, 1, 4), roofMat, roofs, roofCol);
    inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), trees, treeCol);

    this.buildBridges(clay);
    this.buildLandmarks(clay);
    this.buildClouds(rnd);
    this.buildLabels();

    // live trains: one instanced mesh, recolored by line
    const tg = new RoundedBoxGeometry(0.34, 0.085, 0.1, 2, 0.035);
    this.trainMesh = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: new THREE.Color(0x000000) }), 600);
    this.trainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trainMesh.count = 0;
    this.trainMesh.castShadow = true;
    scene.add(this.trainMesh);
  }

  private buildBridges(clay: (c: number) => THREE.MeshStandardMaterial) {
    const deck: THREE.BufferGeometry[] = [], tower: THREE.BufferGeometry[] = [], cable: THREE.BufferGeometry[] = [];
    for (const b of BRIDGES) {
      const [ax, az] = toXZ(...b.a), [bx, bz] = toXZ(...b.b);
      const A = new THREE.Vector3(ax, TOP + 0.08, az), B = new THREE.Vector3(bx, TOP + 0.08, bz);
      const len = A.distanceTo(B), ang = Math.atan2(bz - az, bx - ax);
      const N = 12;
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, tm = (t0 + t1) / 2;
        const g = new THREE.BoxGeometry((len / N) * 1.04, 0.035, 0.09);
        g.rotateZ(-Math.atan2((Math.sin(t1 * Math.PI) - Math.sin(t0 * Math.PI)) * b.arch, len / N));
        g.rotateY(-ang);
        const p = A.clone().lerp(B, tm);
        g.translate(p.x, p.y + Math.sin(tm * Math.PI) * b.arch, p.z);
        deck.push(g);
      }
      const tops: THREE.Vector3[] = [];
      for (const t of b.towers) {
        const p = A.clone().lerp(B, t);
        const h = 0.38 + b.arch;
        const g = new THREE.BoxGeometry(0.05, h, 0.12);
        g.rotateY(-ang);
        g.translate(p.x, p.y + h / 2, p.z);
        tower.push(g);
        tops.push(new THREE.Vector3(p.x, p.y + h, p.z));
      }
      // suspension cables: anchor → towers → anchor, sagging between
      const path = [A.clone(), ...tops, B.clone()];
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < path.length - 1; i++)
        for (let k = 0; k <= 8; k++) {
          const t = k / 8, p = path[i].clone().lerp(path[i + 1], t);
          p.y -= Math.sin(t * Math.PI) * 0.12;
          pts.push(p);
        }
      cable.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.008, 4, false));
    }
    const add = (gs: THREE.BufferGeometry[], c: number) => {
      const m = new THREE.Mesh(mergeGeometries(gs.map((g) => g.toNonIndexed())), clay(c));
      m.castShadow = true;
      this.scene.add(m);
    };
    add(deck, 0xc9b7a4);
    add(tower, 0xb39a85);
    add(cable, 0x8a7a6c);
  }

  private buildLandmarks(clay: (c: number) => THREE.MeshStandardMaterial) {
    const glow = new THREE.MeshStandardMaterial({ color: C.glow, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.4 });
    this.glowMats.push(glow);
    const mk = (lm: Landmark, parts: [THREE.BufferGeometry, THREE.Material, number, number, number][]) => {
      const g = new THREE.Group();
      for (const [geo, mat, x, y, z] of parts) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
      const [x, z] = toXZ(lm.lat, lm.lon);
      g.position.set(x, TOP, z);
      this.scene.add(g);
      this.landmarkGroups.push({ group: g, lm });
      return g;
    };
    const rb = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);
    const by = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
    const cream = clay(0xefe3cf), glass = clay(C.glass), steel = clay(0xb8b4ad), coral = clay(C.coral), copper = clay(0x6fae96), field = clay(0x8db86f);
    mk(by.empire, [
      [rb(0.34, 0.5, 0.3), cream, 0, 0.25, 0], [rb(0.26, 0.85, 0.22), cream, 0, 0.92, 0], [rb(0.18, 0.4, 0.15), cream, 0, 1.55, 0],
      [rb(0.11, 0.16, 0.1), glow, 0, 1.82, 0], [new THREE.CylinderGeometry(0.008, 0.02, 0.38, 8), steel, 0, 2.08, 0],
    ]);
    const wtc = new THREE.CylinderGeometry(0.045, 0.2, 2.3, 4, 1);
    wtc.rotateY(Math.PI / 4);
    mk(by.wtc, [[rb(0.3, 0.12, 0.3), cream, 0, 0.06, 0], [wtc, glass, 0, 1.27, 0], [new THREE.CylinderGeometry(0.006, 0.012, 0.45, 6), steel, 0, 2.65, 0]]);
    mk(by.chrysler, [
      [rb(0.2, 1.05, 0.2), cream, 0, 0.52, 0], [new THREE.CylinderGeometry(0.03, 0.11, 0.32, 8, 3), steel, 0, 1.2, 0],
      [new THREE.CylinderGeometry(0.003, 0.03, 0.25, 6), steel, 0, 1.48, 0],
    ]);
    mk(by.liberty, [
      [rb(0.16, 0.16, 0.16), clay(0xd8ccb8), 0, 0.08 - 0.02, 0], [new THREE.CylinderGeometry(0.035, 0.07, 0.3, 10), copper, 0, 0.31, 0],
      [new THREE.SphereGeometry(0.04, 12, 10), copper, 0, 0.5, 0], [new THREE.ConeGeometry(0.05, 0.04, 7), copper, 0, 0.55, 0],
      [new THREE.CylinderGeometry(0.011, 0.011, 0.15, 6), copper, 0.04, 0.6, 0], [new THREE.SphereGeometry(0.025, 10, 8), glow, 0.04, 0.69, 0],
    ]);
    const globe = new THREE.SphereGeometry(0.28, 12, 8);
    mk(by.unisphere, [
      [new THREE.CylinderGeometry(0.03, 0.05, 0.12, 8), steel, 0, 0.06, 0], [new THREE.TorusGeometry(0.3, 0.012, 6, 32), steel, 0, 0.42, 0],
      [globe, new THREE.MeshStandardMaterial({ color: 0xb8b4ad, wireframe: true }), 0, 0.42, 0],
      [new THREE.CylinderGeometry(0.42, 0.42, 0.015, 24), clay(0xa4d4da), 0, 0.01, 0],
    ]);
    const stand = new THREE.TorusGeometry(0.26, 0.07, 8, 28);
    stand.rotateX(Math.PI / 2);
    stand.scale(1, 1, 0.85);
    mk(by.yankee, [[stand, clay(0xe8e2d8), 0, 0.08, 0], [new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), field, 0, 0.02, 0]]);
    const wheel = new THREE.TorusGeometry(0.28, 0.018, 6, 32);
    const spokes = new THREE.TorusGeometry(0.2, 0.006, 4, 8);
    mk(by.wheel, [
      [wheel, coral, 0, 0.36, 0], [spokes, clay(C.cream), 0, 0.36, 0], [rb(0.05, 0.36, 0.05), clay(C.cream), -0.12, 0.18, 0], [rb(0.05, 0.36, 0.05), clay(C.cream), 0.12, 0.18, 0],
      [new THREE.CylinderGeometry(0.02, 0.04, 0.95, 6), coral, -0.7, 0.47, 0.05], [new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), coral, -0.7, 0.96, 0.05],
    ]);
  }

  private buildClouds(rnd: () => number) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
    const ball = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const n = 4 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(ball, mat);
        const s = 0.6 + rnd() * 0.9;
        m.scale.set(s * 1.4, s * 0.8, s);
        m.position.set(k * 0.9 - n * 0.45, rnd() * 0.4, (rnd() - 0.5) * 0.8);
        g.add(m);
      }
      g.position.set(-45 + rnd() * 90, 9 + rnd() * 5, -40 + rnd() * 70);
      this.scene.add(g);
      this.clouds.push(g);
    }
  }

  private buildLabels() {
    for (const b of BOROUGHS) {
      const div = document.createElement("button");
      div.className = "city-pill";
      div.textContent = b.name;
      div.onclick = () => this.flyToBorough(b.id);
      const o = new CSS2DObject(div);
      const [x, z] = toXZ(b.lat, b.lon);
      o.position.set(x, TOP + 0.9, z);
      this.scene.add(o);
    }
    for (const lm of LANDMARKS) {
      const div = document.createElement("button");
      div.className = "city-pill small";
      div.textContent = lm.name;
      div.onclick = () => {
        this.flyToLandmark(lm.id);
        this.opts.onPick({ kind: "landmark", landmark: lm });
      };
      const o = new CSS2DObject(div);
      const [x, z] = toXZ(lm.lat, lm.lon);
      o.position.set(x, TOP + (lm.id === "wtc" || lm.id === "empire" ? 2.9 : 1.2), z);
      o.userData.near = true;
      this.scene.add(o);
    }
  }

  // ── camera ──
  /** The whole city from the southeast, a little above — farther back on tall phones. */
  home(animate = true) {
    const aspect = this.el.clientWidth / Math.max(1, this.el.clientHeight);
    const dist = aspect > 1.3 ? 40 : aspect > 0.8 ? 50 : 62;
    const [hx, hz] = toXZ(40.725, -73.965);
    const target = new THREE.Vector3(hx, 0, hz);
    const pos = target.clone().add(new THREE.Vector3(0.24, 0.42, 0.87).normalize().multiplyScalar(dist));
    this.flyTo(pos, target, animate);
  }
  flyToBorough(id: string) {
    const b = BOROUGHS.find((x) => x.id === id);
    if (!b) return;
    const [x, z] = toXZ(b.lat, b.lon);
    const t = new THREE.Vector3(x, TOP, z);
    this.flyTo(t.clone().add(new THREE.Vector3(0.3, 0.5, 0.81).normalize().multiplyScalar(b.dist)), t);
  }
  flyToLandmark(id: string) {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    const [x, z] = toXZ(lm.lat, lm.lon);
    const t = new THREE.Vector3(x, TOP + 0.5, z);
    this.flyTo(t.clone().add(new THREE.Vector3(2.4, 3.2, 5.0)), t);
  }
  flyToPoint(lat: number, lon: number, dist = 4) {
    const [x, z] = toXZ(lat, lon);
    const t = new THREE.Vector3(x, TOP, z);
    this.flyTo(t.clone().add(new THREE.Vector3(0.35, 0.55, 0.76).normalize().multiplyScalar(dist)), t);
  }
  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, animate = true) {
    if (!animate || this.opts.reducedMotion) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.fly = { t0: performance.now(), dur: 900, fromP: this.camera.position.clone(), toP: pos, fromT: this.controls.target.clone(), toT: target };
  }

  // ── live data ──
  setTrains(trains: LiveTrain[]) {
    this.trains = trains;
    this.lastTrainUpdate = 0;
  }
  /** null = follow the real NYC clock */
  setTime(min: number | null) {
    this.timeOverride = min;
  }
  get trainCount() {
    return this.shown.length;
  }

  private updateTrains(nowSec: number) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const colorOf = new Map(ROUTES.map((r) => [r.id, new THREE.Color(r.color || "#808183")]));
    let n = 0;
    this.shown = [];
    for (const t of this.trains) {
      if (n >= 600) break;
      const a = trainLatLon(t, nowSec), b = trainLatLon(t, nowSec + 12);
      if (!a) continue;
      const [x, z] = toXZ(a[0], a[1]);
      const [x2, z2] = b ? toXZ(b[0], b[1]) : [x + 0.001, z];
      const ang = Math.atan2(z2 - z, x2 - x);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang);
      m4.compose(p.set(x, TOP + 0.11, z), q, s);
      this.trainMesh.setMatrixAt(n, m4);
      this.trainMesh.setColorAt(n, colorOf.get(t.route) ?? new THREE.Color(0x808183));
      this.shown.push(t);
      n++;
    }
    this.trainMesh.count = n;
    this.trainMesh.instanceMatrix.needsUpdate = true;
    if (this.trainMesh.instanceColor) this.trainMesh.instanceColor.needsUpdate = true;
  }

  // ── time of day ──
  private nycMinutes() {
    if (this.timeOverride != null) return this.timeOverride;
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
    const h = +(parts.find((x) => x.type === "hour")?.value ?? 12) % 24, m = +(parts.find((x) => x.type === "minute")?.value ?? 0);
    return h * 60 + m;
  }
  private applyTime(min: number) {
    const k = dayAt(min);
    this.sky.uniforms.uTop.value.copy(k.top);
    this.sky.uniforms.uHorizon.value.copy(k.horizon);
    this.sky.uniforms.uSun.value.copy(k.sun);
    this.sky.uniforms.uNight.value = k.night;
    (this.scene.fog as THREE.Fog).color.copy(k.horizon);
    this.hemi.color.copy(k.hemiSky);
    this.hemi.groundColor.copy(k.hemiGround);
    this.hemi.intensity = k.hemiI;
    this.sun.color.copy(k.sun);
    this.sun.intensity = k.sunI;
    this.water.uniforms.uNight.value = k.night;
    this.water.uniforms.uShallow.value.copy(k.water).lerp(new THREE.Color(0xa4d4da), 0.35);
    this.water.uniforms.uDeep.value.copy(k.water).multiplyScalar(0.82);
    for (const m of this.glowMats) m.emissiveIntensity = (m.color.getHex() === C.glow ? 0.4 : 0) + k.night * 1.6;
    // the sun: east in the morning, west in the evening, always on the camera's side
    const tm = Math.round(min / 10) * 10;
    const t = Math.min(1, Math.max(0, (tm - 360) / 720));
    const az = Math.PI * (0.15 + 0.7 * t), el = 0.35 + Math.sin(t * Math.PI) * 0.75;
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), 0.55 * Math.cos(el) + 0.35).normalize();
    this.sky.uniforms.uSunDir.value.copy(dir);
    const center = this.controls.target;
    this.sun.position.copy(center).addScaledVector(dir, 45);
    this.sun.target.position.copy(center);
    return k.night;
  }

  // ── picking ──
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY };
  };
  private onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const tHit = ray.intersectObject(this.trainMesh)[0];
    if (tHit?.instanceId != null && this.shown[tHit.instanceId]) {
      this.opts.onPick({ kind: "train", train: this.shown[tHit.instanceId] });
      return;
    }
    const lmHit = ray.intersectObjects(this.landmarkGroups.map((l) => l.group), true)[0];
    if (lmHit) {
      const lm = this.landmarkGroups.find((l) => l.group === lmHit.object.parent)?.lm;
      if (lm) {
        this.flyToLandmark(lm.id);
        this.opts.onPick({ kind: "landmark", landmark: lm });
        return;
      }
    }
    this.opts.onPick(null);
  };

  // ── loop ──
  private resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    // phones: ~30 fps is plenty for a model city
    if (this.opts.mobile && now - this.lastFrame < 32) return;
    this.lastFrame = now;
    if (document.hidden) return;
    const dt = Math.min(0.08, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    if (this.fly) {
      const k = Math.min(1, (now - this.fly.t0) / this.fly.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(this.fly.fromP, this.fly.toP, e);
      this.controls.target.lerpVectors(this.fly.fromT, this.fly.toT, e);
      if (k >= 1) this.fly = null;
    }
    this.controls.update();
    // keep the camera over the city
    const tg = this.controls.target;
    if (tg.length() > 30) tg.setLength(30);
    if (!this.opts.reducedMotion) {
      this.water.uniforms.uTime.value = t;
      for (const c of this.clouds) {
        c.position.x += dt * 0.35;
        if (c.position.x > 55) c.position.x = -55;
      }
    }
    this.applyTime(this.nycMinutes());
    if (now - this.lastTrainUpdate > 300) {
      this.lastTrainUpdate = now;
      this.updateTrains(Date.now() / 1000);
    }
    // landmark names only up close
    const dist = this.camera.position.distanceTo(tg);
    this.scene.traverse((o) => {
      if (o instanceof CSS2DObject && o.userData.near) o.visible = dist < 22;
    });
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener("pointerdown", this.onDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onUp);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
    this.el.innerHTML = "";
  }
}
