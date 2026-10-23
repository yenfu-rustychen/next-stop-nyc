/**
 * Everything that moves in clay NYC besides the trains: chibi people walking the scenes,
 * cabs on the avenues and bridges, ferries and sailboats, planes circling the airports.
 * Each kind is a handful of InstancedMeshes updated every frame.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { landOf } from "@/lib/land";
import { PAL, TOP, toXZ } from "@/lib/city3d-kit";
import { AIRPORTS, FERRIES, ROADS, SAIL_SPOTS, llToV } from "@/lib/city3d-scenes";

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

const SHIRTS = [PAL.coral, PAL.sea, PAL.yellow, PAL.lilac, PAL.pink, 0x2f3437, 0xffffff, 0x71806a, 0x3e7c8c];
const SKIN = [0xf1c9a5, 0xe0ac86, 0xc68a62, 0x9a6544, 0x6e4630, 0xf6d7bd];
const HAIR = [0x211d1d, 0x3b2a20, 0x6b4a2f, 0xc89b5a, 0x8a8a8a, 0x211d1d];

type Walker = { path: Path; off: number; speed: number; phase: number; dir: 1 | -1; ping: boolean };

export class Life {
  group = new THREE.Group();
  private walkers: Walker[] = [];
  private parts: Record<string, THREE.InstancedMesh> = {};
  private cars: { path: Path; off: number; speed: number; lane: number }[] = [];
  private carBody!: THREE.InstancedMesh;
  private carTop!: THREE.InstancedMesh;
  private boats: { path: Path; off: number; speed: number; size: number }[] = [];
  private boatHull!: THREE.InstancedMesh;
  private boatCabin!: THREE.InstancedMesh;
  private sails: { x: number; z: number; r: number; speed: number; phase: number }[] = [];
  private sailHull!: THREE.InstancedMesh;
  private sailCloth!: THREE.InstancedMesh;
  private planes: { x: number; z: number; heading: number; phase: number }[] = [];
  private planeBody!: THREE.InstancedMesh;
  private planeWing!: THREE.InstancedMesh;
  private o = new THREE.Object3D();
  private v = new THREE.Vector3();

  constructor(walkPaths: THREE.Vector3[][], opts: { mobile: boolean }) {
    const rnd = mulberry32(11);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });

    // ── people ──
    const total = opts.mobile ? 150 : 280;
    const paths = walkPaths.map((p) => new Path(p, p[0].distanceTo(p[p.length - 1]) < 0.01));
    const weight = paths.map((p) => Math.max(0.2, p.len));
    const sum = weight.reduce((a, b) => a + b, 0);
    paths.forEach((p, i) => {
      const n = Math.max(2, Math.round((weight[i] / sum) * total));
      for (let k = 0; k < n; k++)
        this.walkers.push({ path: p, off: rnd() * p.len * 2, speed: 0.028 + rnd() * 0.016, phase: rnd(), dir: rnd() < 0.5 ? 1 : -1, ping: !p.closed });
    });
    const N = this.walkers.length;
    const mk = (name: string, geo: THREE.BufferGeometry, count: number, m: THREE.Material = mat, shadow = true) => {
      const im = new THREE.InstancedMesh(geo, m, count);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.castShadow = shadow;
      this.parts[name] = im;
      this.group.add(im);
      return im;
    };
    const legs = mk("legs", new THREE.BoxGeometry(0.011, 0.03, 0.012), N * 2);
    const arms = mk("arms", new THREE.BoxGeometry(0.008, 0.026, 0.008), N * 2);
    const body = mk("body", new RoundedBoxGeometry(0.036, 0.04, 0.028, 2, 0.01), N);
    const head = mk("head", new THREE.SphereGeometry(0.025, 12, 10), N);
    const hair = mk("hair", new THREE.SphereGeometry(0.0265, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), N);
    mk("shadow", new THREE.CircleGeometry(0.022, 12).rotateX(-Math.PI / 2), N, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }), false);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const shirt = SHIRTS[Math.floor(rnd() * SHIRTS.length)], skin = SKIN[Math.floor(rnd() * SKIN.length)], pants = [0x2f3437, 0x3e5a7a, 0x6b5a4a, 0x211d1d][Math.floor(rnd() * 4)];
      legs.setColorAt(i * 2, c.set(pants));
      legs.setColorAt(i * 2 + 1, c.set(pants));
      arms.setColorAt(i * 2, c.set(shirt));
      arms.setColorAt(i * 2 + 1, c.set(shirt));
      body.setColorAt(i, c.set(shirt));
      head.setColorAt(i, c.set(skin));
      hair.setColorAt(i, c.set(rnd() < 0.15 ? PAL.yellow : HAIR[Math.floor(rnd() * HAIR.length)]));
    }

    // ── cabs and cars ── (roads sampled densely; over water they ride up on the bridge deck)
    const roads = ROADS.map((r) => {
      const raw = llToV(r, TOP);
      const dense: THREE.Vector3[] = [];
      for (let i = 0; i < raw.length - 1; i++) {
        const steps = Math.max(1, Math.ceil(raw[i].distanceTo(raw[i + 1]) / 0.08));
        for (let k = 0; k < steps; k++) dense.push(raw[i].clone().lerp(raw[i + 1], k / steps));
      }
      dense.push(raw[raw.length - 1].clone());
      for (const p of dense) {
        const lat = 40.72 - p.z / 111.32, lon = -73.94 + p.x / 84.3;
        p.y = TOP + (landOf(lat, lon) >= 0 ? 0.018 : 0.1);
      }
      return new Path(dense);
    });
    this.roadRibbons(roads);
    const carCount = opts.mobile ? 60 : 110;
    for (let i = 0; i < carCount; i++) {
      const path = roads[i % roads.length];
      this.cars.push({ path, off: rnd() * path.len * 2, speed: 0.22 + rnd() * 0.12, lane: 0.018 });
    }
    this.carBody = mk("carBody", new RoundedBoxGeometry(0.075, 0.03, 0.038, 2, 0.01), carCount);
    this.carTop = mk("carTop", new RoundedBoxGeometry(0.042, 0.022, 0.032, 2, 0.008), carCount);
    for (let i = 0; i < carCount; i++) {
      const col = rnd() < 0.45 ? PAL.taxi : [0xffffff, 0x3e5a7a, PAL.coral, 0x2f3437, PAL.sea, 0xd9cdbd][Math.floor(rnd() * 6)];
      this.carBody.setColorAt(i, c.set(col));
      this.carTop.setColorAt(i, c.set(col === PAL.taxi ? 0xfff3c4 : 0xe8eef0));
    }

    // ── ferries ──
    FERRIES.forEach((f, i) => {
      const path = new Path(llToV(f.path, 0.02));
      this.boats.push({ path, off: i * 0.37 * path.len, speed: f.speed, size: f.size });
    });
    this.boatHull = mk("boatHull", new RoundedBoxGeometry(0.16, 0.035, 0.06, 2, 0.015), this.boats.length);
    this.boatCabin = mk("boatCabin", new RoundedBoxGeometry(0.09, 0.03, 0.045, 2, 0.01), this.boats.length);
    FERRIES.forEach((f, i) => {
      this.boatHull.setColorAt(i, c.set(f.color));
      this.boatCabin.setColorAt(i, c.set(0xfbf4e8));
    });

    // ── sailboats ──
    for (const [la, lo] of SAIL_SPOTS) {
      const [x, z] = toXZ(la, lo);
      for (let k = 0; k < 2; k++) this.sails.push({ x, z, r: 0.25 + rnd() * 0.35, speed: 0.05 + rnd() * 0.05, phase: rnd() * 6 });
    }
    this.sailHull = mk("sailHull", new RoundedBoxGeometry(0.07, 0.02, 0.026, 1, 0.008), this.sails.length);
    const sailGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.05, 0, 0)]);
    sailGeo.setIndex([0, 1, 2, 2, 1, 0]);
    sailGeo.computeVertexNormals();
    this.sailCloth = mk("sailCloth", sailGeo, this.sails.length, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 }));
    this.sails.forEach((_, i) => this.sailHull.setColorAt(i, c.set([0xffffff, PAL.coral, PAL.sea][i % 3])));

    // ── planes ──
    for (const a of AIRPORTS) {
      const [x, z] = toXZ(a.lat, a.lon);
      for (let k = 0; k < 2; k++) this.planes.push({ x, z, heading: a.heading, phase: k * 0.5 });
      // the runway
      const rw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.01, 0.09), new THREE.MeshStandardMaterial({ color: 0xa9a39a, roughness: 0.9 }));
      rw.position.set(x, TOP + 0.006, z);
      rw.rotation.y = -a.heading;
      rw.receiveShadow = true;
      this.group.add(rw);
    }
    this.planeBody = mk("planeBody", new THREE.CapsuleGeometry(0.018, 0.13, 4, 8).rotateZ(Math.PI / 2), this.planes.length);
    this.planeWing = mk("planeWing", new THREE.BoxGeometry(0.035, 0.006, 0.17), this.planes.length);
    this.planes.forEach((_, i) => {
      this.planeBody.setColorAt(i, c.set(0xfbfbfb));
      this.planeWing.setColorAt(i, c.set(i % 2 ? PAL.coral : 0x3e6db0));
    });
  }

  /** soft road ribbons on land (bridges already have decks) */
  private roadRibbons(roads: Path[]) {
    const pos: number[] = [];
    const w = 0.035;
    for (const r of roads)
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1];
        if (a.y > TOP + 0.05 || b.y > TOP + 0.05) continue;
        const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * w, nz = (dx / l) * w, y = TOP + 0.005;
        pos.push(a.x + nx, y, a.z + nz, b.x + nx, y, b.z + nz, b.x - nx, y, b.z - nz, a.x + nx, y, a.z + nz, b.x - nx, y, b.z - nz, a.x - nx, y, a.z - nz);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.receiveShadow = true;
    this.group.add(m);
  }

  update(t: number, camDist: number) {
    const o = this.o, v = this.v;
    // people: only worth drawing up close
    const showPeople = camDist < 26;
    for (const k of ["legs", "arms", "body", "head", "hair", "shadow"]) this.parts[k].visible = showPeople;
    if (showPeople) {
      const grow = Math.min(1.45, Math.max(1, camDist / 14));
      this.walkers.forEach((w, i) => {
        let d = w.off + t * w.speed * w.dir, back = false;
        if (w.ping) ({ d, back } = pingPong(d, w.path.len));
        let ang = w.path.at(d, v);
        if (back !== (w.dir < 0)) ang += Math.PI;
        const ph = t * 9 + w.phase * 20, bob = Math.abs(Math.sin(ph)) * 0.003, swing = Math.sin(ph);
        const put = (name: string, idx: number, dx: number, dy: number, rx = 0) => {
          // offsets are in the walker's own frame (x forward)
          const c = Math.cos(-ang), s = Math.sin(-ang);
          o.position.set(v.x + (dx * c) * grow, v.y + dy * grow, v.z - dx * s * grow);
          o.rotation.set(0, -ang, rx);
          o.scale.setScalar(grow);
          o.updateMatrix();
          this.parts[name].setMatrixAt(idx, o.matrix);
        };
        // legs swing forward/back around the hip
        for (const [side, sgn] of [[0, 1], [1, -1]] as const) {
          const a = swing * 0.55 * sgn;
          const lx = Math.sin(a) * 0.012, lz = side ? 0.008 : -0.008;
          o.position.set(v.x, v.y, v.z);
          o.rotation.set(0, -ang, -a);
          o.scale.setScalar(grow);
          o.updateMatrix();
          const m = o.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(lx * 0, 0.015 + bob, lz));
          this.parts.legs.setMatrixAt(i * 2 + side, m);
          const am = new THREE.Matrix4().compose(new THREE.Vector3(v.x, v.y, v.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ang, swing * 0.45 * -sgn)), new THREE.Vector3(grow, grow, grow)).multiply(new THREE.Matrix4().makeTranslation(0, 0.05 + bob, side ? 0.023 : -0.023));
          this.parts.arms.setMatrixAt(i * 2 + side, am);
        }
        put("body", i, 0, 0.05 + bob);
        put("head", i, 0, 0.093 + bob);
        put("hair", i, -0.002, 0.097 + bob);
        put("shadow", i, 0, 0.002);
      });
      for (const k of ["legs", "arms", "body", "head", "hair", "shadow"]) this.parts[k].instanceMatrix.needsUpdate = true;
    }

    // cabs: there and back on their road, each direction in its own lane
    const showCars = camDist < 70;
    this.carBody.visible = this.carTop.visible = showCars;
    if (showCars) {
      this.cars.forEach((car, i) => {
        const { d, back } = pingPong(car.off + t * car.speed, car.path.len);
        let ang = car.path.at(d, v);
        if (back) ang += Math.PI;
        const lane = (back ? -1 : 1) * car.lane;
        v.x += -Math.sin(ang) * lane;
        v.z += Math.cos(ang) * lane;
        o.position.set(v.x, v.y + 0.015, v.z);
        o.rotation.set(0, -ang, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        this.carBody.setMatrixAt(i, o.matrix);
        o.position.y += 0.022;
        o.position.x -= Math.cos(ang) * 0.006;
        o.position.z -= Math.sin(ang) * 0.006;
        o.updateMatrix();
        this.carTop.setMatrixAt(i, o.matrix);
      });
      this.carBody.instanceMatrix.needsUpdate = this.carTop.instanceMatrix.needsUpdate = true;
    }

    // ferries
    this.boats.forEach((b, i) => {
      const { d, back } = pingPong(b.off + t * b.speed, b.path.len);
      let ang = b.path.at(d, v);
      if (back) ang += Math.PI;
      o.position.set(v.x, 0.02 + Math.sin(t * 2 + i) * 0.004, v.z);
      o.rotation.set(Math.sin(t * 1.3 + i) * 0.03, -ang, 0);
      o.scale.setScalar(b.size);
      o.updateMatrix();
      this.boatHull.setMatrixAt(i, o.matrix);
      o.position.y += 0.03 * b.size;
      o.updateMatrix();
      this.boatCabin.setMatrixAt(i, o.matrix);
    });
    this.boatHull.instanceMatrix.needsUpdate = this.boatCabin.instanceMatrix.needsUpdate = true;

    // sailboats circle their spot, heeling a little
    this.sails.forEach((s, i) => {
      const a = s.phase + t * s.speed;
      const x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r * 0.7;
      const ang = Math.atan2(Math.cos(a) * s.r * 0.7, -Math.sin(a) * s.r);
      o.position.set(x, 0.015 + Math.sin(t * 2 + i) * 0.003, z);
      o.rotation.set(0.12, -ang, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      this.sailHull.setMatrixAt(i, o.matrix);
      o.position.y += 0.01;
      o.updateMatrix();
      this.sailCloth.setMatrixAt(i, o.matrix);
    });
    this.sailHull.instanceMatrix.needsUpdate = this.sailCloth.instanceMatrix.needsUpdate = true;

    // planes: take off down the runway, climb out, swing around high, come back in to land
    this.planes.forEach((p, i) => {
      const u = (t * 0.018 + p.phase) % 1, th = Math.PI + u * Math.PI * 2;
      const A = 3.2, B = 1.5;
      const cx = p.x + Math.cos(p.heading) * A, cz = p.z + Math.sin(p.heading) * A;
      const lx = Math.cos(th) * A, lz = Math.sin(th) * B;
      const x = cx + lx * Math.cos(p.heading) - lz * Math.sin(p.heading), z = cz + lx * Math.sin(p.heading) + lz * Math.cos(p.heading);
      const alt = TOP + 0.05 + 2.4 * Math.pow((1 + Math.cos(th)) / 2, 0.8);
      const dx = -Math.sin(th) * A, dz = Math.cos(th) * B;
      const hx = dx * Math.cos(p.heading) - dz * Math.sin(p.heading), hz = dx * Math.sin(p.heading) + dz * Math.cos(p.heading);
      const ang = Math.atan2(hz, hx);
      o.position.set(x, alt, z);
      o.rotation.set(-0.25 * Math.sin(th), -ang, 0.08 * Math.cos(th));
      o.scale.setScalar(1.6);
      o.updateMatrix();
      this.planeBody.setMatrixAt(i, o.matrix);
      this.planeWing.setMatrixAt(i, o.matrix);
    });
    this.planeBody.instanceMatrix.needsUpdate = this.planeWing.instanceMatrix.needsUpdate = true;
  }
}
