/**
 * The city's calendar and its weather: holiday themes (ghosts over the boroughs for Halloween, parade balloons
 * down Manhattan for Thanksgiving, Santa's sleigh at Christmas, fireworks on New Year's Eve and the Fourth) and
 * live weather (rain, snow, an overcast light). Static touches go into the kit at build; the moving parts live
 * in one group updated every frame.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit, TOP } from "@/lib/city3d-kit";
import { ISLANDS, islandAt } from "@/lib/city3d-world";
import { LANDMARKS, landmarkById } from "@/lib/city3d-scenes";

export type Theme = "halloween" | "thanksgiving" | "christmas" | "newyear" | "july4" | null;
export type Weather = "clear" | "cloudy" | "rain" | "snow";
export const THEMES: Theme[] = ["halloween", "thanksgiving", "christmas", "newyear", "july4"];

/**
 * Which theme a NYC date (YYYY-MM-DD) falls in. Each holiday builds up for a week and lingers a few days after;
 * the seasons that already run for weeks (December) stay whole, and no two overlap:
 * Halloween Oct 24 – Nov 2 · Thanksgiving the week before the fourth Thursday through the Sunday after ·
 * Christmas Dec 1 – 26 · New Year Dec 27 – Jan 7 · the Fourth Jun 27 – Jul 7.
 */
export function themeFor(date: string): Theme {
  const [y, m, d] = date.split("-").map(Number);
  if ((m === 10 && d >= 24) || (m === 11 && d <= 2)) return "halloween";
  if ((m === 6 && d >= 27) || (m === 7 && d <= 7)) return "july4";
  if ((m === 12 && d >= 27) || (m === 1 && d <= 7)) return "newyear";
  if (m === 12) return "christmas";
  if (m === 11) {
    const first = new Date(Date.UTC(y, 10, 1)).getUTCDay(); // 0 = Sunday
    const thu = 1 + ((4 - first + 7) % 7) + 21; // the fourth Thursday
    if (d >= thu - 7 && d <= thu + 3) return "thanksgiving";
  }
  return null;
}
/** the National Weather Service's short forecast, read as one of four looks */
export function weatherFor(short: string | null | undefined): Weather {
  const s = (short ?? "").toLowerCase();
  if (/snow|sleet|flurr|wintry|blizzard/.test(s)) return "snow";
  if (/rain|shower|drizzle|thunder|storm/.test(s)) return "rain";
  if (/overcast|cloudy|fog|haze|mist/.test(s) && !/partly|mostly sunny/.test(s)) return "cloudy";
  return "clear";
}
/** the Empire State's colours for a theme night (special dates in the city's own table still win) */
export const THEME_LIGHTS: Record<NonNullable<Theme>, [number, number, number]> = {
  halloween: [0xff8a2e, 0xff8a2e, 0xff8a2e],
  thanksgiving: [0xff8a2e, 0xffd23b, 0xff3b3b],
  christmas: [0xff3b3b, 0x2ec27e, 0xff3b3b],
  newyear: [0xffffff, 0xffd23b, 0xffffff],
  july4: [0xff3b3b, 0xffffff, 0x3a6fe8],
};

