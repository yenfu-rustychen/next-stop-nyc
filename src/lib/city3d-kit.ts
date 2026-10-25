/**
 * The parts kit for clay NYC: scene builders push {kind, matrix, color}; build() turns each kind into one
 * InstancedMesh. Hundreds of props, a dozen draw calls.
 *
 * World units are "toy" units: an island is ~4–8 across, a person is 0.22 tall, the Empire State 2.6.
 * x = east, z = south, y = up. Island tops sit at TOP, the water at WATER_Y.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Kind =
  | "box" | "rbox" | "cyl" | "cone" | "cone6" | "sphere" | "ico" | "leaf" | "hip" | "torus" | "ring" | "tri" | "dome" | "capsule" | "taper" | "oct"
  | "glow" | "glowsphere" | "win";

/** lumpy low-poly foliage clump: icosahedron with deterministic vertex jitter */
function leafGeo() {
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 12.9 + v.y * 78.2 + v.z * 37.7) * 43758.5;
    v.multiplyScalar(1 + (n - Math.floor(n) - 0.5) * 0.16);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const GEOS: Record<Kind, () => THREE.BufferGeometry> = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  rbox: () => new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
  cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  cone: () => new THREE.ConeGeometry(0.5, 1, 14),
  cone6: () => new THREE.ConeGeometry(0.5, 1, 6),
  sphere: () => new THREE.SphereGeometry(0.5, 16, 12),
  ico: () => new THREE.IcosahedronGeometry(0.5, 1),
  leaf: leafGeo,
  // hip roof: square pyramid whose base is exactly a 1×1 square aligned to the axes
  hip: () => new THREE.ConeGeometry(0.5, 1, 4).rotateY(Math.PI / 4).scale(Math.SQRT2, 1, Math.SQRT2),
  torus: () => new THREE.TorusGeometry(0.5, 0.055, 6, 28),
  ring: () => new THREE.TorusGeometry(0.5, 0.03, 6, 36),
  tri: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 3),
  dome: () => new THREE.SphereGeometry(0.5, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
  capsule: () => new THREE.CapsuleGeometry(0.5, 0.6, 4, 10),
  // tapered 8-sided shaft (One World Trade's chamfered body)
  taper: () => new THREE.CylinderGeometry(0.34, 0.5, 1, 8).rotateY(Math.PI / 8),
  oct: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateY(Math.PI / 8),
  glow: () => new RoundedBoxGeometry(1, 1, 1, 1, 0.08),
  glowsphere: () => new THREE.SphereGeometry(0.5, 10, 8),
  win: () => new THREE.BoxGeometry(1, 1, 1),
};
// depth priority per kind: flat decals drawn onto other parts win their shared faces
const PRI: Partial<Record<Kind, number>> = { win: -6, glow: -4, box: -2, tri: -1, cyl: -1, torus: -1, ring: -1, sphere: 0.5, ico: 0.5, leaf: 0.5 };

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

export type Frame = {
  at: (p: V3) => V3;
  /** put(kind, localPos, scale, color, rotY?, rotX?, rotZ?) → the part's index */
  put: (kind: Kind, p: V3, sc: V3, color: number, ry?: number, rx?: number, rz?: number) => number;
  /** a box that is rounded when it's big enough to show it */
  b: (p: V3, sc: V3, color: number, ry?: number, rx?: number, rz?: number) => number;
  rot: number;
  s: number;
};

type Part = { kind: Kind; m: THREE.Matrix4; c: THREE.Color; small: boolean };

