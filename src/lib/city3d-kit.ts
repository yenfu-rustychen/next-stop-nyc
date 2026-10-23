/**
 * The parts kit for clay NYC: scene builders push {kind, matrix, color}; build() turns each kind into one
 * InstancedMesh. Hundreds of props, a dozen draw calls.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Kind = "box" | "rbox" | "cyl" | "cone" | "sphere" | "ico" | "hip" | "torus" | "tri" | "dome" | "capsule" | "glow" | "glowsphere" | "win";

const GEOS: Record<Kind, () => THREE.BufferGeometry> = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  rbox: () => new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
  cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  cone: () => new THREE.ConeGeometry(0.5, 1, 14),
  sphere: () => new THREE.SphereGeometry(0.5, 14, 10),
  ico: () => new THREE.IcosahedronGeometry(0.5, 0),
  hip: () => new THREE.ConeGeometry(0.71, 1, 4).rotateY(Math.PI / 4),
  torus: () => new THREE.TorusGeometry(0.5, 0.06, 8, 32),
  tri: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 3),
  dome: () => new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  capsule: () => new THREE.CapsuleGeometry(0.5, 1, 4, 10),
  glow: () => new RoundedBoxGeometry(1, 1, 1, 1, 0.08),
  glowsphere: () => new THREE.SphereGeometry(0.5, 10, 8),
  win: () => new THREE.BoxGeometry(1, 1, 1),
};

export type V3 = [number, number, number];
const rnd = (() => {
  let a = 99;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();

export class Kit {
  parts: { kind: Kind; m: THREE.Matrix4; c: THREE.Color }[] = [];
  private tmp = new THREE.Object3D();

  /** Add one part in world space. */
  add(kind: Kind, pos: V3, scale: V3, color: number, rotY = 0, rotX = 0, rotZ = 0) {
    const o = this.tmp;
    o.position.set(...pos);
    o.rotation.set(rotX, rotY, rotZ);
    // a hair of jitter so stacked parts never z-fight
    const j = 1 + (rnd() - 0.5) * 0.0144;
    o.scale.set(scale[0] * j, scale[1] * j, scale[2] * j);
    o.updateMatrix();
    this.parts.push({ kind, m: o.matrix.clone(), c: new THREE.Color(color) });
  }

  /** A local frame at a world point, turned by `rot` and scaled by `s`: scene builders draw in their own units. */
  frame(x: number, y: number, z: number, rot = 0, s = 1) {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const at = (p: V3): V3 => [x + (p[0] * cos + p[2] * sin) * s, y + p[1] * s, z + (-p[0] * sin + p[2] * cos) * s];
    return {
      at,
      put: (kind: Kind, p: V3, sc: V3, color: number, ry = 0, rx = 0, rz = 0) => this.add(kind, at(p), [sc[0] * s, sc[1] * s, sc[2] * s], color, ry + rot, rx, rz),
    };
  }

  /** solid = clay; glow = always-lit signs; win = windows (pale by day, warm at night — the city tints it) */
  build(scene: THREE.Scene, mats: { solid: THREE.Material; glow: THREE.Material; win: THREE.Material }) {
    const byKind = new Map<Kind, typeof this.parts>();
    for (const p of this.parts) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p]);
    const meshes: THREE.InstancedMesh[] = [];
    for (const [kind, list] of byKind) {
      const isGlow = kind === "glow" || kind === "glowsphere" || kind === "win";
      const im = new THREE.InstancedMesh(GEOS[kind](), kind === "win" ? mats.win : isGlow ? mats.glow : mats.solid, list.length);
      list.forEach((p, i) => {
        im.setMatrixAt(i, p.m);
        im.setColorAt(i, p.c);
      });
      im.castShadow = !isGlow;
      im.receiveShadow = true;
      scene.add(im);
      meshes.push(im);
    }
    return meshes;
  }
}

export const geoFor = (k: Kind) => GEOS[k]();

// projection shared by the city and its scenes: 1 unit = 1 km, x east, z south
export const LAT0 = 40.72, LON0 = -73.94, KX = 84.3, KZ = 111.32;
export const toXZ = (lat: number, lon: number): [number, number] => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const TOP = 0.42;

export const PAL = {
  coral: 0xdb6a41, ink: 0x211d1d, cream: 0xfff8f4, yellow: 0xfcea8b, stone: 0xc5b5a7, green: 0x71806a,
  glass: 0x86a8a6, wood: 0xb48560, teal: 0x3e7c8c, leaf: [0x9cc27a, 0x8db86f, 0x728f5f], pink: 0xf2b5c6, sea: 0x58a6a6, lilac: 0x6f7fb5,
  wall: 0xf4ebdd, roofEdge: 0xa34e34, window: 0xa8c4c2, taxi: 0xf7c948, brick: 0xc9775a, sand: 0xead7ab, steel: 0xb8b4ad,
};
