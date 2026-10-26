/**
 * Everything that moves in clay NYC: chibi people walking the scenes, ferries crossing the harbor, sailboats, trains on the el.
 * Each kind is a handful of InstancedMeshes updated every frame.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { PAL, WATER_Y, mulberry32 } from "@/lib/city3d-kit";
import type { WalkPath } from "@/lib/city3d-scenes";

/** A polyline you can sample by distance. */
class Path {
  pts: THREE.Vector3[];
  cum: number[] = [0];
  len = 0;
  constructor(pts: THREE.Vector3[], public closed = false) {
    this.pts = closed ? [...pts, pts[0]] : pts;
    for (let i = 1; i < this.pts.length; i++) this.cum.push((this.len += this.pts[i].distanceTo(this.pts[i - 1])));
  }
  /** position and heading at distance d (wrapping for loops, clamped otherwise) */
  at(d: number, out: THREE.Vector3): number {
    if (this.closed) d = ((d % this.len) + this.len) % this.len;
    else d = Math.min(this.len, Math.max(0, d));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1;
    out.lerpVectors(a, b, (d - this.cum[i - 1]) / seg);
    return Math.atan2(b.z - a.z, b.x - a.x);
  }
}
/** Ping-pong distance along an open path: there and back forever. */
const pingPong = (d: number, len: number) => {
  const m = ((d % (2 * len)) + 2 * len) % (2 * len);
  return m <= len ? { d: m, back: false } : { d: 2 * len - m, back: true };
};

const SKIN = [0xf3cfae, 0xe6b48f, 0xcf9670, 0xf0c4a0, 0x9a6544, 0x6e4630];
const HAIR = [0x2e2522, 0x4a3426, 0x1f1d22, 0x6b4a33, 0xc89b5a, 0x8a8a8a];
const SHIRT = [0x6f7fb5, 0x58a6a6, 0xe8c547, 0xf2a1a1, 0x8fb37a, 0xb58fd0, PAL.coral, 0xfbfbf7, 0x2f3437];
const PANTS = [0x3b3a42, 0x4a5a78, 0x6b5a4a, 0x2a2524];

// a person is 0.13 tall; part offsets are at scale 1 = 0.44 tall, scaled on the way in
const S = 0.3;
type PartDef = { g: string; off: [number, number, number]; s: [number, number, number]; ch: "legL" | "legR" | "armL" | "armR" | "head" | null; r?: [number, number, number] };
function person(rnd: () => number): { parts: PartDef[]; colors: number[] } {
  const skin = SKIN[Math.floor(rnd() * SKIN.length)], hair = HAIR[Math.floor(rnd() * HAIR.length)];
  const shirt = SHIRT[Math.floor(rnd() * SHIRT.length)], pants = PANTS[Math.floor(rnd() * PANTS.length)];
  const P: PartDef[] = [], C: number[] = [];
  const add = (g: string, off: [number, number, number], s: [number, number, number], c: number, ch: PartDef["ch"] = null, r?: [number, number, number]) => {
    P.push({ g, off, s, ch, r });
    C.push(c);
  };
  add("leg", [-0.032, 0.065, 0], [0.05, 0.13, 0.058], pants, "legL");
  add("leg", [0.032, 0.065, 0], [0.05, 0.13, 0.058], pants, "legR");
  add("box", [-0.032, 0.012, 0.012], [0.055, 0.025, 0.085], 0x2a2524, "legL");
  add("box", [0.032, 0.012, 0.012], [0.055, 0.025, 0.085], 0x2a2524, "legR");
  add("body", [0, 0.2, 0], [0.135, 0.11, 0.115], shirt);
  add("arm", [-0.077, 0.205, 0], [0.034, 0.1, 0.038], shirt, "armL");
  add("arm", [0.077, 0.205, 0], [0.034, 0.1, 0.038], shirt, "armR");
  add("eye", [-0.077, 0.15, 0], [0.034, 0.034, 0.034], skin, "armL");
  add("eye", [0.077, 0.15, 0], [0.034, 0.034, 0.034], skin, "armR");
  add("head", [0, 0.345, 0], [0.19, 0.178, 0.172], skin, "head");
  add("cap", [0, 0.352, -0.006], [0.206, 0.19, 0.204], hair, "head", [-0.32, 0, 0]);
  const st = Math.floor(rnd() * 5);
  if (st === 1) add("box", [0, 0.31, -0.07], [0.19, 0.13, 0.05], hair, "head", [0.12, 0, 0]);
  if (st === 2) add("eye", [0, 0.44, -0.07], [0.075, 0.07, 0.07], hair, "head");
  if (st === 3) add("eye", [0, 0.33, -0.115], [0.055, 0.1, 0.05], hair, "head", [0.35, 0, 0]);
  if (st === 4) {
    const knit = [0xdb6a41, 0x58a6a6, 0xe8c547, 0x6f7fb5][Math.floor(rnd() * 4)];
    add("cap", [0, 0.376, -0.008], [0.222, 0.17, 0.218], knit, "head", [-0.2, 0, 0]);
  }
  add("eye", [-0.036, 0.348, 0.081], [0.021, 0.027, 0.012], 0x221c1c, "head");
  add("eye", [0.036, 0.348, 0.081], [0.021, 0.027, 0.012], 0x221c1c, "head");
  add("eye", [-0.056, 0.324, 0.074], [0.024, 0.013, 0.008], 0xf2a1a1, "head");
  add("eye", [0.056, 0.324, 0.074], [0.024, 0.013, 0.008], 0xf2a1a1, "head");
  if (rnd() < 0.25) add("box", [0, 0.2, -0.07], [0.1, 0.11, 0.05], [PAL.coral, 0x4a6fa5, 0x58a6a6][Math.floor(rnd() * 3)]); // backpack
  return { parts: P, colors: C };
}

