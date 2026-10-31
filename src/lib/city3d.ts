/**
 * Clay NYC — the 3D tab. The five boroughs as clay islands in the harbor, each carrying its big landmarks as
 * hand-built dioramas, with people walking around them, ferries crossing, and the real NYC day and night.
 *
 * Everything is generated in code (no models; tiny canvas textures). Static parts are instanced from a small
 * kit, so the whole city is a few dozen draw calls. Toy units: an island is ~4–8 across, a person 0.22 tall.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { Kit, TOP } from "@/lib/city3d-kit";
import { Env } from "@/lib/city3d-env";
import { ISLANDS, ISLETS, LANDMASSES, buildIslands, insideIsland, outlineAt } from "@/lib/city3d-world";
import { LANDMARKS, buildScenes, byBorough, elRoutes, ferryRoutes, landmarkById, type Landmark } from "@/lib/city3d-scenes";
import { Life } from "@/lib/city3d-life";
import { Seasonal, THEME_LIGHTS, buildSeasonal, type Theme, type Weather } from "@/lib/city3d-season";
import { cityDebug } from "@/lib/city3d-debug";
import { hoodOf, stopToWorld, type PlanStop } from "@/lib/city3d-plan";
import { PLACES } from "@/data/places";

export type { PlanStop };

export type { Landmark };
export type CityOptions = {
  mobile: boolean;
  reducedMotion: boolean;
  /** the holiday theme to build the city with (pumpkins, trees, the ball); the actors can change later */
  theme?: Theme;
  /** a landmark was tapped (or the card was dismissed by tapping water) */
  onPick: (l: Landmark | null) => void;
  /** the selected borough changed */
  onBorough: (id: string | null) => void;
  /** a stop of the planned day was tapped (or dismissed) */
  onStop?: (s: PlanStop | null) => void;
  onReady?: () => void;
};
export const BOROUGHS = ISLANDS.map((i) => ({ id: i.id, name: i.name }));

// The Empire State's tower lights, by date (month-day), as the building has lit them year after year:
// deck ring / middle tier / crown. Everything else is the plain white.
/** ordinary nights: the tower works through its classic schemes, one every half minute, crossfading between them */
const ESB_CYCLE: [number, number, number][] = [
  [0xfff4dc, 0xfff4dc, 0xfff4dc], // the warm white
  [0x3a6fe8, 0xffffff, 0x3a6fe8], // blue and white
  [0xf58426, 0x006bb6, 0xf58426], // Knicks orange and blue
  [0xff3b5c, 0xff3b5c, 0xff3b5c], // red
  [0x2ec27e, 0xffffff, 0x2ec27e], // green and white
  [0x8b5cf6, 0xff8a2e, 0x8b5cf6], // purple and orange
];
/** Where the 3D tab was left — the camera and what was open — so coming back from another tab lands you where you were. */
let lastView: { pos: [number, number, number]; target: [number, number, number]; borough: string | null; landmark: string | null } | null = null;

const ESB_LIGHTS: Record<string, [number, number, number]> = {
  "01-01": [0xffffff, 0xffffff, 0xffffff],
  "02-14": [0xff3b5c, 0xff8fa8, 0xff3b5c], // Valentine's
  "03-17": [0x2ec27e, 0x2ec27e, 0x2ec27e], // St. Patrick's
  "05-25": [0xff3b3b, 0xffffff, 0x3a6fe8], // Memorial Day (approx.)
  "06-28": [0xff3b3b, 0xffd23b, 0x7b5de8], // Pride weekend
  "07-04": [0xff3b3b, 0xffffff, 0x3a6fe8], // Independence Day
  "09-11": [0x3a6fe8, 0x3a6fe8, 0x3a6fe8], // in remembrance
  "10-01": [0xff8fc8, 0xff8fc8, 0xff8fc8], // breast cancer awareness
  "10-31": [0xff8a2e, 0xff8a2e, 0xff8a2e], // Halloween
  "11-11": [0xff3b3b, 0xffffff, 0x3a6fe8], // Veterans Day
  "11-26": [0xff8a2e, 0xffd23b, 0xff3b3b], // Thanksgiving (approx.)
  "12-24": [0xff3b3b, 0x2ec27e, 0xff3b3b],
  "12-25": [0xff3b3b, 0x2ec27e, 0xff3b3b],
  "12-31": [0xffffff, 0xffffff, 0xffffff],
};
const SCREEN_COLORS = [0xe8443a, 0x3aa3e8, 0xf7c948, 0x9b5de5, 0x2ec27e, 0xff7eb6, 0xffffff, 0x2a6fb5];


// where the open water is, for the sailboats
const SAIL_SPOTS: [number, number][] = [[0.5, 8.4], [-6.0, 5.0], [3.8, 2.6], [9.2, 3.4], [-3.4, -3.8], [5.4, -5.2]];
const CENTER = new THREE.Vector3(1.2, 0, 1.2);

