/**
 * Everything around the islands: sky, sun and fill light, the calm water, the land that frames the harbor
 * (the Palisades to the west, hills to the north, Long Island low to the east, open sea to the south),
 * forests on it, hazy ridgelines behind, and clouds. Plus the day-night keyframes.
 */
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WATER_Y, mulberry32 } from "@/lib/city3d-kit";

// minute, skyTop, horizon, sun, sunI, hemiSky, hemiGround, hemiI, night, water
type Key = [number, number, number, number, number, number, number, number, number, number];
const KEYS: Key[] = [
  [0, 0x1e2c58, 0x3f4f80, 0xb4c2ff, 1.15, 0x94a2d8, 0x64566a, 1.85, 1, 0x5a88b2],
  [300, 0x26365f, 0x4c5688, 0xb8c4ff, 1.0, 0x96a4da, 0x66586c, 1.85, 1, 0x5c8ab4],
  [360, 0x7f8fc4, 0xf6c3a6, 0xffb48a, 1.3, 0xf3c6b5, 0x6b5a5a, 1.1, 0.55, 0x8fb7c4],
  [450, 0xa9d1ea, 0xfbe6d3, 0xffe2c4, 2.4, 0xeaf2f6, 0x8a7a68, 1.25, 0, 0x9fcfd6],
  [720, 0x9fd0ec, 0xf4eee3, 0xfff1de, 2.9, 0xeef6fa, 0x8f8270, 1.35, 0, 0xa9d8db],
  [960, 0xa6cfe6, 0xf8e7d2, 0xffe3c0, 2.5, 0xf1efe8, 0x8a7a66, 1.25, 0, 0x9fcbd2],
  [1065, 0x8b8fc4, 0xf7b98f, 0xff9f6a, 1.8, 0xf6d2bc, 0x7d6660, 1.2, 0.3, 0x93a9bd],
  [1140, 0x5a5e9e, 0xd99aa6, 0xff9a7a, 1.3, 0xc0b2e0, 0x655868, 1.35, 0.75, 0x6a7cab],
  [1260, 0x22325f, 0x445488, 0xc0ccff, 1.2, 0x98a8dc, 0x685a6e, 1.9, 1, 0x5a88b2],
  [1440, 0x1e2c58, 0x3f4f80, 0xb4c2ff, 1.15, 0x94a2d8, 0x64566a, 1.85, 1, 0x5a88b2],
];
export type DayLook = { top: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; hemiSky: THREE.Color; hemiGround: THREE.Color; hemiI: number; night: number; water: THREE.Color };
export function dayAt(min: number): DayLook {
  const m = ((min % 1440) + 1440) % 1440;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= m) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (m - a[0]) / (b[0] - a[0]);
  const col = (k: number) => new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t);
  const num = (k: number) => a[k] + (b[k] - a[k]) * t;
  return { top: col(1), horizon: col(2), sun: col(3), sunI: num(4), hemiSky: col(5), hemiGround: col(6), hemiI: num(7), night: num(8), water: col(9) };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function fbm(n: SimplexNoise, x: number, z: number, o: number) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++) {
    s += a * n.noise(x * f, z * f);
    f *= 2;
    a *= 0.5;
  }
  return s * 0.5 + 0.5;
}