type Walker = { path: Path; off: number; speed: number; phase: number; dir: 1 | -1; ping: boolean; parts: { def: PartDef; mesh: THREE.InstancedMesh; idx: number }[] };

export class Life {
  group = new THREE.Group();
  private walkers: Walker[] = [];
  private meshes = new Map<string, THREE.InstancedMesh>();
  private shadow!: THREE.InstancedMesh;
  private boats: { path: Path; off: number; speed: number; size: number }[] = [];
  private trains: { path: Path; off: number; speed: number; cars: number; first: number }[] = [];
  private carBody!: THREE.InstancedMesh;
  private carBand!: THREE.InstancedMesh;
  private carRoof!: THREE.InstancedMesh;
  private boatParts: Record<string, THREE.InstancedMesh> = {};
  private wakeMesh: THREE.InstancedMesh | null = null;
  private sails: { x: number; z: number; r: number; speed: number; phase: number }[] = [];
  private sailHull!: THREE.InstancedMesh;
  private sailCloth!: THREE.InstancedMesh;
  private helis: { cx: number; cz: number; rx: number; rz: number; alt: number; speed: number; phase: number; dir: 1 | -1 }[] = [];
  private heliParts: Record<string, THREE.InstancedMesh> = {};
  private o = new THREE.Object3D();
  private v = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private sc = new THREE.Vector3();