export class City3D {
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private env!: Env;
  private life!: Life;
  private spinners: { obj: THREE.Object3D; axis: "x" | "y" | "z"; speed: number }[] = [];
  private movers: { obj: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; speed: number; phase: number }[] = [];
  private kit!: Kit;
  /** you: a teal dot with a soft pulse ring, placed like a stop */
  private me: { group: THREE.Group; ring: THREE.Mesh; obj: CSS2DObject } | null = null;
  private nextPin: THREE.Mesh | null = null;
  /** "Route 1", "Route 2"… riding the top of each arc between stops */
  private routeTags: { obj: CSS2DObject; el: HTMLElement }[] = [];
  /** the day's start point (home, hotel), where Route 1 begins */
  private startTag: { obj: CSS2DObject; el: HTMLElement } | null = null;
  private lights: { esb: number[]; screens: number[]; beacon: number } = { esb: [], screens: [], beacon: -1 };
  private beaconOn = true;
  private seasonal!: Seasonal;
  private theme: Theme = null;
  private lastScreenSwap = 0;
  private esbDay = "";
  private pickTargets: THREE.Mesh[] = [];
  private islandTops: THREE.Mesh[] = [];
  private winMat = new THREE.MeshBasicMaterial({ color: 0xa9c3c4, toneMapped: false });
  private pills = new Map<string, { obj: CSS2DObject; el: HTMLElement; borough?: string; landmark?: string }>();
  private clock = new THREE.Clock();
  private raf = 0;
  private fly: { t0: number; dur: number; fromP: THREE.Vector3; toP: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3; via?: THREE.Vector3 } | null = null;
  private timeOverride: number | null = null;
  private lastFrame = 0;
  private lastDeclutter = 0;
  /** frames and time since the first paint, to drop shadows on a slow device */
  private perf = { frames: 0, t0: 0, decided: false };
  private fpsWindow = { frames: 0, t0: 0 };
  private disposed = false;
  private ro: ResizeObserver;
  private down = { x: 0, y: 0 };
  private lastTouch = performance.now();
  private frameNo = 0;
  /** any interaction wakes the full frame rate */
  private touch = () => {
    this.lastTouch = performance.now();
  };
  // ── three-finger pan ── one finger turns, two pinch to zoom; three slide the city under you
  private fingers = new Map<number, { x: number; y: number }>();
  private panAt: { x: number; y: number } | null = null;
  private fingerCentre() {
    let x = 0, y = 0;
    for (const f of this.fingers.values()) { x += f.x; y += f.y; }
    return { x: x / this.fingers.size, y: y / this.fingers.size };
  }
  private onFinger = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    if (e.type === "pointerdown" || e.type === "pointermove") this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    else this.fingers.delete(e.pointerId);
    const three = this.fingers.size >= 3;
    if (three && this.panAt && e.type === "pointermove") {
      const c = this.fingerCentre(), dx = c.x - this.panAt.x, dy = c.y - this.panAt.y;
      this.panAt = c;
      // world units per screen pixel at the target, then slide along the ground in screen directions
      const dist = this.camera.position.distanceTo(this.controls.target);
      const k = (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360)) / this.el.clientHeight;
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).setY(0).normalize();
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
      const move = right.multiplyScalar(-dx * k).add(fwd.multiplyScalar((dy * k) / Math.max(0.45, Math.sin(this.controls.getPolarAngle()))));
      this.controls.target.add(move);
      this.camera.position.add(move);
      this.fly = null;
    } else if (three && !this.panAt) {
      this.panAt = this.fingerCentre();
      this.controls.enabled = false;
    }
    if (this.fingers.size === 0) {
      this.panAt = null;
      this.controls.enabled = true;
    } else if (!three && this.panAt) this.panAt = null;
  };
  wake() {
    this.touch();
  }
  private plan = new THREE.Group();
  private planPins: { stop: PlanStop; obj: CSS2DObject; el: HTMLElement; mesh: THREE.Mesh }[] = [];
  private planMat = new THREE.MeshStandardMaterial({ color: 0xdb6a41, emissive: 0xdb6a41, emissiveIntensity: 0.35, roughness: 0.5 });
  private doneMat = new THREE.MeshStandardMaterial({ color: 0x00a65a, emissive: 0x00a65a, emissiveIntensity: 0.25, roughness: 0.5 });
  /** legs still ahead: pale, so the leg you're on stands out */
  private laterMat = new THREE.MeshStandardMaterial({ color: 0xefc9b8, roughness: 0.7 });
  /** the little "you" walking the route: the path, where the stops are along it, and the figure's parts */
  private you: { group: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh; path: THREE.Vector3[]; cum: number[]; stopsAt: number[]; d: number } | null = null;
  borough: string | null = null;
  landmark: string | null = null;

  constructor(private el: HTMLElement, private opts: CityOptions) {
    const w = el.clientWidth, h = el.clientHeight;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, opts.mobile ? 1.25 : 1.75));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // phones redraw the shadow map every other frame: half the shadow cost, nothing you'd notice
    if (opts.mobile) this.renderer.shadowMap.autoUpdate = false;
    el.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.setSize(w, h);
    // zIndex 0 makes the label layer its own stacking context, so the pills never rise above the card or the chips
    Object.assign(this.labels.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden", zIndex: "0" });
    el.appendChild(this.labels.domElement);

    this.camera = new THREE.PerspectiveCamera(w / h < 0.9 ? 46 : 32, w / h, 0.3, 320);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.07, enablePan: false, minDistance: 2.5, maxDistance: 70, minPolarAngle: (22 * Math.PI) / 180, maxPolarAngle: (70 * Math.PI) / 180 });
    this.controls.addEventListener("start", () => (this.fly = null));

    const tb = performance.now();
    this.build();
    cityDebug.buildMs = Math.round(performance.now() - tb);
    cityDebug.tier = opts.mobile ? "phone" : "desktop";
    this.home(false);
    if (lastView) {
      // back from another tab: pick up where you left off, without the intro flight
      this.camera.position.set(...lastView.pos);
      this.controls.target.set(...lastView.target);
      this.controls.update();
      const l = lastView.landmark ? landmarkById.get(lastView.landmark) : null;
      if (l) {
        this.borough = l.borough;
        this.landmark = l.id;
        this.syncPills();
        this.opts.onBorough(l.borough);
        this.opts.onPick(l);
      } else if (lastView.borough) {
        this.borough = lastView.borough;
        this.syncPills();
        this.opts.onBorough(lastView.borough);
      }
    } else this.intro();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.renderer.domElement.addEventListener("pointerdown", this.onDown);
    this.renderer.domElement.addEventListener("pointerdown", this.touch, { passive: true });
    this.renderer.domElement.addEventListener("wheel", this.touch, { passive: true });
    this.renderer.domElement.addEventListener("pointerup", this.onUp);
    for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const) this.renderer.domElement.addEventListener(t, this.onFinger);
    this.loop();
    opts.onReady?.();
  }

  // ── building ──
  private build() {
    const { scene } = this;
    this.env = new Env(scene, CENTER.x, CENTER.z, this.opts.mobile);
    const bodies = buildIslands(scene, [...LANDMASSES, ...ISLETS]);
    this.islandTops = bodies.filter((b) => LANDMASSES.includes(b.island)).map((b) => b.top);

    const kit = new Kit();
    this.kit = kit;
    const built = buildScenes(kit, scene, this.opts.mobile);
    this.lights = built.lights;
    this.theme = this.opts.theme ?? null;
    buildSeasonal(kit, this.theme);
    const solid = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0 });
    const glow = new THREE.MeshBasicMaterial({ toneMapped: false });
    kit.build(scene, { solid, glow, win: this.winMat });
    this.spinners = built.spinners;
    this.movers = built.movers;
    this.life = new Life(built.walkPaths, ferryRoutes(), SAIL_SPOTS, { mobile: this.opts.mobile }, elRoutes());
    scene.add(this.life.group);
    this.seasonal = new Seasonal(this.theme, this.opts.mobile);
    scene.add(this.seasonal.group);

    // tap targets and pills
    for (const l of LANDMARKS) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.5, l.radius * 0.8), 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      m.position.set(l.x, TOP + 0.35, l.z);
      m.userData.landmark = l.id;
      scene.add(m);
      this.pickTargets.push(m);
    }
    this.buildLabels();
  }

  private buildLabels() {
    for (const b of ISLANDS) {
      const el = document.createElement("button");
      el.className = "city-pill borough";
      el.textContent = b.name;
      el.onclick = () => this.flyToBorough(b.id);
      const o = new CSS2DObject(el);
      o.position.set(b.x, TOP + 1.6, b.z);
      this.scene.add(o);
      this.pills.set(`b:${b.id}`, { obj: o, el, borough: b.id });
    }
    for (const b of ISLANDS)
      byBorough(b.id).forEach((l, i) => {
        const el = document.createElement("button");
        el.className = "city-pill small";
        el.innerHTML = `<b>${String(i + 1).padStart(2, "0")}</b>${l.name}`;
        el.onclick = () => this.flyToLandmark(l.id);
        const o = new CSS2DObject(el);
        o.position.set(l.x, TOP + l.label, l.z);
        this.scene.add(o);
        this.pills.set(`l:${l.id}`, { obj: o, el, landmark: l.id, borough: b.id });
      });
    this.syncPills();
  }
  /** Borough names from afar; once a borough is chosen, its numbered landmarks instead. */
  private syncPills() {
    for (const p of this.pills.values()) {
      if (p.landmark) {
        p.obj.visible = this.borough === p.borough;
        p.el.classList.toggle("selected", this.landmark === p.landmark);
      } else p.obj.visible = this.borough == null;
    }
  }

  // ── camera ──
  private dir(portrait: boolean) {
    // look in from the south-southwest (the harbor side, Manhattan standing upright); steeper on tall screens
    return new THREE.Vector3(-0.32, portrait ? 0.7 : 0.55, 0.95).normalize();
  }
  /**
   * Camera position and target that fit every point inside the safe band of the screen (margins in NDC): the
   * points are centred in the band, so a scene sits above the card instead of under it.
   */
  private frame(pts: THREE.Vector3[], dir: THREE.Vector3, margin: { top: number; bottom: number; side: number }, minD = 2.5) {
    const cam = this.camera.clone();
    const v = new THREE.Vector3();
    const target = new THREE.Vector3();
    for (const p of pts) target.add(p);
    target.divideScalar(pts.length);
    const lo = -1 + margin.bottom, hi = 1 - margin.top, mid = (lo + hi) / 2;
    const up = new THREE.Vector3(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y)).normalize(); // screen-up in world space
    const fit = () => {
      for (d = minD; d < 90; d *= 1.05) {
        cam.position.copy(target).addScaledVector(dir, d);
        cam.lookAt(target);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        let ok = true;
        for (const p of pts) {
          v.copy(p).project(cam);
          if (v.x < -1 + margin.side || v.x > 1 - margin.side || v.y < lo || v.y > hi) { ok = false; break; }
        }
        if (ok) return;
      }
    };
    let d = minD;
    for (let pass = 0; pass < 4; pass++) {
      // back off until everything fits the band, then slide the target so the points sit in the middle of it
      fit();
      let ymin = 2, ymax = -2;
      for (const p of pts) {
        v.copy(p).project(cam);
        ymin = Math.min(ymin, v.y);
        ymax = Math.max(ymax, v.y);
      }
      const shift = ((ymin + ymax) / 2 - mid) * d * Math.tan((cam.fov * Math.PI) / 360);
      if (Math.abs(shift) < 0.02) break;
      target.addScaledVector(up, shift);
    }
    fit();
    return { pos: target.clone().addScaledVector(dir, d), target };
  }
  private portrait() {
    return this.el.clientWidth / Math.max(1, this.el.clientHeight) < 0.9;
  }
  /** The first open of the session: in low over the harbor past the Statue, then up and back to the whole city. */
  private intro() {
    if (this.opts.reducedMotion) return;
    try {
      if (sessionStorage.getItem("nextstop:3d-intro")) return;
      sessionStorage.setItem("nextstop:3d-intro", "1");
    } catch {}
    const lib = ISLETS.find((i) => i.id === "liberty")!;
    const homeP = this.camera.position.clone(), homeT = this.controls.target.clone();
    // start low and close, south-west of Liberty, looking past her at Lower Manhattan
    const start = new THREE.Vector3(lib.x - 2.6, TOP + 1.1, lib.z + 3.2);
    const startT = new THREE.Vector3(lib.x + 0.6, TOP + 0.6, lib.z - 1.2);
    this.camera.position.copy(start);
    this.controls.target.copy(startT);
    this.controls.update();
    // then climb out over the harbor on a curve and settle on the overview
    const via = start.clone().lerp(homeP, 0.45).add(new THREE.Vector3(-2.5, 6, 2));
    this.fly = { t0: performance.now() + 900, dur: 5200, fromP: start, toP: homeP, fromT: startT, toT: homeT, via };
  }

  /** The whole city. */
  home(animate = true) {
    this.borough = null;
    if (this.landmark) this.opts.onPick(null);
    this.landmark = null;
    this.syncPills();
    this.opts.onBorough(null);
    const p = this.portrait();
    const pts: THREE.Vector3[] = [];
    for (const i of ISLANDS) for (let k = 0; k < 8; k++) { const [x, z] = outlineAt(i, (k / 8) * Math.PI * 2, 0); pts.push(new THREE.Vector3(x, TOP, z)); }
    const f = this.frame(pts, this.dir(p), { top: 0.24, bottom: 0.22, side: 0.03 });
    this.flyTo(f.pos, f.target, animate);
  }
  flyToBorough(id: string) {
    const b = ISLANDS.find((x) => x.id === id);
    if (!b) return;
    this.borough = id;
    this.landmark = null;
    this.syncPills();
    this.opts.onBorough(id);
    this.opts.onPick(null);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 12; k++) { const [x, z] = outlineAt(b, (k / 12) * Math.PI * 2, 0.1); pts.push(new THREE.Vector3(x, TOP, z)); }
    for (const l of byBorough(id)) pts.push(new THREE.Vector3(l.x, TOP + Math.min(1.6, l.h), l.z));
    if (id === "manhattan") { const lib = ISLETS[0]; for (let k = 0; k < 6; k++) { const [x, z] = outlineAt(lib, (k / 6) * Math.PI * 2, 0.1); pts.push(new THREE.Vector3(x, TOP, z)); } }
    const dir = new THREE.Vector3(-0.32, this.portrait() ? 0.85 : 0.65, 0.95).normalize();
    const f = this.frame(pts, dir, { top: 0.26, bottom: this.portrait() ? 0.42 : 0.3, side: 0.05 });
    this.flyTo(f.pos, f.target);
  }
  flyToLandmark(id: string) {
    const l = landmarkById.get(id);
    if (!l) return;
    this.borough = l.borough;
    this.landmark = id;
    this.syncPills();
    this.opts.onBorough(l.borough);
    this.opts.onPick(l);
    const p = this.portrait();
    // low scenes are looked down on, so nothing in front hides them; tall towers are seen from the side
    const tall = l.h > 1.6;
    const dir = (l.view ? new THREE.Vector3(...l.view) : new THREE.Vector3(-0.22, tall ? (p ? 0.78 : 0.6) : p ? 1.15 : 0.9, 0.97)).normalize();
    // the scene's core must show above the card; its edges may crop
    const r = l.radius * 0.75;
    // a tall tower may push its spire up behind the chips; the scene's base must sit above the card
    const pts = [new THREE.Vector3(l.x - r, TOP, l.z + r), new THREE.Vector3(l.x + r, TOP, l.z + r), new THREE.Vector3(l.x - r * 0.6, TOP, l.z - r), new THREE.Vector3(l.x + r * 0.6, TOP, l.z - r), new THREE.Vector3(l.x, TOP + (tall && !l.view ? l.h * 0.72 : l.h + 0.1), l.z)]; // a scene with its own angle shows its full height
    const f = this.frame(pts, dir, { top: 0.2, bottom: p ? 0.8 : 0.5, side: 0.06 }, 2.4);
    this.flyTo(f.pos, f.target);
  }
  /** Close the landmark card: drop the selection but leave the camera where it is. */
  unpick() {
    if (!this.landmark) return;
    this.landmark = null;
    this.syncPills();
    this.opts.onPick(null);
  }
  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, animate = true) {
    this.touch();
    if (!animate || this.opts.reducedMotion) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.fly = { t0: performance.now(), dur: 1000, fromP: this.camera.position.clone(), toP: pos, fromT: this.controls.target.clone(), toT: target };
  }

  /** Your planned day: numbered coral pins on the islands with a glowing route between them, from where the day starts. */
  setPlan(stops: PlanStop[], origin?: { lat: number; lon: number; label: string }) {
    for (const p of this.planPins) {
      this.plan.remove(p.obj);
      p.el.remove();
    }
    this.planPins = [];
    for (const r of this.routeTags) r.el.remove();
    this.routeTags = [];
    this.startTag?.el.remove();
    this.startTag = null;
    this.nextPin = null;
    this.plan.clear();
    if (!this.plan.parent) this.scene.add(this.plan);
    const pts: THREE.Vector3[] = [];
    // the start: an ink flag where the day begins, so Route 1 is the first leg of PLAN
    if (origin && stops.length) {
      const { x, z } = stopToWorld(origin.lat, origin.lon);
      pts.push(new THREE.Vector3(x, TOP, z));
      const flag = new THREE.Group();
      const ink = new THREE.MeshStandardMaterial({ color: 0x211d1d, roughness: 0.6 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.32, 8), ink);
      pole.position.y = 0.16;
      const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.012), new THREE.MeshStandardMaterial({ color: 0xfcea8b, roughness: 0.6 }));
      pennant.position.set(0.06, 0.28, 0);
      flag.add(pole, pennant);
      flag.position.set(x, TOP, z);
      flag.rotation.y = -Math.PI / 4;
      flag.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      this.plan.add(flag);
      const el = document.createElement("span");
      el.className = "city-pill start";
      el.textContent = `📍 Start · ${origin.label.split(",")[0]}`;
      const obj = new CSS2DObject(el);
      obj.position.set(x, TOP + 0.52, z);
      this.plan.add(obj);
      this.startTag = { obj, el };
    }
    const first = pts.length;
    stops.forEach((st, i) => {
      const { x, z } = stopToWorld(st.lat, st.lon);
      const at = new THREE.Vector3(x, TOP, z);
      pts.push(at);
      // a coral pin: post and head
      const pin = new THREE.Group();
      const mat = st.done ? this.doneMat : this.planMat;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 8), mat);
      post.position.y = 0.17;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), mat);
      head.position.y = 0.36;
      pin.add(post, head);
      pin.position.copy(at);
      pin.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      this.plan.add(pin);
      if (!st.done && !this.nextPin) this.nextPin = head;
      const el = document.createElement("button");
      el.className = `city-pill stop${st.done ? " done" : this.nextPin === head ? " next" : ""}`;
      el.innerHTML = `<b>${st.done ? "✓" : i + 1}</b>${st.name}`;
      el.onclick = () => this.flyToStop(st);
      const obj = new CSS2DObject(el);
      obj.position.set(x, TOP + 0.62, z);
      this.plan.add(obj);
      this.planPins.push({ stop: st, obj, el, mesh: head });
    });
    // the route, leg by leg: green where you've been, coral for the leg you're on, pale for what's ahead;
    // each arc hops a little higher over a longer gap (water between islands)
    if (pts.length > 1) {
      const path: THREE.Vector3[] = [];
      const nextIdx = stops.findIndex((st) => !st.done);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], d = a.distanceTo(b);
        const to = i + 1 - first; // the stop this leg arrives at
        const state = stops[to].done ? "done" : to === nextIdx ? "now" : "later";
        const leg: THREE.Vector3[] = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          const p = a.clone().lerp(b, t);
          p.y = TOP + 0.08 + Math.sin(t * Math.PI) * Math.min(1.0, 0.12 + d * 0.16);
          leg.push(p);
          if (k < 12 || i === pts.length - 2) path.push(p);
          // a small tag at the top of the arc, "Start → 1", "1 → 2"…
          if (k === 6) {
            const el = document.createElement("span");
            el.className = `city-pill route ${state}`;
            el.textContent = `${to === 0 ? "Start" : to} → ${to + 1}`;
            const obj = new CSS2DObject(el);
            obj.position.set(p.x, p.y + 0.1, p.z);
            this.plan.add(obj);
            this.routeTags.push({ obj, el });
          }
        }
        const mat = state === "done" ? this.doneMat : state === "now" ? this.planMat : this.laterMat;
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leg, false, "catmullrom", 0.2), 26, state === "now" ? 0.03 : 0.02, 6, false), mat);
        this.plan.add(tube);
      }
      this.buildYou(path, pts);
    } else this.you = null;
  }

  /** A chibi in a coral shirt who walks the route all day, pausing at every stop. */
  private buildYou(path: THREE.Vector3[], stops: THREE.Vector3[]) {
    const g = new THREE.Group();
    const m = (geo: THREE.BufferGeometry, color: number, y: number, x = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    };
    const S = 0.42; // a touch bigger than the crowd, so you can find yourself
    const legL = m(new THREE.BoxGeometry(0.05 * S, 0.13 * S, 0.058 * S), 0x3b3a42, 0.065 * S, -0.032 * S);
    const legR = m(new THREE.BoxGeometry(0.05 * S, 0.13 * S, 0.058 * S), 0x3b3a42, 0.065 * S, 0.032 * S);
    m(new THREE.CapsuleGeometry(0.065 * S, 0.07 * S, 4, 10), 0xdb6a41, 0.2 * S);
    m(new THREE.SphereGeometry(0.095 * S, 14, 10), 0xf3cfae, 0.345 * S);
    const hair = m(new THREE.SphereGeometry(0.1 * S, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0x2e2522, 0.352 * S);
    hair.rotation.x = -0.3;
    // a little coral marker floating over the head, so you're never lost in the crowd
    const tag = m(new THREE.ConeGeometry(0.05 * S, 0.09 * S, 8), 0xdb6a41, 0.58 * S);
    tag.rotation.x = Math.PI;
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].distanceTo(path[i - 1]));
    // where each stop sits along the path (its nearest sample)
    const stopsAt = stops.map((s) => {
      let best = 0, bd = Infinity;
      path.forEach((p, i) => { const d = p.distanceToSquared(s); if (d < bd) { bd = d; best = i; } });
      return cum[best];
    });
    this.plan.add(g);
    this.you = { group: g, legL, legR, path, cum, stopsAt, d: 0 };
  }
  private updateYou(dt: number, t: number) {
    const y = this.you;
    if (!y) return;
    const len = y.cum[y.cum.length - 1];
    // walk, but linger at each stop for a few seconds; start over at the end
    const near = y.stopsAt.some((s) => Math.abs(y.d - s) < 0.02 && Math.floor(t / 4) % 2 === 0);
    if (!near) y.d += dt * 0.45;
    if (y.d > len) y.d = 0;
    let i = 1;
    while (i < y.cum.length - 1 && y.cum[i] < y.d) i++;
    const a = y.path[i - 1], b = y.path[i], seg = y.cum[i] - y.cum[i - 1] || 1;
    const k = (y.d - y.cum[i - 1]) / seg;
    y.group.position.lerpVectors(a, b, k);
    y.group.position.y = TOP + 0.015 + Math.abs(Math.sin(t * 7)) * 0.006;
    y.group.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 2;
    const swing = near ? 0 : Math.sin(t * 7) * 0.55;
    y.legL.rotation.x = swing;
    y.legR.rotation.x = -swing;
  }
  /** Where the phone says you are, as a dot on the islands; null hides it. */
  setMe(lat: number | null, lon?: number) {
    if (lat == null || lon == null) {
      if (this.me) this.me.group.visible = false;
      return;
    }
    if (!this.me) {
      const g = new THREE.Group();
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshStandardMaterial({ color: 0x1c9bd6, emissive: 0x1c9bd6, emissiveIntensity: 0.4, roughness: 0.4 }));
      dot.position.y = 0.06;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0x1c9bd6 }));
      post.position.y = 0.03;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.09, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c9bd6, transparent: true, opacity: 0.5, depthWrite: false }));
      ring.position.y = 0.012;
      g.add(dot, post, ring);
      const el = document.createElement("div");
      el.className = "city-pill me";
      el.textContent = "You";
      const obj = new CSS2DObject(el);
      obj.position.y = 0.3;
      g.add(obj);
      this.scene.add(g);
      this.me = { group: g, ring, obj };
    }
    const { x, z } = stopToWorld(lat, lon);
    this.me.group.position.set(x, TOP, z);
    this.me.group.visible = true;
    // the islands are abstract shapes, so the pill says where you are: a known place's neighbourhood when one is
    // within a few blocks, else the nearest neighbourhood centre, else the borough
    let label = hoodOf(lat, lon), bd = 0.6;
    for (const p of PLACES) {
      const d = Math.hypot((lat - p.lat) * 111.32, (lon - p.lon) * 84.3);
      if (d < bd) { bd = d; label = p.hood; }
    }
    (this.me.obj.element as HTMLElement).textContent = `You · ${label}`;
  }
  flyToStop(st: PlanStop) {
    const { x, z } = stopToWorld(st.lat, st.lon);
    this.opts.onStop?.(st);
    const p = this.portrait();
    const dir = new THREE.Vector3(-0.22, p ? 1.0 : 0.8, 0.97).normalize();
    const r = 0.9;
    const f = this.frame([new THREE.Vector3(x - r, TOP, z + r), new THREE.Vector3(x + r, TOP, z + r), new THREE.Vector3(x, TOP, z - r), new THREE.Vector3(x, TOP + 0.9, z)], dir, { top: 0.2, bottom: p ? 0.8 : 0.5, side: 0.06 }, 2.4);
    this.flyTo(f.pos, f.target);
  }

  /** null = follow the real NYC clock */
  /** swap the holiday actors (the static touches stay as built) */
  setTheme(theme: Theme) {
    this.theme = theme;
    this.seasonal.setTheme(theme);
    this.esbDay = "";
  }
  /** the live look: rain or snow falling, an overcast light */
  setWeather(w: Weather) {
    this.seasonal.setWeather(w);
    this.env.overcast = w === "clear" ? 0 : w === "cloudy" ? 0.55 : 1;
    this.env.snowy = w === "snow";
  }
  setTime(min: number | null) {
    this.timeOverride = min;
  }
  private nycMinutes() {
    if (this.timeOverride != null) return this.timeOverride;
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", hour12: false }).formatToParts(new Date());
    const h = +(parts.find((x) => x.type === "hour")?.value ?? 12) % 24, m = +(parts.find((x) => x.type === "minute")?.value ?? 0);
    return h * 60 + m;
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
    const pinHit = ray.intersectObjects(this.planPins.map((p) => p.mesh))[0];
    if (pinHit) return this.flyToStop(this.planPins.find((p) => p.mesh === pinHit.object)!.stop);
    const hit = ray.intersectObjects(this.pickTargets)[0];
    if (hit) return this.flyToLandmark(hit.object.userData.landmark as string);
    const top = ray.intersectObjects(this.islandTops)[0];
    if (top) {
      // a landmass may hold two boroughs (Long Island) or a borough and a mainland: the borough under the tap wins
      const land = LANDMASSES.find((l) => l.id === (top.object.userData.island as string));
      const under = land?.members ? land.members.find((m) => ISLANDS.includes(m) && insideIsland(m, top.point.x, top.point.z)) : land;
      if (!under || !ISLANDS.includes(under)) return;
      const id = under.id;
      if (id !== this.borough) return this.flyToBorough(id);
    }
    if (this.landmark) {
      this.landmark = null;
      this.syncPills();
      this.opts.onPick(null);
    }
  };

  // ── loop ──
  private resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 46 : 32;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    // phones: ~30 fps, and ~20 fps once nothing's been touched for half a minute (it runs cooler)
    const calm = this.opts.mobile && now - this.lastTouch > 30_000 && !this.fly;
    if (this.opts.mobile && now - this.lastFrame < (calm ? 48 : 32)) return;
    this.lastFrame = now;
    if (this.opts.mobile) this.renderer.shadowMap.needsUpdate = (this.frameNo++ & 1) === 0;
    if (document.hidden) return;
    const dt = Math.min(0.08, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    if (this.fly) {
      const k = Math.min(1, Math.max(0, (now - this.fly.t0) / this.fly.dur));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      if (this.fly.via) {
        // a curve through `via`: a quadratic bezier, so the intro climbs rather than slides
        const a = this.fly.fromP.clone().lerp(this.fly.via, e), b = this.fly.via.clone().lerp(this.fly.toP, e);
        this.camera.position.copy(a.lerp(b, e));
      } else this.camera.position.lerpVectors(this.fly.fromP, this.fly.toP, e);
      this.controls.target.lerpVectors(this.fly.fromT, this.fly.toT, e);
      if (k >= 1) this.fly = null;
    }
    this.controls.update();
    const tg = this.controls.target;
    if (tg.distanceTo(CENTER) > 16) tg.sub(CENTER).setLength(16).add(CENTER);
    const k = this.env.setTime(this.nycMinutes(), this.scene, tg);
    this.winMat.color.set(0xa9c3c4).lerp(new THREE.Color(0xffc777), k.night);
    if (!this.opts.reducedMotion) {
      this.env.update(dt, this.camera);
      for (const sp of this.spinners) sp.obj.rotation[sp.axis] += dt * sp.speed;
      // things that slide back and forth (the tram's cabins), easing at each end
      for (const m of this.movers) {
        const u = (t * m.speed + m.phase) % 2, k = u < 1 ? u : 2 - u, e = k * k * (3 - 2 * k);
        m.obj.position.lerpVectors(m.a, m.b, e);
        m.obj.position.y -= Math.sin(e * Math.PI) * 0.04; // the cable's sag
      }
    }
    // a slow device drops shadows after the first few seconds rather than stuttering all day
    if (!this.perf.decided) {
      if (!this.perf.t0) this.perf.t0 = now;
      else if (++this.perf.frames && now - this.perf.t0 > 5000) {
        this.perf.decided = true;
        const fps = (this.perf.frames * 1000) / (now - this.perf.t0);
        if (fps < (this.opts.mobile ? 22 : 30)) {
          this.env.sun.castShadow = false;
          // a slow phone also drops to 1× pixels: fewer fragments is the other big lever
          if (this.opts.mobile && this.renderer.getPixelRatio() > 1) {
            this.renderer.setPixelRatio(1);
            this.resize();
          }
        }
      }
    }
    // a rolling fps and the frame's cost, for the diagnostics panel
    this.fpsWindow.frames++;
    if (now - this.fpsWindow.t0 > 1000) {
      cityDebug.fps = Math.round((this.fpsWindow.frames * 1000) / (now - this.fpsWindow.t0));
      cityDebug.drawCalls = this.renderer.info.render.calls;
      cityDebug.triangles = this.renderer.info.render.triangles;
      cityDebug.shadows = this.env.sun.castShadow;
      this.fpsWindow = { frames: 0, t0: now };
    }
    this.nightLights(now, k.night);
    // the next stop's pin breathes; your ring ripples out
    if (this.nextPin) this.nextPin.scale.setScalar(1 + Math.sin(t * 3.2) * 0.2);
    if (this.me?.group.visible) {
      const u = (t * 0.8) % 1;
      this.me.ring.scale.setScalar(0.6 + u * 2.2);
      (this.me.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u);
    }
    const dist = this.camera.position.distanceTo(tg);
    this.life.update(this.opts.reducedMotion ? 0 : t, dist);
    if (!this.opts.reducedMotion) this.seasonal.update(t, dt, tg, k.night);
    if (!this.opts.reducedMotion) this.updateYou(dt, t);
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    if (now - this.lastDeclutter > 250) {
      this.lastDeclutter = now;
      this.declutter();
    }
  };

  /** The Empire State in tonight's colours, and Times Square's screens changing every couple of seconds. */
  private nightLights(now: number, night: number) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const day = `${parts.find((x) => x.type === "month")?.value}-${parts.find((x) => x.type === "day")?.value}`;
    const t = now / 1000;
    if (night > 0.5) {
      // a special night keeps its colours; an ordinary one works through the cycle, crossfading over a few seconds
      let cols: [number, number, number] | THREE.Color[] = ESB_LIGHTS[day] ?? (this.theme ? THEME_LIGHTS[this.theme] : undefined);
      if (!cols) {
        const PERIOD = 30, FADE = 3, i = Math.floor(t / PERIOD), u = Math.min(1, (t - i * PERIOD) / FADE), k = u * u * (3 - 2 * u);
        const a = ESB_CYCLE[(i + ESB_CYCLE.length - 1) % ESB_CYCLE.length], b = ESB_CYCLE[i % ESB_CYCLE.length];
        cols = [0, 1, 2].map((j) => new THREE.Color(a[j]).lerp(new THREE.Color(b[j]), k));
      }
      const pulse = 0.78 + 0.22 * Math.sin(t * 1.7); // the crown breathes
      this.lights.esb.forEach((part, i) => {
        // the first five parts are the face panels and the 86th floor, then the crown and the tier between
        const c = new THREE.Color(cols[i < 5 ? 0 : i === 5 ? 1 : 2]);
        if (i >= 5) c.multiplyScalar(pulse);
        this.kit.recolor(part, c);
      });
      // the aircraft beacon at the spire's tip blinks
      const on = Math.floor(t * 1.4) % 2 === 0;
      if (on !== this.beaconOn && this.lights.beacon >= 0) {
        this.beaconOn = on;
        this.kit.recolor(this.lights.beacon, new THREE.Color(on ? 0xff6a5a : 0x5a2622));
      }
      this.esbDay = ""; // so the daytime stone comes back once the sun is up
    } else if (`${day}:d` !== this.esbDay) {
      this.esbDay = `${day}:d`;
      // by day the face panels are stone and the lit tiers a soft warm white; the beacon holds steady
      this.lights.esb.forEach((part, i) => this.kit.recolor(part, new THREE.Color(i < 4 ? 0xe8dcc6 : 0xfff0c2)));
      if (this.lights.beacon >= 0) this.kit.recolor(this.lights.beacon, new THREE.Color(0xff8a7a));
      this.beaconOn = true;
    }
    if (!this.opts.reducedMotion && this.lights.screens.length && now - this.lastScreenSwap > 1800) {
      this.lastScreenSwap = now;
      const part = this.lights.screens[Math.floor(Math.random() * this.lights.screens.length)];
      this.kit.recolor(part, new THREE.Color(SCREEN_COLORS[Math.floor(Math.random() * SCREEN_COLORS.length)]));
    }
  }

  /** Hide pills that would sit on top of a more important one, and any under the chips or the sheet. */
  private declutter() {
    const box = this.el.getBoundingClientRect();
    const kept: { left: number; right: number; top: number; bottom: number }[] = [
      { left: -1e4, right: 1e4, top: box.top - 1e4, bottom: box.top + 56 },
      { left: -1e4, right: 1e4, top: box.bottom - (this.borough ? 150 : 84), bottom: box.bottom + 1e4 },
    ];
    // the picked landmark first; then, inside a chosen borough, its landmarks before the day's pins
    const sel = [...this.pills.values()].filter((p) => p.obj.visible && p.landmark === this.landmark);
    const rest = [...this.pills.values()].filter((p) => p.obj.visible && p.landmark !== this.landmark);
    const me = this.me?.group.visible ? [{ el: this.me.obj.element as HTMLElement }] : [];
    const plan = [...this.planPins, ...(this.startTag ? [this.startTag] : [])];
    const order = this.borough ? [...sel, ...me, ...rest, ...plan, ...this.routeTags] : [...sel, ...me, ...plan, ...rest, ...this.routeTags];
    for (const p of order) {
      p.el.style.opacity = "1";
      const r = p.el.getBoundingClientRect();
      const hit = kept.some((k) => r.left < k.right + 4 && r.right > k.left - 4 && r.top < k.bottom + 3 && r.bottom > k.top - 3);
      if (hit) p.el.style.opacity = "0";
      else kept.push(r);
      p.el.style.pointerEvents = hit ? "none" : "auto";
    }
  }

  dispose() {
    // remember the view for the next visit (the flight's destination if one is under way)
    const pos = this.fly ? this.fly.toP : this.camera.position, target = this.fly ? this.fly.toT : this.controls.target;
    lastView = { pos: [pos.x, pos.y, pos.z], target: [target.x, target.y, target.z], borough: this.borough, landmark: this.landmark };
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener("pointerdown", this.onDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onUp);
    this.renderer.domElement.removeEventListener("pointerdown", this.touch);
    for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const) this.renderer.domElement.removeEventListener(t, this.onFinger);
    this.renderer.domElement.removeEventListener("wheel", this.touch);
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