export class Env {
  sky: THREE.ShaderMaterial;
  water: THREE.ShaderMaterial;
  sun = new THREE.DirectionalLight(0xfff1de, 2.8);
  hemi = new THREE.HemisphereLight(0xeef6fa, 0x8f8270, 1.3);
  fill = new THREE.DirectionalLight(0xbfd6ff, 0.35);
  night = 0;
  private ridges: { mat: THREE.MeshBasicMaterial; base: number; tint: number }[] = [];
  private cloudMat: THREE.MeshStandardMaterial;
  private clouds: THREE.Group[] = [];
  private villageMat: THREE.MeshBasicMaterial;
  heightAt: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, private cx: number, private cz: number, mobile: boolean) {
    const noise = new SimplexNoise({ random: mulberry32(7) });
    scene.fog = new THREE.Fog(0xf4eee3, 40, 140);

    // ── sky ──
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uNight: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uNight; varying vec3 vDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          float h = clamp(vDir.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.55, h));
          float sd = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
          col += uSun * pow(sd, 18.0) * 0.35 * (1.0 - uNight * 0.6);
          float star = step(0.9965, hash(floor(vDir * 180.0))) * smoothstep(0.08, 0.5, h) * uNight;
          gl_FragColor = vec4(col + star * 0.8, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 16), this.sky);
    sky.position.set(cx, 0, cz);
    sky.renderOrder = -10;
    scene.add(sky);

    // ── lights ── (only the sun casts shadows; a tight shadow camera keeps them crisp)
    scene.add(this.hemi, this.fill);
    this.fill.position.set(cx + 20, 18, cz - 25);
    const s = this.sun;
    s.castShadow = true;
    const sm = mobile ? 1024 : 2048;
    s.shadow.mapSize.set(sm, sm);
    Object.assign(s.shadow.camera, { left: -22, right: 22, top: 24, bottom: -24, near: 1, far: 90 });
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.045;
    s.shadow.radius = 3;
    s.target.position.set(cx, 0, cz);
    scene.add(s, s.target);

    // ── water ── calm, anti-aliased, glints fade out where they would shimmer
    this.water = new THREE.ShaderMaterial({
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(0xa4d4da) }, uDeep: { value: new THREE.Color(0x6fa9b8) }, uTime: { value: 0 }, uNight: { value: 0 }, uCenter: { value: new THREE.Vector2(cx, cz) } }]),
      vertexShader: `#include <fog_pars_vertex>
        varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `#include <fog_pars_fragment>
        uniform vec3 uColor,uDeep; uniform float uTime,uNight; uniform vec2 uCenter; varying vec3 vW;
        void main(){
          float d = length(vW.xz-uCenter);
          float w1 = sin(vW.x*0.35 + uTime*0.35 + sin(vW.z*0.27)) * sin(vW.z*0.31 - uTime*0.28);
          float w2 = sin((vW.x*0.6+vW.z)*1.1 + uTime*0.7) * sin(vW.x*0.9 - vW.z*0.4);
          float aa = clamp(1.0 - fwidth(w2) * 3.0, 0.0, 1.0);
          vec3 col = mix(uColor, uDeep, smoothstep(9.0, 38.0, d) * 0.5);
          col = mix(col, uColor * 1.06, (1.0 - smoothstep(4.0, 12.0, d)) * 0.25);
          col += w1 * 0.018 + w2 * 0.006 * aa;
          float glint = smoothstep(0.975, 1.0, w2 * 0.5 + 0.5) * 0.06 * (1.0 - uNight) * aa * (1.0 - smoothstep(18.0, 40.0, d));
          gl_FragColor = vec4(col + glint, 1.0);
          #include <fog_fragment>
        }`,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(160, 64), this.water);
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, WATER_Y, cz);
    scene.add(water);

    // ── the land around the harbor ──
    // -x west: the Palisades, a long ridge · -z north: Westchester hills · +x east: Long Island, low · +z south: open sea
    const features = [
      { x: cx - 19, z: cz - 12, r: 7, h: 6.5, shape: "ridge" },
      { x: cx - 21, z: cz - 3, r: 7, h: 7, shape: "ridge" },
      { x: cx - 20, z: cz + 6, r: 6, h: 5, shape: "ridge" },
      { x: cx - 9, z: cz - 24, r: 10, h: 6, shape: "dome" },
      { x: cx + 4, z: cz - 26, r: 12, h: 7, shape: "ridge" },
      { x: cx + 16, z: cz - 22, r: 9, h: 5, shape: "dome" },
      { x: cx + 24, z: cz - 8, r: 9, h: 3.2, shape: "ridge" },
      { x: cx + 26, z: cz + 4, r: 8, h: 2.6, shape: "dome" },
    ];
    const size = 170, seg = mobile ? 150 : 200;
    const tg = new THREE.PlaneGeometry(size, size, seg, seg);
    tg.rotateX(-Math.PI / 2);
    const heightAt = (x: number, z: number) => {
      const dx = x - cx, dz = (z - cz) * 0.95;
      const d = Math.hypot(dx, dz);
      const rim = smooth(17, 36, d);
      let h = -1.6 + rim * (3.2 + 5 * fbm(noise, x * 0.03, z * 0.03, 4) + 2 * Math.abs(noise.noise(x * 0.07, z * 0.07)));
      for (const f of features) {
        const fd = Math.hypot(x - f.x, (z - f.z) * (f.shape === "ridge" ? 1.6 : 1));
        if (fd > f.r * 1.6) continue;
        let k = Math.max(0, 1 - fd / f.r);
        k = f.shape === "dome" ? Math.pow(k, 1.25) : k * k * (3 - 2 * k);
        h += f.h * k * (0.85 + 0.25 * noise.noise(x * 0.11, z * 0.11));
      }
      // the south is the open Atlantic: the rim sinks away toward the camera side; the east stays low (Long Island)
      const ang = Math.atan2(x - cx, z - cz); // 0 = +z (south / camera side)
      const front = Math.max(0, Math.cos(ang - 0.2));
      if (h > 0) h *= 1 - 0.9 * Math.pow(front, 1.6);
      if (z > cz + 14) h = Math.min(h, -1.2 + (z - cz - 14) * -0.1);
      return h;
    };
    this.heightAt = heightAt;
    const pos = tg.attributes.position, col = new Float32Array(pos.count * 3);
    const C = (h: number) => new THREE.Color(h);
    const cShore = C(0xd9c9a3), cField = C(0xaec493), cGrass = C(0xa3b986), cForest = C(0x6f8a62), cForest2 = C(0x5d7656), cRock = C(0xb2a38d), cBed = C(0x8fb3ad);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
      pos.setXYZ(i, x, heightAt(x, z), z);
    }
    tg.computeVertexNormals();
    const nrm = tg.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nrm.getY(i);
      const n = noise.noise(x * 0.25, z * 0.25) * 0.5 + 0.5;
      let c: THREE.Color;
      if (y < WATER_Y + 0.02) c = cBed.clone();
      else if (y < WATER_Y + 0.18) c = cShore.clone().lerp(cField, smooth(WATER_Y + 0.04, WATER_Y + 0.18, y));
      else if (y < 2.2) c = cField.clone().lerp(cGrass, smooth(0.2, 1.6, y) * 0.8 + n * 0.2);
      else if (y < 9) c = cGrass.clone().lerp(n > 0.5 ? cForest : cForest2, smooth(1.6, 4, y));
      else c = cForest2.clone().lerp(cRock, smooth(9, 14, y));
      const patch = noise.noise(x * 0.11 + 7, z * 0.11 - 3);
      if (y > 1.2 && y < 7 && patch > 0.45) c.lerp(new THREE.Color(0xb3c48c), 0.45);
      c.offsetHSL(0, 0, (nrm.getX(i) * 0.3 + nrm.getZ(i) * 0.85) * 0.035);
      if (slope > 0.35 && y > 2.5) c.lerp(cRock, 0.3 + (slope - 0.35) * 0.8);
      c.offsetHSL(0, 0, (n - 0.5) * 0.05);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    tg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    terrain.receiveShadow = true;
    scene.add(terrain);

    // forests on the rim
    const rnd = mulberry32(11);
    const lumpy = (r: number, seed: number) => {
      const g = new THREE.IcosahedronGeometry(r, 0);
      const p = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const n = Math.sin(v.x * 17.1 + v.y * 41.3 + v.z * 23.7 + seed) * 43758.5;
        v.multiplyScalar(1 + (n - Math.floor(n) - 0.5) * 0.22);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      return g;
    };
    const pineGeo = mergeGeometries([
      new THREE.ConeGeometry(0.5, 0.95, 7).translate(0, 0.72, 0),
      new THREE.ConeGeometry(0.38, 0.8, 7).translate(0, 1.12, 0),
      new THREE.ConeGeometry(0.24, 0.6, 7).translate(0, 1.45, 0),
    ]);
    const roundGeo = mergeGeometries([lumpy(0.48, 1).translate(0, 0.78, 0), lumpy(0.36, 2).translate(0.28, 0.64, 0.08), lumpy(0.34, 3).translate(-0.24, 0.66, -0.1), lumpy(0.3, 4).translate(0.05, 1.08, 0.04)]);
    const treeMax = mobile ? 2000 : 5500, nbMax = Math.round(treeMax * 0.45);
    const tA = new THREE.InstancedMesh(pineGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), treeMax);
    const tB = new THREE.InstancedMesh(roundGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), nbMax);
    const dummy = new THREE.Object3D();
    let na = 0, nb = 0;
    const treeCols = [0x6f8a62, 0x7f9a6a, 0x88a173, 0x6a8460, 0x93aa7a].map((h) => new THREE.Color(h));
    for (let k = 0; k < treeMax * 40 && na + nb < treeMax + nbMax - 2; k++) {
      const x = cx + (rnd() - 0.5) * size * 0.9, z = cz + (rnd() - 0.5) * size * 0.9;
      const d = Math.hypot(x - cx, (z - cz) * 0.95);
      if (d < 14 || d > 48) continue;
      const y = heightAt(x, z);
      if (y < 0.5 || y > 12.5) continue;
      const grove = noise.noise(x * 0.09, z * 0.09);
      const density = smooth(0.5, 2.0, y) * (grove > 0.0 ? 1.0 : grove > -0.3 ? 0.5 : 0.14);
      if (rnd() > density) continue;
      const s = 0.3 + rnd() * 0.32;
      dummy.position.set(x, y - 0.12, z);
      dummy.scale.set(s, s * (0.8 + rnd() * 0.5), s);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.updateMatrix();
      const c = treeCols[Math.floor(rnd() * treeCols.length)].clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.06 - smooth(3, 10, y) * 0.06);
      if (rnd() < (y > 4 ? 0.75 : 0.4) && na < treeMax) {
        tA.setMatrixAt(na, dummy.matrix);
        tA.setColorAt(na++, c);
      } else if (nb < nbMax) {
        tB.setMatrixAt(nb, dummy.matrix);
        tB.setColorAt(nb++, c);
      }
    }
    tA.count = na;
    tB.count = nb;
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.5, 5).translate(0, 0.2, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7a5d44, roughness: 1 }), nb + na);
    const mtmp = new THREE.Matrix4();
    for (let n = 0; n < nb; n++) { tB.getMatrixAt(n, mtmp); trunks.setMatrixAt(n, mtmp); }
    for (let n = 0; n < na; n++) { tA.getMatrixAt(n, mtmp); trunks.setMatrixAt(nb + n, mtmp); }
    scene.add(trunks);
    for (const t of [tA, tB]) {
      t.receiveShadow = true;
      scene.add(t);
    }

    // hillside village lights (night only)
    this.villageMat = new THREE.MeshBasicMaterial({ color: 0xffd38a, transparent: true, opacity: 0, fog: false });
    const villages = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), this.villageMat, 260);
    {
      const vr = mulberry32(31);
      const m4 = new THREE.Matrix4();
      let nv = 0;
      for (let k = 0; k < 6000 && nv < 260; k++) {
        const a = vr() * Math.PI * 2, r = 16 + vr() * 24;
        const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
        const y = heightAt(x, z);
        if (y < 0.3 || y > 7) continue;
        if (Math.sin(a * 7.0 + r * 0.45) < 0.55) continue;
        m4.makeTranslation(x, y + 0.12, z);
        villages.setMatrixAt(nv++, m4);
      }
      villages.count = nv;
    }
    scene.add(villages);

    // far ridgelines, hazier with distance
    for (const [rad, hmin, hmax, seed, tint, base] of [[52, 7, 14, 3, 0.3, 0x5f826c], [72, 10, 20, 9, 0.55, 0x7b98a0], [96, 13, 26, 17, 0.78, 0x9fb4c4]] as const) {
      const segs = 220, posR: number[] = [], idxR: number[] = [];
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const n = fbm(noise, Math.cos(a) * 3 + seed, Math.sin(a) * 3 - seed, 5);
        const peak = Math.pow(Math.abs(noise.noise(Math.cos(a) * 9 + seed, Math.sin(a) * 9)), 0.7);
        // the sea side (south) has no ridges at all
        const south = Math.max(0, Math.sin(a));
        const h = (hmin + (hmax - hmin) * (0.55 * n + 0.45 * peak)) * (1 - Math.pow(south, 1.5)) - 2;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad * 0.92;
        posR.push(x, -2, z, x, Math.max(-1.9, h), z);
        if (k < segs) {
          const i = k * 2;
          idxR.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const gR = new THREE.BufferGeometry();
      gR.setAttribute("position", new THREE.Float32BufferAttribute(posR, 3));
      gR.setIndex(idxR);
      const mR = new THREE.MeshBasicMaterial({ color: 0x8fa6a8, fog: false, side: THREE.DoubleSide });
      const meshR = new THREE.Mesh(gR, mR);
      meshR.renderOrder = -5;
      scene.add(meshR);
      this.ridges.push({ mat: mR, base, tint });
    }

    // clouds
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xfff4ea, emissiveIntensity: 0.25 });
    const cloudGeo = new THREE.IcosahedronGeometry(1, 2);
    const cr = mulberry32(23);
    for (let k = 0; k < 11; k++) {
      // every lobe merged into one geometry: a cloud is one draw call, not a dozen
      const g = new THREE.Group();
      const lobes: THREE.BufferGeometry[] = [];
      const n = 6 + Math.floor(cr() * 6), w = 2.4 + cr() * 2.6;
      for (let j = 0; j < n; j++) {
        const t = j / (n - 1) - 0.5, s = (0.8 + cr() * 0.8) * (1 - Math.abs(t) * 0.9);
        lobes.push(cloudGeo.clone().scale(s * 1.25, s * 0.9, s * 1.05).translate(t * w * 2 + (cr() - 0.5) * 0.6, s * 0.35 + cr() * 0.4, (cr() - 0.5) * 1.6));
      }
      for (let j = 0; j < 3; j++) {
        const s = 0.45 + cr() * 0.35;
        lobes.push(cloudGeo.clone().scale(s * 1.3, s * 0.7, s).translate((cr() - 0.5) * w * 1.4, -0.12 - cr() * 0.18, (cr() - 0.5) * 1.2));
      }
      g.add(new THREE.Mesh(mergeGeometries(lobes), this.cloudMat));
      const ang = -Math.PI * 0.95 + (k / 11) * Math.PI * 1.25 + (cr() - 0.5) * 0.3, rad = 18 + cr() * 14;
      g.position.set(cx + Math.cos(ang) * rad, (k % 3 === 0 ? 7.5 : k % 2 ? 9 : 11.5) + cr() * 2, cz + Math.sin(ang) * rad * 0.9 - 8);
      g.userData = { speed: 0.15 + cr() * 0.2, home: g.position.x };
      g.scale.setScalar(0.8 + cr() * 0.4);
      scene.add(g);
      this.clouds.push(g);
    }
  }

  /** Light the scene for a minute of the NYC day; the sun swings east→west on the camera's side. */
  /** 0 clear … 1 overcast: dims the sun, greys the sky and pulls the fog in; set from the live forecast */
  overcast = 0;
  snowy = false;
  setTime(minutes: number, scene: THREE.Scene, center: THREE.Vector3) {
    const k = dayAt(minutes);
    if (this.overcast > 0) {
      const o = this.overcast, grey = new THREE.Color(this.snowy ? 0xd9dde0 : 0xb7bfc5), low = new THREE.Color(this.snowy ? 0xe8ebec : 0xcfd5d8);
      const day = 1 - k.night;
      k.top = k.top.clone().lerp(grey, 0.7 * o * day);
      k.horizon = k.horizon.clone().lerp(low, 0.7 * o * day);
      k.sunI *= 1 - 0.55 * o;
      k.hemiI *= 1 - 0.12 * o;
      k.sun = k.sun.clone().lerp(new THREE.Color(0xe8ecee), 0.6 * o);
    }
    this.sky.uniforms.uTop.value.copy(k.top);
    this.sky.uniforms.uHorizon.value.copy(k.horizon);
    this.sky.uniforms.uSun.value.copy(k.sun);
    this.sky.uniforms.uNight.value = k.night;
    (scene.fog as THREE.Fog).color.copy(k.horizon);
    (scene.fog as THREE.Fog).near = 40 - 18 * this.overcast;
    (scene.fog as THREE.Fog).far = 140 - 60 * this.overcast;
    this.hemi.color.copy(k.hemiSky);
    this.hemi.groundColor.copy(k.hemiGround);
    this.hemi.intensity = k.hemiI;
    this.sun.color.copy(k.sun);
    this.sun.intensity = k.sunI;
    const tq = Math.round(minutes / 10) * 10;
    const t = Math.min(1, Math.max(0, (tq - 360) / 720));
    const az = Math.PI * (0.15 + 0.7 * t), el = 0.35 + Math.sin(t * Math.PI) * 0.75;
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), 0.55 * Math.cos(el) + 0.35).normalize();
    this.sun.position.copy(center).addScaledVector(dir, 40);
    this.sun.target.position.copy(center);
    this.sky.uniforms.uSunDir.value.copy(dir);
    this.water.uniforms.uColor.value.copy(k.water);
    this.water.uniforms.uDeep.value.copy(k.water).multiplyScalar(0.72);
    this.water.uniforms.uNight.value = k.night;
    this.night = k.night;
    for (const r of this.ridges) r.mat.color.setHex(r.base).lerp(k.horizon, r.tint * 0.75).lerp(new THREE.Color(0x101830), k.night * 0.35);
    this.cloudMat.color.copy(k.horizon).lerp(new THREE.Color(0xffffff), 0.65 - k.night * 0.35).lerp(new THREE.Color(0x8e9bb5), k.night * 0.7);
    this.cloudMat.emissive.copy(k.sun).lerp(new THREE.Color(0x9aa3b4), k.night);
    this.cloudMat.emissiveIntensity = 0.12 + (1 - k.night) * 0.12;
    this.villageMat.opacity = k.night;
    return k;
  }

  update(dt: number, cam: THREE.Camera) {
    this.water.uniforms.uTime.value += dt;
    for (const g of this.clouds) {
      g.position.x += g.userData.speed * dt;
      if (g.position.x > g.userData.home + 18) g.position.x = g.userData.home - 18;
      // never let a cloud sit right in front of the lens
      g.visible = g.position.distanceTo(cam.position) > 9 + g.scale.x * 3;
    }
  }
}