  constructor(walkPaths: WalkPath[], ferries: { pts: THREE.Vector3[]; color: number; size: number; speed: number }[], sailSpots: [number, number][], opts: { mobile: boolean }, rails: { pts: THREE.Vector3[]; color: number; cars: number; speed: number; trains: number }[] = []) {
    const rnd = mulberry32(11);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
    const G: Record<string, THREE.BufferGeometry> = {
      leg: new RoundedBoxGeometry(1, 1, 1, 2, 0.3),
      body: new THREE.CapsuleGeometry(0.5, 0.6, 4, 10),
      arm: new RoundedBoxGeometry(1, 1, 1, 2, 0.35),
      head: new THREE.SphereGeometry(0.5, 14, 10),
      cap: new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      eye: new THREE.SphereGeometry(0.5, 8, 6),
      box: new RoundedBoxGeometry(1, 1, 1, 2, 0.2),
    };

    // ── people: spread over the paths by length and weight ──
    const total = opts.mobile ? 180 : 380;
    const paths = walkPaths.map((p) => new Path(p.pts, p.closed));
    const weight = walkPaths.map((p, i) => Math.max(0.2, paths[i].len) * p.weight);
    const sum = weight.reduce((a, b) => a + b, 0);
    const plans: { w: Walker; plan: ReturnType<typeof person> }[] = [];
    const counts: Record<string, number> = {};
    paths.forEach((p, i) => {
      const n = Math.max(2, Math.round((weight[i] / sum) * total));
      for (let k = 0; k < n; k++) {
        const plan = person(rnd);
        for (const pt of plan.parts) counts[pt.g] = (counts[pt.g] ?? 0) + 1;
        plans.push({ plan, w: { path: p, off: rnd() * p.len * 2, speed: 0.08 + rnd() * 0.05, phase: rnd(), dir: rnd() < 0.5 ? 1 : -1, ping: !p.closed, parts: [] } });
      }
    });
    for (const [g, n] of Object.entries(counts)) {
      const im = new THREE.InstancedMesh(G[g], mat, n);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = g !== "eye";
      im.frustumCulled = false;
      this.meshes.set(g, im);
      this.group.add(im);
    }
    const next: Record<string, number> = {};
    const c = new THREE.Color();
    for (const { w, plan } of plans) {
      plan.parts.forEach((def, i) => {
        const mesh = this.meshes.get(def.g)!;
        const idx = (next[def.g] = (next[def.g] ?? -1) + 1);
        mesh.setColorAt(idx, c.set(plan.colors[i]));
        w.parts.push({ def, mesh, idx });
      });
      this.walkers.push(w);
    }
    this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a2018, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), this.walkers.length);
    this.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadow.frustumCulled = false;
    this.group.add(this.shadow);

    // ── ferries ──
    const mk = (geo: THREE.BufferGeometry, count: number, m: THREE.Material = mat) => {
      const im = new THREE.InstancedMesh(geo, m, count);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = true;
      this.group.add(im);
      return im;
    };
    ferries.forEach((f, i) => this.boats.push({ path: new Path(f.pts), off: i * 0.37 * 3, speed: f.speed, size: f.size }));
    // a double-ended ferry: a hull with a bow at each end, two decks with a band of windows, a wheelhouse, a stack and a mast
    const nB = this.boats.length;
    const bp = (name: string, geo: THREE.BufferGeometry, m?: THREE.Material) => (this.boatParts[name] = mk(geo, Math.max(1, nB), m));
    bp("hull", new RoundedBoxGeometry(0.3, 0.06, 0.11, 2, 0.02));
    bp("bowF", new THREE.ConeGeometry(0.055, 0.09, 8).rotateZ(-Math.PI / 2));
    bp("bowB", new THREE.ConeGeometry(0.055, 0.09, 8).rotateZ(Math.PI / 2));
    bp("deck", new RoundedBoxGeometry(0.27, 0.05, 0.096, 2, 0.015));
    bp("band", new THREE.BoxGeometry(0.25, 0.018, 0.1), new THREE.MeshStandardMaterial({ color: 0x3b3a42, roughness: 0.5 }));
    bp("top", new RoundedBoxGeometry(0.19, 0.036, 0.072, 2, 0.012));
    bp("house", new RoundedBoxGeometry(0.07, 0.032, 0.054, 1, 0.008));
    bp("stack", new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10));
    bp("mast", new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6));
    ferries.forEach((f, i) => {
      for (const k of ["hull", "bowF", "bowB", "top"]) this.boatParts[k].setColorAt(i, c.set(f.color));
      for (const k of ["deck", "house", "mast"]) this.boatParts[k].setColorAt(i, c.set(0xfbf4e8));
      this.boatParts.stack.setColorAt(i, c.set(0x3b3a42));
    });
    // the wake: a soft white wedge on the water behind each boat, longer the faster it goes (phones skip it)
    if (!opts.mobile && nB) {
      this.wakeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), nB);
      this.wakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(this.wakeMesh);
    }

    // ── trains: a few cars each, sliding there and back along their line as one ──
    let nCars = 0;
    for (const r of rails) for (let k = 0; k < r.trains; k++) { this.trains.push({ path: new Path(r.pts), off: (k * 1.7 + 0.4) * (r.cars * 0.15), speed: r.speed, cars: r.cars, first: nCars }); nCars += r.cars; }
    this.carBody = mk(new RoundedBoxGeometry(0.14, 0.052, 0.074, 2, 0.012), Math.max(1, nCars));
    this.carBand = mk(new THREE.BoxGeometry(0.12, 0.02, 0.078), Math.max(1, nCars), new THREE.MeshStandardMaterial({ color: 0xdfeff0, roughness: 0.35 }));
    this.carRoof = mk(new THREE.BoxGeometry(0.13, 0.008, 0.064), Math.max(1, nCars));
    { let i = 0; for (const r of rails) for (let k = 0; k < r.trains * r.cars; k++, i++) { this.carBody.setColorAt(i, c.set(r.color)); this.carRoof.setColorAt(i, c.set(0xc9c6c0)); } }
    if (!nCars) this.carBody.visible = this.carBand.visible = this.carRoof.visible = false;

    // ── sailboats ──
    for (const [x, z] of sailSpots) for (let k = 0; k < 2; k++) this.sails.push({ x, z, r: 0.3 + rnd() * 0.4, speed: 0.12 + rnd() * 0.08, phase: rnd() * 6 });
    this.sailHull = mk(new RoundedBoxGeometry(0.16, 0.04, 0.06, 1, 0.015), this.sails.length);
    const sailGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0.12, 0, 0)]);
    sailGeo.setIndex([0, 1, 2, 2, 1, 0]);
    sailGeo.computeVertexNormals();
    this.sailCloth = mk(sailGeo, this.sails.length, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 }));
    this.sails.forEach((_, i) => this.sailHull.setColorAt(i, c.set([0xffffff, PAL.coral, PAL.sea][i % 3])));

    // ── helicopters: tour choppers circling the harbor past the Statue, and a run up the Hudson ──
    const TOURS: [number, number, number, number, number][] = [[-1.4, 5.4, 3.4, 2.4, 1.5], [-1.4, 5.4, 3.4, 2.4, 1.9], [-4.1, -0.7, 1.3, 5.2, 1.7], [5.2, 2.2, 2.6, 2.0, 2.1]];
    TOURS.forEach(([cx, cz, rx, rz, alt], i) => this.helis.push({ cx, cz, rx, rz, alt, speed: 0.16 + i * 0.03, phase: i * 1.7, dir: i % 2 ? -1 : 1 }));
    const nH = this.helis.length;
    const hp = (name: string, geo: THREE.BufferGeometry, m?: THREE.Material) => (this.heliParts[name] = mk(geo, nH, m));
    hp("body", new THREE.CapsuleGeometry(0.045, 0.1, 4, 10).rotateZ(Math.PI / 2));
    hp("canopy", new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshStandardMaterial({ color: 0xbfe0e2, roughness: 0.3 }));
    hp("tail", new THREE.BoxGeometry(0.2, 0.022, 0.018));
    hp("fin", new THREE.BoxGeometry(0.03, 0.06, 0.008));
    hp("rotor", new THREE.BoxGeometry(0.34, 0.005, 0.02));
    hp("rotor2", new THREE.BoxGeometry(0.02, 0.005, 0.34));
    hp("tailRotor", new THREE.BoxGeometry(0.008, 0.08, 0.012));
    hp("skid", new THREE.BoxGeometry(0.16, 0.006, 0.006));
    hp("skid2", new THREE.BoxGeometry(0.16, 0.006, 0.006));
    this.helis.forEach((_, i) => {
      const col = [PAL.coral, 0xfbfbf7, PAL.sea, 0x2f3437][i % 4];
      for (const k of ["body", "tail", "fin"]) this.heliParts[k].setColorAt(i, c.set(col));
      for (const k of ["rotor", "rotor2", "tailRotor", "skid", "skid2"]) this.heliParts[k].setColorAt(i, c.set(0x3b3a42));
    });
  }

  update(t: number, camDist: number) {
    const { o, v, m4, q, e, sc } = this;
    const showPeople = camDist < 24;
    for (const m of this.meshes.values()) m.visible = showPeople;
    this.shadow.visible = showPeople;
    if (showPeople) {
      // people grow a little as the camera backs off, so they still read as people
      const grow = S * Math.min(1.6, Math.max(1, camDist / 7));
      const base = new THREE.Matrix4(), local = new THREE.Matrix4(), pivot = new THREE.Matrix4();
      this.walkers.forEach((w, i) => {
        let d = w.off + t * w.speed * w.dir, back = false;
        if (w.ping) ({ d, back } = pingPong(d, w.path.len));
        let ang = w.path.at(d, v);
        if (back !== w.dir < 0) ang += Math.PI;
        const ph = t * 7 + w.phase * 20, swing = Math.sin(ph), bob = Math.abs(Math.sin(ph)) * 0.012;
        // the walker's frame: at v, facing along the path (+z forward in part space)
        base.compose(v, q.setFromEuler(e.set(0, -ang + Math.PI / 2, 0)), sc.set(grow, grow, grow));
        for (const { def, mesh, idx } of w.parts) {
          let rx = 0, rz = 0, py = 0;
          const ry = 0;
          if (def.ch === "legL" || def.ch === "legR") { rx = swing * 0.55 * (def.ch === "legL" ? 1 : -1); py = 0.13; }
          else if (def.ch === "armL" || def.ch === "armR") { rx = swing * 0.45 * (def.ch === "armL" ? -1 : 1); py = 0.255; }
          else if (def.ch === "head") { rz = Math.sin(ph * 0.5) * 0.04; py = 0.3; }
          // rotate the part about its pivot (hip / shoulder / neck), then lift the body by the bob
          pivot.makeTranslation(0, py + bob, 0).multiply(m4.makeRotationFromEuler(e.set(rx, ry, rz))).multiply(local.makeTranslation(def.off[0], def.off[1] - py, def.off[2]));
          if (def.r) pivot.multiply(m4.makeRotationFromEuler(e.set(def.r[0], def.r[1], def.r[2])));
          pivot.multiply(m4.makeScale(def.s[0], def.s[1], def.s[2]));
          m4.multiplyMatrices(base, pivot);
          mesh.setMatrixAt(idx, m4);
        }
        o.position.set(v.x, v.y + 0.004, v.z);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(0.22 * grow);
        o.updateMatrix();
        this.shadow.setMatrixAt(i, o.matrix);
      });
      for (const m of this.meshes.values()) m.instanceMatrix.needsUpdate = true;
      this.shadow.instanceMatrix.needsUpdate = true;
    }

    // ferries: there and back on their route, slowing into each dock and holding there a moment before turning round
    const B = this.boatParts, bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), be = new THREE.Euler(), bs = new THREE.Vector3(), bl = new THREE.Matrix4();
    this.boats.forEach((b, i) => {
      const dwell = b.speed * 3; // three seconds at the slip, in path units
      const cyc = b.path.len + 2 * dwell;
      const { d: raw, back } = pingPong(b.off + t * b.speed, cyc);
      const f = Math.min(1, Math.max(0, (raw - dwell) / b.path.len));
      const eased = f - 0.1 * Math.sin(2 * Math.PI * f); // gentle out of the slip, full speed mid-river, gentle in
      const rate = raw < dwell || raw > cyc - dwell ? 0 : 1 - 0.2 * Math.PI * Math.cos(2 * Math.PI * f); // the speed, 0..1.6
      let ang = b.path.at(eased * b.path.len, v);
      if (back) ang += Math.PI;
      // a little heel into the turn and a bob on the swell
      bm.compose(v.set(v.x, WATER_Y + 0.2 + Math.sin(t * 2 + i) * 0.004, v.z), bq.setFromEuler(be.set(Math.sin(t * 1.3 + i) * 0.03, -ang, 0.02 * rate)), bs.setScalar(b.size));
      const put = (k: string, x: number, y: number, z: number) => B[k].setMatrixAt(i, bl.copy(bm).multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
      put("hull", 0, 0, 0);
      put("bowF", 0.17, 0, 0);
      put("bowB", -0.17, 0, 0);
      put("deck", 0, 0.052, 0);
      put("band", 0, 0.055, 0);
      put("top", 0, 0.094, 0);
      put("house", 0, 0.128, 0);
      put("stack", -0.045, 0.135, 0);
      put("mast", 0.06, 0.16, 0);
      if (this.wakeMesh) {
        // the wedge trails the boat, stretched by its speed, and folds away while it sits at the slip
        const len = Math.max(0.05, rate) * 0.9, dir = back ? 1 : -1;
        this.wakeMesh.setMatrixAt(i, bl.copy(bm).multiply(new THREE.Matrix4().makeTranslation(dir * (0.2 + 0.2 * len), -0.19, 0)).multiply(new THREE.Matrix4().makeScale(len, 1, 0.8 + 0.4 * len)));
      }
    });
    for (const m of Object.values(B)) m.instanceMatrix.needsUpdate = true;
    if (this.wakeMesh) this.wakeMesh.instanceMatrix.needsUpdate = true;

    // trains: the whole train ping-pongs within the line, each car on the track at its own distance
    this.trains.forEach((tr) => {
      const span = (tr.cars - 1) * 0.15;
      const { d } = pingPong(tr.off + t * tr.speed, tr.path.len - span);
      for (let k = 0; k < tr.cars; k++) {
        const ang = tr.path.at(d + k * 0.15, v);
        const y0 = v.y, x0 = v.x, z0 = v.z;
        tr.path.at(d + k * 0.15 + 0.03, v);
        const pitch = Math.atan2(v.y - y0, Math.hypot(v.x - x0, v.z - z0) || 1); // nose up the ramp, down into the tunnel
        v.set(x0, y0, z0);
        o.position.copy(v);
        o.rotation.set(0, -ang, pitch);
        o.scale.setScalar(1);
        o.updateMatrix();
        this.carBody.setMatrixAt(tr.first + k, o.matrix);
        o.position.y += 0.008;
        o.updateMatrix();
        this.carBand.setMatrixAt(tr.first + k, o.matrix);
        o.position.y += 0.022;
        o.updateMatrix();
        this.carRoof.setMatrixAt(tr.first + k, o.matrix);
      }
    });
    this.carBody.instanceMatrix.needsUpdate = this.carBand.instanceMatrix.needsUpdate = this.carRoof.instanceMatrix.needsUpdate = true;

    // sailboats circle their spot, heeling a little
    this.sails.forEach((s, i) => {
      const a = s.phase + t * s.speed;
      const x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r * 0.7;
      const ang = Math.atan2(Math.cos(a) * s.r * 0.7, -Math.sin(a) * s.r);
      o.position.set(x, WATER_Y + 0.195 + Math.sin(t * 2 + i) * 0.003, z);
      o.rotation.set(0.12, -ang, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      this.sailHull.setMatrixAt(i, o.matrix);
      o.position.y += 0.02;
      o.updateMatrix();
      this.sailCloth.setMatrixAt(i, o.matrix);
    });
    this.sailHull.instanceMatrix.needsUpdate = this.sailCloth.instanceMatrix.needsUpdate = true;

    // helicopters: an oval tour, nose along the path, banking into the turn, rotors a blur
    const H = this.heliParts, hm = new THREE.Matrix4(), hq = new THREE.Quaternion(), he = new THREE.Euler(), hs = new THREE.Vector3(1, 1, 1);
    const local = new THREE.Matrix4();
    this.helis.forEach((h, i) => {
      const a = h.phase + t * h.speed * h.dir;
      const x = h.cx + Math.cos(a) * h.rx, z = h.cz + Math.sin(a) * h.rz;
      const dx = -Math.sin(a) * h.rx * h.dir, dz = Math.cos(a) * h.rz * h.dir;
      const ang = Math.atan2(dz, dx);
      const bob = Math.sin(t * 1.7 + i) * 0.02;
      hm.compose(v.set(x, h.alt + bob, z), hq.setFromEuler(he.set(0, -ang, 0)), hs);
      // bank toward the inside of the turn, nose a touch down
      hm.multiply(local.makeRotationFromEuler(he.set(-0.22 * h.dir, 0, -0.08)));
      const put = (k: string, tx: number, ty: number, tz: number, ry = 0) => {
        H[k].setMatrixAt(i, local.copy(hm).multiply(new THREE.Matrix4().makeTranslation(tx, ty, tz)).multiply(new THREE.Matrix4().makeRotationY(ry)));
      };
      put("body", 0, 0, 0);
      put("canopy", 0.06, 0.01, 0);
      put("tail", -0.14, 0.01, 0);
      put("fin", -0.23, 0.04, 0);
      put("rotor", 0, 0.06, 0, t * 40 + i);
      put("rotor2", 0, 0.06, 0, t * 40 + i);
      H.tailRotor.setMatrixAt(i, local.copy(hm).multiply(new THREE.Matrix4().makeTranslation(-0.23, 0.03, 0.012)).multiply(new THREE.Matrix4().makeRotationZ(t * 50 + i)));
      put("skid", 0, -0.05, 0.035);
      put("skid2", 0, -0.05, -0.035);
    });
    for (const m of Object.values(H)) m.instanceMatrix.needsUpdate = true;
  }
}