export class Kit {
  parts: Part[] = [];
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
    // tiny parts (lamp posts, pleats, railings) cast no shadow: nobody would see it, and the shadow pass is half the frame
    this.parts.push({ kind, m: o.matrix.clone(), c: new THREE.Color(color), small: Math.max(scale[0], scale[1], scale[2]) < 0.07 });
    return this.parts.length - 1;
  }
  /** where each part landed after build(): its InstancedMesh and instance index */
  slots: { mesh: THREE.InstancedMesh; index: number }[] = [];
  /** recolour a built part */
  recolor(part: number, color: THREE.Color) {
    const s = this.slots[part];
    if (!s) return;
    s.mesh.setColorAt(s.index, color);
    if (s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
  }

  /** A local frame at a world point, turned by `rot` and scaled by `s`: scene builders draw in their own units. */
  frame(x: number, y: number, z: number, rot = 0, s = 1): Frame {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const at = (p: V3): V3 => [x + (p[0] * cos + p[2] * sin) * s, y + p[1] * s, z + (-p[0] * sin + p[2] * cos) * s];
    const put = (kind: Kind, p: V3, sc: V3, color: number, ry = 0, rx = 0, rz = 0) => this.add(kind, at(p), [sc[0] * s, sc[1] * s, sc[2] * s], color, ry + rot, rx, rz);
    return {
      at,
      put,
      b: (p, sc, color, ry = 0, rx = 0, rz = 0) => put(sc[0] * s > 0.05 && sc[1] * s > 0.05 && sc[2] * s > 0.05 ? "rbox" : "box", p, sc, color, ry, rx, rz),
      rot,
      s,
    };
  }

  /** solid = clay; glow = always-lit signs; win = windows (pale by day, warm at night — the city tints it) */
  build(scene: THREE.Scene, mats: { solid: THREE.Material; glow: THREE.Material; win: THREE.Material }) {
    const byKind = new Map<string, { part: Part; i: number }[]>();
    this.parts.forEach((part, i) => {
      const key = part.small ? `${part.kind}|small` : part.kind;
      const l = byKind.get(key);
      if (l) l.push({ part, i });
      else byKind.set(key, [{ part, i }]);
    });
    const meshes: THREE.InstancedMesh[] = [];
    for (const [key, list] of byKind) {
      const kind = key.split("|")[0] as Kind;
      const small = key.endsWith("|small");
      const isGlow = kind === "glow" || kind === "glowsphere" || kind === "win";
      let mat = kind === "win" ? mats.win : isGlow ? mats.glow : mats.solid;
      const pr = PRI[kind] ?? 0;
      if (pr !== 0) {
        mat = mat.clone();
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = pr * 0.5;
        mat.polygonOffsetUnits = pr * 2;
      }
      const im = new THREE.InstancedMesh(GEOS[kind](), mat, list.length);
      list.forEach(({ part, i: partIndex }, i) => {
        im.setMatrixAt(i, part.m);
        im.setColorAt(i, part.c);
        this.slots[partIndex] = { mesh: im, index: i };
      });
      im.castShadow = !isGlow && !small;
      im.receiveShadow = true;
      scene.add(im);
      meshes.push(im);
    }
    return meshes;
  }
}

export const geoFor = (k: Kind) => GEOS[k]();

export const TOP = 0.65;
export const WATER_Y = 0.42; // the plinths show 0.23 above the water: a thin clay tile, not a slab

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PAL = {
  coral: 0xdb6a41, ink: 0x211d1d, cream: 0xfff8f4, yellow: 0xfcea8b, stone: 0xc5b5a7, green: 0x71806a,
  glass: 0x86a8a6, wood: 0xb48560, teal: 0x3e7c8c, leaf: [0x86a56c, 0x728f5f, 0x7f9a6a, 0x7a9664, 0xa3bf86], pink: 0xf2b5c6, sea: 0x58a6a6, lilac: 0x6f7fb5,
  wall: 0xf4ebdd, roofEdge: 0xa34e34, window: 0xa8c4c2, taxi: 0xf7c948, brick: 0xc9775a, sand: 0xead7ab, steel: 0xb8b4ad,
  limestone: 0xe8dcc6, granite: 0xd9cbb4, water: 0x8fc6cc, lawn: 0x9cc27a, path: 0xefe3d0, copper: 0x6fae96, dark: 0x3b3a42,
};

/** A lumpy clay tree, Heart-Island style: trunk + five leaf clumps. `size` ≈ height / 1.4. */
export function tree(f: Frame, x: number, z: number, size = 0.3, tint = 0, kind: "round" | "pine" | "blossom" = "round") {
  f.put("cyl", [x, size * 0.38, z], [0.09 * size, size * 0.76, 0.09 * size], 0x89705c);
  if (kind === "pine") {
    f.put("cone", [x, size * 0.95, z], [size * 0.7, size * 0.9, size * 0.7], 0x6f8a62);
    f.put("cone", [x, size * 1.3, z], [size * 0.5, size * 0.7, size * 0.5], 0x728f5f);
    return;
  }
  const pink = kind === "blossom";
  const L: [number, number, number, number, number][] = [
    [0, 1.02, 0, 0.7, pink ? 0xf2b5c6 : PAL.leaf[(0 + tint) % 5]],
    [-0.25, 0.84, 0.08, 0.52, pink ? 0xe9a3b8 : PAL.leaf[(1 + tint) % 5]],
    [0.24, 0.88, -0.1, 0.55, pink ? 0xf6cbd6 : PAL.leaf[(2 + tint) % 5]],
    [0.05, 0.86, 0.26, 0.5, pink ? 0xf2b5c6 : PAL.leaf[(3 + tint) % 5]],
    [0.06, 1.2, 0.04, 0.4, pink ? 0xf9d9e2 : PAL.leaf[(4 + tint) % 5]],
  ];
  for (const [dx, dy, dz, ss, c] of L) f.put("leaf", [x + dx * size, size * dy, z + dz * size], [ss * size, ss * size * 0.88, ss * size], c, dx * 5, dz * 7, dy);
}