/** Static decorations, into the kit at build: pumpkins on every scene for Halloween, lit trees in the parks at Christmas, the ball over Times Square for New Year's. */
export function buildSeasonal(kit: Kit, theme: Theme) {
  if (!theme) return;
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  if (theme === "halloween") {
    // three jack-o'-lanterns at the edge of every scene, one lit face each
    for (const l of LANDMARKS) {
      for (let i = 0; i < 3; i++) {
        const a = rnd() * Math.PI * 2, r = l.radius * 0.55 + rnd() * 0.2;
        const x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r, s = 0.06 + rnd() * 0.03;
        kit.add("sphere", [x, TOP + s * 0.5, z], [s * 1.15, s, s * 1.15], 0xe8702a);
        kit.add("cyl", [x, TOP + s * 1.05, z], [s * 0.2, s * 0.25, s * 0.2], 0x4f6b3a);
        kit.add("glow", [x + Math.cos(a) * s * 0.52, TOP + s * 0.5, z + Math.sin(a) * s * 0.52], [s * 0.5, s * 0.35, 0.006], 0xffd27a, -a - Math.PI / 2);
      }
    }
  }
  if (theme === "christmas") {
    // a tall lit tree in each big park, a star on top, lights spiralling down
    for (const id of ["central", "prospect", "unisphere", "snug"]) {
      const l = landmarkById.get(id);
      if (!l) continue;
      const x = l.x + 0.45, z = l.z + 0.45, H = 0.9;
      kit.add("cyl", [x, TOP + 0.05, z], [0.06, 0.1, 0.06], 0x6b4a2a);
      for (let t = 0; t < 3; t++) kit.add("cone", [x, TOP + 0.3 + t * 0.22, z], [0.5 - t * 0.12, 0.4, 0.5 - t * 0.12], [0x2f6b3a, 0x357a42, 0x3c8a4a][t]);
      for (let i = 0; i < 18; i++) {
        const u = i / 18, a = u * Math.PI * 5, r = 0.24 * (1 - u) + 0.03;
        kit.add("glowsphere", [x + Math.cos(a) * r, TOP + 0.18 + u * (H - 0.2), z + Math.sin(a) * r], [0.03, 0.03, 0.03], [0xff3b3b, 0xffd23b, 0x3a9bff, 0x2ec27e, 0xffffff][i % 5]);
      }
      kit.add("glowsphere", [x, TOP + H + 0.02, z], [0.07, 0.07, 0.07], 0xffe28a); // the star
    }
    // wreaths on the Grand Central and Empire State fronts
    for (const [id, dz, y] of [["grandcentral", 0.6, 0.45], ["empire", 0.38, 0.3]] as [string, number, number][]) {
      const l = landmarkById.get(id);
      if (l) kit.add("torus", [l.x, TOP + y, l.z + dz], [0.16, 0.16, 0.16], 0x2f6b3a, 0, 0, 0);
    }
  }
  if (theme === "newyear") {
    const l = landmarkById.get("times");
    if (l) {
      kit.add("cyl", [l.x, TOP + 1.0, l.z - 0.3], [0.02, 2.0, 0.02], 0x8a8a8a); // the pole
      kit.add("glowsphere", [l.x, TOP + 1.95, l.z - 0.3], [0.16, 0.16, 0.16], 0xfff3c4); // the ball
    }
  }
}

const CENTER = new THREE.Vector3(3, 0, 2);

/** The moving parts: holiday actors and the weather, updated every frame. */
export class Seasonal {
  group = new THREE.Group();
  private theme: Theme = null;
  private weather: Weather = "clear";
  private actors: THREE.Object3D[] = [];
  private tick: ((t: number, dt: number, night: number) => void) | null = null;
  private precip: { pts: THREE.Points; off: Float32Array; kind: Weather; n: number; box: number } | null = null;

  constructor(theme: Theme, private mobile: boolean) {
    this.setTheme(theme);
  }

