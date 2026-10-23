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
import { Kit } from "@/lib/city3d-kit";
import { SCENES, buildScenes, house, tree, type Scene } from "@/lib/city3d-scenes";
import { Life } from "@/lib/city3d-life";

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
export type Landmark = Scene;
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
  private pickTargets: THREE.Mesh[] = [];
  private spinners: { obj: THREE.Object3D; axis: "x" | "y" | "z"; speed: number }[] = [];
  private life!: Life;
  private winMat = new THREE.MeshBasicMaterial({ color: 0xa9c3c4, toneMapped: false });
  private clouds: THREE.Group[] = [];
  private clock = new THREE.Clock();
  private raf = 0;
  private fly: { t0: number; dur: number; fromP: THREE.Vector3; toP: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3 } | null = null;
  private timeOverride: number | null = null;
  private lastTrainUpdate = 0;
  private lastFrame = 0;
  private lastDeclutter = 0;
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
        const p = new THREE.Vector3(x, TOP + 0.016, z);
        if (!pts.length || pts[pts.length - 1].distanceTo(p) > 0.03) pts.push(p);
        nearLine.add(cell(x, z));
      }
      if (pts.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.1);
      const g = new THREE.TubeGeometry(curve, Math.min(900, pts.length * 3), 0.014, 4, false);
      const col = new THREE.Color(r.color || "#808183");
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      lineGeos.push(g);
    }
    const lines = new THREE.Mesh(mergeGeometries(lineGeos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    scene.add(lines);

    // the in-between city stays quiet so the scenes stand out: a low Manhattan skyline,
    // little house clusters and trees elsewhere, nothing near a scene
    const kit = new Kit();
    const PEAKS: [number, number, number, number][] = [
      [40.754, -73.984, 1.5, 1.0], [40.708, -74.01, 0.9, 1.0], [40.693, -73.987, 0.75, 0.4], [40.747, -73.944, 0.6, 0.4], [40.763, -73.97, 2.2, 0.5], [40.8, -73.955, 2.5, 0.2],
    ];
    const density = (la: number, lo: number) => {
      let d = 0;
      for (const [pl, po, sig, h] of PEAKS) {
        const dx = (lo - po) * KX, dz = (la - pl) * KZ;
        d = Math.max(d, h * Math.exp(-(dx * dx + dz * dz) / (2 * sig * sig)));
      }
      return d;
    };
    const SCENE_XZ = SCENES.map((sc) => [...toXZ(sc.lat, sc.lon), sc.radius + 0.32] as const);
    const nearScene = (x: number, z: number) => SCENE_XZ.some(([sx, sz, r]) => Math.hypot(sx - x, sz - z) < r);
    const manhattanIdx = masses.findIndex((m) => m.name === "Manhattan");
    const TOWER_COLORS = [0xf2e8da, 0xe9dccb, 0xd9cbbb, 0xc5b5a7, 0xb9cfcc, 0xf0d9c4, 0xe7c8b4];
    const ROOFS = [C.coral, 0xc85f3c, 0xa34e34, 0x8f6e5a, 0x6f7fb5];
    const step = this.opts.mobile ? 0.5 : 0.42;
    const isLand = (la: number, lo: number) => landOf(la, lo) >= 0;
    for (let la = 40.49; la < 40.92; la += step / KZ) {
      for (let lo = -74.26; lo < -73.69; lo += step / KX) {
        const jl = la + ((rnd() - 0.5) * step * 0.5) / KZ, jo = lo + ((rnd() - 0.5) * step * 0.5) / KX;
        const off = 0.2;
        if (!isLand(jl, jo) || !isLand(jl + off / KZ, jo) || !isLand(jl - off / KZ, jo) || !isLand(jl, jo + off / KX) || !isLand(jl, jo - off / KX)) continue;
        const [x, z] = toXZ(jl, jo);
        if (nearLine.has(cell(x, z)) || nearScene(x, z)) continue;
        const f = kit.frame(x, TOP, z, -0.5);
        if (parkRings.some((r) => inRingXZ(x, z, r))) {
          tree(f, -0.08, 0.05, 0.13, C.leaf[0]);
          tree(f, 0.09, -0.06, 0.11, C.leaf[2]);
          continue;
        }
        if (landOf(jl, jo) === manhattanIdx) {
          if (rnd() > 0.75) continue;
          const d = density(jl, jo), h = 0.12 + d * (0.25 + rnd() * 0.5) + rnd() * 0.06, w = 0.13 + rnd() * 0.06;
          f.put("rbox", [0, h / 2, 0], [w, h, w], TOWER_COLORS[Math.floor(rnd() * TOWER_COLORS.length)]);
          f.put("win", [0, h * 0.55, w / 2 + 0.002], [w * 0.62, h * 0.7, 0.004], 0xffffff);
          f.put("win", [w / 2 + 0.002, h * 0.55, 0], [0.004, h * 0.7, w * 0.62], 0xffffff);
          continue;
        }
        const r = rnd();
        if (r < 0.14) {
          const n = 2 + Math.floor(rnd() * 2);
          for (let k = 0; k < n; k++) house(f, (k - (n - 1) / 2) * 0.12, 0, 0.1, 0.08 + rnd() * 0.03, 0.09, [0xf4ebdd, 0xf2e2cc, 0xe8d8c4, 0xf6efe4][k % 4], ROOFS[Math.floor(rnd() * ROOFS.length)]);
          if (rnd() < 0.6) tree(f, 0.05, 0.14, 0.12, C.leaf[Math.floor(rnd() * 3)]);
        } else if (r < 0.42) tree(f, 0, 0, 0.11 + rnd() * 0.05, C.leaf[Math.floor(rnd() * 3)], rnd() < 0.08 ? "blossom" : "round");
      }
    }
    // the mainland: pines on the Palisades, round trees elsewhere
    const mainRings = MAINLAND.map((r) => r.map(([la, lo]) => toXZ(la, lo)));
    mainRings.forEach((ring, ri) => {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.6)
        for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.6) {
          const jx = x + (rnd() - 0.5) * 0.4, jz = z + (rnd() - 0.5) * 0.4;
          if (!inRingXZ(jx, jz, ring) || rnd() > 0.4) continue;
          tree(kit.frame(jx, TOP - 0.16, jz), 0, 0, 0.16 + rnd() * 0.08, C.leaf[Math.floor(rnd() * 3)], ri === 0 && rnd() < 0.6 ? "pine" : "round");
        }
    });

    const solid = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    const built = buildScenes(kit, scene, solid);
    kit.build(scene, { solid, glow: glowMat, win: this.winMat });
    this.spinners = built.spinners;
    this.life = new Life(built.walkPaths, { mobile: this.opts.mobile });
    scene.add(this.life.group);

    this.buildBridges(clay);
    this.buildClouds(rnd);
    this.buildLabels();
    // tap targets for the scenes
    for (const sc of SCENES) {
      const [x, z] = toXZ(sc.lat, sc.lon);
      const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.25, sc.radius), 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      m.position.set(x, TOP + 0.25, z);
      m.userData.scene = sc;
      scene.add(m);
      this.pickTargets.push(m);
    }

    // live trains: one instanced mesh, recolored by line
    const tg = new RoundedBoxGeometry(0.2, 0.045, 0.055, 2, 0.018);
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
    // numbered scene pills, like a map legend you can tap
    SCENES.forEach((sc, i) => {
      const div = document.createElement("button");
      div.className = "city-pill small";
      div.innerHTML = `<b>${String(i + 1).padStart(2, "0")}</b> ${sc.name}`;
      div.onclick = () => {
        this.flyToLandmark(sc.id);
        this.opts.onPick({ kind: "landmark", landmark: sc });
      };
      const o = new CSS2DObject(div);
      const [x, z] = toXZ(sc.lat, sc.lon);
      o.position.set(x, TOP + sc.label, z);
      o.userData.near = true;
      this.scene.add(o);
    });
    this.scene.traverse((o) => {
      if (o instanceof CSS2DObject && !o.userData.near) o.userData.far = true;
    });
  }

  // ── camera ──
  /** The whole city from the southeast, a little above — farther back on tall phones. */
  home(animate = true, whole = false) {
    const aspect = this.el.clientWidth / Math.max(1, this.el.clientHeight);
    // open on the harbor: Lower Manhattan, the Statue, the bridges and the ferries
    const dist = aspect > 1.3 ? 13 : aspect > 0.8 ? 16 : 21;
    const [hx, hz] = toXZ(40.703, -74.01);
    const target = new THREE.Vector3(hx, 0, hz);
    if (whole) {
      const [wx, wz] = toXZ(40.725, -73.965);
      target.set(wx, 0, wz);
    }
    // the harbor shot looks in from the southwest (the Statue in front, Manhattan behind); the whole city from the southeast
    const dir = whole ? new THREE.Vector3(0.24, 0.42, 0.87) : new THREE.Vector3(-0.5, 0.45, 0.74);
    const pos = target.clone().add(dir.normalize().multiplyScalar(whole ? (aspect > 1.3 ? 40 : aspect > 0.8 ? 50 : 62) : dist));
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
    const lm = SCENES.find((l) => l.id === id);
    if (!lm) return;
    const [x, z] = toXZ(lm.lat, lm.lon);
    const t = new THREE.Vector3(x, TOP + Math.min(0.6, lm.label * 0.3), z);
    const d = 3.4 + lm.radius * 4 + lm.label * 1.1;
    this.flyTo(t.clone().add(new THREE.Vector3(0.38, 0.55, 0.74).normalize().multiplyScalar(d)), t);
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
      m4.compose(p.set(x, TOP + 0.04, z), q, s);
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
    this.winMat.color.set(0xa9c3c4).lerp(new THREE.Color(0xffc777), k.night);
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
    const sHit = ray.intersectObjects(this.pickTargets)[0];
    if (sHit) {
      const sc = sHit.object.userData.scene as Scene;
      this.flyToLandmark(sc.id);
      this.opts.onPick({ kind: "landmark", landmark: sc });
      return;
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
    // scene names up close, borough names from far away
    const dist = this.camera.position.distanceTo(tg);
    this.scene.traverse((o) => {
      if (o instanceof CSS2DObject) o.visible = o.userData.near ? dist < 34 : dist > 18;
    });
    const tt = this.opts.reducedMotion ? 0 : t;
    this.life.update(tt, dist);
    if (!this.opts.reducedMotion) for (const sp of this.spinners) sp.obj.rotation[sp.axis] += dt * sp.speed;
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    if (now - this.lastDeclutter > 250) {
      this.lastDeclutter = now;
      this.declutter();
    }
  };

  /** Hide labels that would sit on top of a more important one (boroughs first, then scenes in list order). */
  private declutter() {
    // keep clear of the place chips on top and the time bar at the bottom
    const box = this.el.getBoundingClientRect();
    const kept: { left: number; right: number; top: number; bottom: number }[] = [
      { left: -1e4, right: 1e4, top: box.top - 1e4, bottom: box.top + 56 },
      { left: -1e4, right: 1e4, top: box.bottom - 84, bottom: box.bottom + 1e4 },
    ];
    const pills: HTMLElement[] = [];
    this.scene.traverse((o) => {
      if (o instanceof CSS2DObject && o.visible) pills.push(o.element);
    });
    for (const el of pills) {
      el.style.opacity = "1";
      const r = el.getBoundingClientRect();
      const hit = kept.some((k) => r.left < k.right + 4 && r.right > k.left - 4 && r.top < k.bottom + 3 && r.bottom > k.top - 3);
      if (hit) el.style.opacity = "0";
      else kept.push(r);
      el.style.pointerEvents = hit ? "none" : "auto";
    }
  }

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