  setTheme(theme: Theme) {
    if (theme === this.theme && this.actors.length) return;
    for (const a of this.actors) { this.group.remove(a); a.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); } }); }
    this.actors = [];
    this.tick = null;
    this.theme = theme;
    if (theme === "halloween") this.ghosts();
    else if (theme === "thanksgiving") this.balloons();
    else if (theme === "christmas") this.santa();
    else if (theme === "newyear" || theme === "july4") this.fireworks(theme);
  }

  setWeather(w: Weather) {
    if (w === this.weather && (this.precip || (w !== "rain" && w !== "snow"))) return;
    this.weather = w;
    if (this.precip) { this.group.remove(this.precip.pts); this.precip.pts.geometry.dispose(); (this.precip.pts.material as THREE.Material).dispose(); this.precip = null; }
    if (w !== "rain" && w !== "snow") return;
    const n = w === "rain" ? (this.mobile ? 700 : 1600) : this.mobile ? 500 : 1100, box = 7;
    const off = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { off[i * 3] = (Math.random() - 0.5) * 2 * box; off[i * 3 + 1] = Math.random() * 6; off[i * 3 + 2] = (Math.random() - 0.5) * 2 * box; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const mat = new THREE.PointsMaterial({ color: w === "rain" ? 0xd6e6ec : 0xffffff, size: w === "rain" ? 0.035 : 0.07, transparent: true, opacity: w === "rain" ? 0.45 : 0.85, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.group.add(pts);
    this.precip = { pts, off, kind: w, n, box };
  }

  update(t: number, dt: number, center: THREE.Vector3, night: number) {
    this.tick?.(t, dt, night);
    if (this.precip) {
      const { pts, off, kind, n, box } = this.precip;
      const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
      const fall = kind === "rain" ? 7.5 : 0.9;
      for (let i = 0; i < n; i++) {
        off[i * 3 + 1] -= fall * dt;
        if (kind === "snow") off[i * 3] += Math.sin(t * 0.8 + i) * 0.25 * dt;
        if (off[i * 3 + 1] < 0) { off[i * 3 + 1] += 6; off[i * 3] = (Math.random() - 0.5) * 2 * box; off[i * 3 + 2] = (Math.random() - 0.5) * 2 * box; }
        pos.setXYZ(i, center.x + off[i * 3], TOP + off[i * 3 + 1], center.z + off[i * 3 + 2]);
      }
      pos.needsUpdate = true;
    }
  }

  // ── Halloween: ghosts drifting in loops over every borough ──
  private ghosts() {
    const n = this.mobile ? 6 : 10;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, roughness: 0.9 });
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 10), mat, n);
    const sheet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.17, 0.3, 10, 1, true), mat, n);
    const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: 0x2a2524 }), n * 2);
    for (const m of [head, sheet, eyes]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; this.group.add(m); this.actors.push(m); }
    const tours = Array.from({ length: n }, (_, i) => { const isl = ISLANDS[i % ISLANDS.length]; return { cx: isl.x, cz: isl.z, rx: isl.rx * (0.5 + (i % 3) * 0.15), rz: isl.rz * (0.5 + ((i + 1) % 3) * 0.15), alt: TOP + 1.3 + (i % 4) * 0.3, speed: 0.12 + (i % 5) * 0.025, phase: i * 1.3, dir: i % 2 ? -1 : 1 }; });
    const o = new THREE.Object3D(), m = new THREE.Matrix4();
    this.tick = (t) => {
      tours.forEach((h, i) => {
        const a = h.phase + t * h.speed * h.dir;
        const x = h.cx + Math.cos(a) * h.rx, z = h.cz + Math.sin(a) * h.rz;
        const ang = Math.atan2(Math.cos(a) * h.rz * h.dir, -Math.sin(a) * h.rx * h.dir);
        const bob = Math.sin(t * 1.6 + i) * 0.08;
        o.position.set(x, h.alt + bob, z);
        o.rotation.set(0.15, -ang, Math.sin(t * 0.9 + i) * 0.1);
        o.scale.setScalar(1);
        o.updateMatrix();
        head.setMatrixAt(i, o.matrix);
        sheet.setMatrixAt(i, m.copy(o.matrix).multiply(new THREE.Matrix4().makeTranslation(0, -0.2, 0)));
        for (const s of [-1, 1]) eyes.setMatrixAt(i * 2 + (s + 1) / 2, m.copy(o.matrix).multiply(new THREE.Matrix4().makeTranslation(s * 0.05, 0.02, 0.11)));
      });
      head.instanceMatrix.needsUpdate = sheet.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = true;
    };
  }

  // ── Thanksgiving: parade balloons drifting down Manhattan, from the park to Herald Square ──
  private balloons() {
    const man = ISLANDS.find((i) => i.id === "manhattan")!;
    const A = islandAt(man, 0.1, -3.3), B = islandAt(man, -0.2, 0.5);
    const n = 5, cols = [0xffd23b, 0xff3b5c, 0x3a9bff, 0x2ec27e, 0xff8fc8];
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
    const body = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 14, 12), mat, n);
    const top = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 10), mat, n);
    const strings = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), new THREE.MeshBasicMaterial({ color: 0x3b3a42 }), n * 2);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { body.setColorAt(i, c.set(cols[i])); top.setColorAt(i, c.set(cols[(i + 2) % n])); }
    for (const m of [body, top, strings]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; this.group.add(m); this.actors.push(m); }
    const o = new THREE.Object3D();
    this.tick = (t) => {
      for (let i = 0; i < n; i++) {
        const s = ((t * 0.012 + i / n) % 1), x = A[0] + (B[0] - A[0]) * s + Math.sin(t * 0.5 + i) * 0.12, z = A[1] + (B[1] - A[1]) * s;
        const y = TOP + 1.25 + Math.sin(t * 0.9 + i * 1.7) * 0.1;
        o.position.set(x, y, z); o.rotation.set(0, t * 0.1 + i, Math.sin(t * 0.7 + i) * 0.08); o.scale.setScalar(1); o.updateMatrix();
        body.setMatrixAt(i, o.matrix);
        o.position.set(x, y + 0.3, z); o.updateMatrix(); top.setMatrixAt(i, o.matrix);
        for (const sd of [-1, 1]) { o.position.set(x + sd * 0.12, (y - 0.25 + TOP + 0.1) / 2, z); o.rotation.set(0, 0, sd * 0.08); o.scale.set(1, y - 0.25 - TOP - 0.1, 1); o.updateMatrix(); strings.setMatrixAt(i * 2 + (sd + 1) / 2, o.matrix); }
      }
      body.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
    };
  }

  // ── Christmas: Santa's sleigh and eight reindeer on a tour over the whole city ──
  private santa() {
    const g = new THREE.Group();
    const mesh = (geo: THREE.BufferGeometry, color: number, p: [number, number, number], r: [number, number, number] = [0, 0, 0]) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6 })); m.position.set(...p); m.rotation.set(...r); g.add(m); return m; };
    // the sleigh: a red body with a curled front, gold runners, Santa aboard with his hat and sack
    mesh(new RoundedBoxGeometry(0.34, 0.1, 0.16, 2, 0.03), 0xc0392b, [0, 0, 0]);
    mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12, Math.PI), 0xc0392b, [0.17, 0.05, 0], [0, 0, 0]);
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.4, 0.012, 0.012), 0xd9a441, [0, -0.07, s * 0.08]);
    mesh(new THREE.CapsuleGeometry(0.045, 0.06, 4, 8), 0xc0392b, [-0.04, 0.1, 0]);
    mesh(new THREE.SphereGeometry(0.038, 10, 8), 0xf3cfae, [-0.04, 0.18, 0]);
    mesh(new THREE.ConeGeometry(0.04, 0.07, 8), 0xc0392b, [-0.05, 0.23, 0], [0, 0, 0.3]);
    mesh(new THREE.SphereGeometry(0.014, 6, 5), 0xffffff, [-0.07, 0.26, 0]);
    mesh(new THREE.SphereGeometry(0.07, 10, 8), 0x8a5a2b, [-0.13, 0.09, 0]); // the sack
    // eight reindeer in pairs, instanced, with antlers; a red nose up front
    const n = 8;
    const dm = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 });
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8).rotateZ(Math.PI / 2), dm, n);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 8, 6), dm, n);
    const antlers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.05, 0.03), new THREE.MeshStandardMaterial({ color: 0x5a3a1e }), n * 2);
    const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.06, 0.012), dm, n * 4);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const col = Math.floor(i / 2), side = i % 2 ? 1 : -1, x = 0.4 + col * 0.26, y = 0.06 + col * 0.03, z = side * 0.09;
      o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix);
      o.position.set(x + 0.08, y + 0.04, z); o.updateMatrix(); heads.setMatrixAt(i, o.matrix);
      for (const s of [-1, 1]) { o.position.set(x + 0.08, y + 0.085, z + s * 0.022); o.rotation.set(0, 0, s * 0.3); o.updateMatrix(); antlers.setMatrixAt(i * 2 + (s + 1) / 2, o.matrix); }
      for (let k = 0; k < 4; k++) { o.position.set(x + (k < 2 ? 0.04 : -0.04), y - 0.05, z + (k % 2 ? 0.02 : -0.02)); o.rotation.set(0, 0, (k < 2 ? -1 : 1) * 0.5); o.updateMatrix(); legs.setMatrixAt(i * 4 + k, o.matrix); }
    }
    for (const m of [bodies, heads, antlers, legs]) g.add(m);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); // Rudolph's nose
    nose.position.set(0.4 + 3 * 0.26 + 0.11, 0.06 + 3 * 0.03 + 0.04, -0.09);
    g.add(nose);
    mesh(new THREE.BoxGeometry(1.1, 0.006, 0.006), 0x5a3a1e, [0.65, 0.08, 0]); // the reins
    g.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = true; });
    this.group.add(g);
    this.actors.push(g);
    const tour = { cx: CENTER.x, cz: CENTER.z, rx: 7.5, rz: 5.5, alt: TOP + 3.6, speed: 0.09 };
    this.tick = (t) => {
      const a = t * tour.speed;
      const x = tour.cx + Math.cos(a) * tour.rx, z = tour.cz + Math.sin(a) * tour.rz;
      const dx = -Math.sin(a) * tour.rx, dz = Math.cos(a) * tour.rz, ang = Math.atan2(dz, dx);
      g.position.set(x, tour.alt + Math.sin(t * 1.1) * 0.12, z);
      g.rotation.set(0, -ang, 0);
      g.rotateX(-0.18); // banking into the turn
      g.rotateZ(0.08 + Math.sin(t * 2.2) * 0.03); // nose up, a gallop
    };
  }

  // ── fireworks: bursts over the East River on the Fourth, over Times Square on New Year's Eve ──
  private fireworks(theme: "newyear" | "july4") {
    const B = this.mobile ? 2 : 4, N = this.mobile ? 120 : 180, total = B * N;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    pts.frustumCulled = false;
    this.group.add(pts);
    this.actors.push(pts);
    const times = landmarkById.get("times");
    const spots: [number, number][] = theme === "newyear" && times ? [[times.x, times.z]] : [[2.2, 1.2], [3.0, 0.4], [2.6, 2.2], [3.4, -0.6]];
    const bursts = Array.from({ length: B }, (_, b) => ({ t0: -10, x: 0, z: 0, y: 0, hue: 0, vel: new Float32Array(N * 3), life: 2.4, next: b * 0.7 }));
    const c = new THREE.Color();
    this.tick = (t, _dt, night) => {
      const show = night > 0.5;
      bursts.forEach((bu, b) => {
        if (show && t >= bu.next) {
          // launch: a fresh burst from one of the spots, a sphere of sparks with a random hue
          const [sx, sz] = spots[Math.floor(Math.random() * spots.length)];
          bu.t0 = t; bu.next = t + 1.4 + Math.random() * 1.6; bu.x = sx + (Math.random() - 0.5) * 0.8; bu.z = sz + (Math.random() - 0.5) * 0.8; bu.y = TOP + 2.6 + Math.random() * 1.4; bu.hue = Math.random();
          for (let i = 0; i < N; i++) { const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), s = 1.6 + Math.random() * 1.2; bu.vel[i * 3] = Math.sin(v) * Math.cos(u) * s; bu.vel[i * 3 + 1] = Math.cos(v) * s; bu.vel[i * 3 + 2] = Math.sin(v) * Math.sin(u) * s; }
        }
        const age = t - bu.t0, k = Math.max(0, 1 - age / bu.life);
        for (let i = 0; i < N; i++) {
          const j = (b * N + i) * 3;
          if (k <= 0 || !show) { pos[j] = pos[j + 1] = pos[j + 2] = -999; col[j] = col[j + 1] = col[j + 2] = 0; continue; }
          pos[j] = bu.x + bu.vel[i * 3] * age * 0.6;
          pos[j + 1] = bu.y + bu.vel[i * 3 + 1] * age * 0.6 - 0.9 * age * age;
          pos[j + 2] = bu.z + bu.vel[i * 3 + 2] * age * 0.6;
          c.setHSL((bu.hue + (i % 7) * 0.01) % 1, 0.9, 0.3 + 0.4 * k).multiplyScalar(k);
          col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b;
        }
      });
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    };
  }
}
