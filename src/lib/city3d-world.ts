/**
 * The islands: the five boroughs as clean clay plinths in the harbor, laid out like the real map but at toy
 * scale, plus Liberty, Ellis and Governors Island. Each plinth has a textured top, a pale curb, a side the
 * colour of shallow water, and a foam ring — the Heart Island treatment, so a scene always sits on a tidy tile.
 */
import * as THREE from "three";
import { PAL, TOP, WATER_Y, mulberry32 } from "@/lib/city3d-kit";

export type Ground = "granite" | "lawn" | "street" | "gravel" | "sand" | "boardwalk" | "plaza";
export type Island = {
  id: string;
  name: string;
  /** world centre */
  x: number;
  z: number;
  /** half-extents before the organic wobble */
  rx: number;
  rz: number;
  /** rotation of the long axis */
  rot: number;
  ground: Ground;
  /** framing distance for the camera */
  dist: number;
  /** [frequency, amplitude, phase] wobbles on the outline */
  wob: [number, number, number][];
  /** a landmass: the union of these islands, drawn as one plinth (the members keep their own frames for the scenes) */
  members?: Island[];
  /** background land (a mainland): no streets or blocks, just trees */
  nofill?: boolean;
  /** which borough's streets and blocks fill this piece (a border zone between two boroughs) */
  style?: string;
};

export const ISLANDS: Island[] = [
  // Manhattan is the roomiest island: seven scenes need breathing room between them
  // Brooklyn and Queens sit close, as they do: the border piece between them (PIECES) is the short wide join
  // wider than it was, grown to the west (the east shore stays put for Roosevelt Island): Midtown has eight scenes in a row
  { id: "manhattan", name: "Manhattan", x: -0.57, z: -0.18, rx: 3.0, rz: 5.6, rot: -0.3, ground: "granite", dist: 12.5, wob: [[3, 0.06, 0.4], [5, 0.04, 2.1]] },
  { id: "brooklyn", name: "Brooklyn", x: 4.6, z: 5.2, rx: 3.5, rz: 2.6, rot: -0.35, ground: "lawn", dist: 10.5, wob: [[3, 0.07, 1.3], [4, 0.05, 0.2], [7, 0.02, 2.8]] },
  { id: "queens", name: "Queens", x: 6.9, z: 0.6, rx: 3.3, rz: 2.5, rot: 0.15, ground: "lawn", dist: 10.5, wob: [[3, 0.06, 2.3], [5, 0.04, 1.1]] },
  // beside upper Manhattan's east, across a narrow Harlem River, with Queens below it across the East River — not far
  // to the north as before
  { id: "bronx", name: "The Bronx", x: 4.65, z: -7.0, rx: 2.9, rz: 2.0, rot: -0.1, ground: "lawn", dist: 9.5, wob: [[3, 0.07, 0.8], [4, 0.04, 2.5]] },
  { id: "staten", name: "Staten Island", x: -3.3, z: 8.7, rx: 2.9, rz: 2.1, rot: 0.2, ground: "lawn", dist: 9.5, wob: [[3, 0.08, 1.9], [5, 0.03, 0.6]] },
];
/**
 * Land that is not a borough: the border zone that makes Brooklyn and Queens one landmass (they share Long Island).
 * It is not a borough (no pill, no scenes, no plan pins); it is there so the two read as the one land they are.
 * (A New Jersey shore, Westchester and the rest of Long Island were tried and taken out: empty land around the
 * city read as clutter, not context.)
 */
export const PIECES: Island[] = [
  { id: "bqborder", name: "Brooklyn–Queens border", x: 6.6, z: 2.8, rx: 2.3, rz: 0.8, rot: 0.1, ground: "lawn", dist: 4, style: "brooklyn", wob: [[3, 0.05, 0.7]] },
];
const piece = (id: string) => PIECES.find((p) => p.id === id)!;
const borough = (id: string) => ISLANDS.find((p) => p.id === id)!;
/** The plinths actually drawn: a landmass per piece of land, boroughs merged with the pieces they share land with. */
export const LANDMASSES: Island[] = [
  borough("manhattan"),
  { id: "longisland", name: "Long Island", x: 6.6, z: 2.8, rx: 1, rz: 1, rot: 0, ground: "lawn", dist: 14, wob: [], members: [borough("brooklyn"), piece("bqborder"), borough("queens")] },
  borough("bronx"),
  borough("staten"),
];
export const ISLETS: Island[] = [
  { id: "liberty", name: "Liberty Island", x: -4.0, z: 5.3, rx: 0.98, rz: 0.84, rot: 0.2, ground: "lawn", dist: 4, wob: [[3, 0.05, 0.1]] },
  { id: "ellis", name: "Ellis Island", x: -4.9, z: 3.9, rx: 0.5, rz: 0.4, rot: 0.3, ground: "lawn", dist: 4, wob: [[4, 0.05, 1.1]] },
  { id: "governors", name: "Governors Island", x: 0.0, z: 6.4, rx: 0.62, rz: 0.5, rot: -0.4, ground: "lawn", dist: 4, wob: [[3, 0.06, 2.2]] },
  // level with the top of Midtown: the tram lands at 59th Street
  // the island runs from 46th up to 85th Street, so its middle sits level with the park's south end, not with Grand Central
  { id: "roosevelt", name: "Roosevelt Island", x: 3.2, z: -2.1, rx: 0.3, rz: 0.95, rot: -0.3, ground: "lawn", dist: 4, wob: [[2, 0.04, 0.5]] },
];

/** Radius of an island's outline at polar angle a (island-local, before rotation). */
export function outlineR(isl: Island, a: number): number {
  if (isl.members) return unionR(isl, a);
  let w = 1;
  for (const [f, amp, ph] of isl.wob) w += amp * Math.sin(f * a + ph);
  const cx = Math.cos(a) / isl.rx, cz = Math.sin(a) / isl.rz;
  return w / Math.hypot(cx, cz);
}
/** World point on the outline pushed out by `off`. */
export function outlineAt(isl: Island, a: number, off = 0): [number, number] {
  const r = outlineR(isl, a) + off;
  const lx = Math.cos(a) * r, lz = Math.sin(a) * r;
  const c = Math.cos(isl.rot), s = Math.sin(isl.rot);
  return [isl.x + lx * c + lz * s, isl.z - lx * s + lz * c];
}
/** Island-local → world (local x = along rx, local z = along rz). */
export function islandAt(isl: Island, lx: number, lz: number): [number, number] {
  const c = Math.cos(isl.rot), s = Math.sin(isl.rot);
  return [isl.x + lx * c + lz * s, isl.z - lx * s + lz * c];
}
/** A landmass's outline along a ray from its centre: the farthest point of any member (cached per angle step). */
const unionCache = new WeakMap<Island, Map<number, number>>();
function unionR(isl: Island, a: number) {
  let cache = unionCache.get(isl);
  if (!cache) unionCache.set(isl, (cache = new Map()));
  const key = Math.round(a * 2000);
  const hit = cache.get(key);
  if (hit != null) return hit;
  const c = Math.cos(isl.rot), s = Math.sin(isl.rot);
  const dx = Math.cos(a) * c + Math.sin(a) * s, dz = -Math.cos(a) * s + Math.sin(a) * c;
  let far = 0;
  for (let t = 0; t < 24; t += 0.02) if (isl.members!.some((m) => insideIsland(m, isl.x + dx * t, isl.z + dz * t))) far = t;
  cache.set(key, far);
  return far;
}
export function insideIsland(isl: Island, x: number, z: number, margin = 0): boolean {
  if (isl.members) {
    if (margin <= 0) return isl.members.some((m) => insideIsland(m, x, z, margin));
    // inside by a margin: inside some member, and no closer than the margin to the landmass's outline
    if (!isl.members.some((m) => insideIsland(m, x, z))) return false;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (!isl.members.some((m) => insideIsland(m, x + Math.cos(a) * margin, z + Math.sin(a) * margin))) return false;
    }
    return true;
  }
  const dx = x - isl.x, dz = z - isl.z;
  const c = Math.cos(-isl.rot), s = Math.sin(-isl.rot);
  const lx = dx * c + dz * s, lz = -dx * s + dz * c;
  const a = Math.atan2(lz, lx);
  return Math.hypot(lx, lz) < outlineR(isl, a) - margin;
}

const SEGS = 96;
function ringShape(isl: Island, rOut: number, rIn: number | null) {
  const s = new THREE.Shape();
  for (let k = 0; k <= SEGS; k++) {
    const a = (k / SEGS) * Math.PI * 2;
    const [x, z] = outlineAt(isl, a, rOut);
    if (k === 0) s.moveTo(x, -z);
    else s.lineTo(x, -z);
  }
  s.closePath();
  if (rIn != null) {
    const h = new THREE.Path();
    for (let k = 0; k <= SEGS; k++) {
      const a = (k / SEGS) * Math.PI * 2;
      const [x, z] = outlineAt(isl, a, rIn);
      if (k === 0) h.moveTo(x, -z);
      else h.lineTo(x, -z);
    }
    h.closePath();
    s.holes.push(h);
  }
  const g = new THREE.ShapeGeometry(s, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** The plinth side: a solid clay skirt, pale sand under the curb shading to warm tan at the waterline. */
function cliffGeometry(isl: Island, yTop: number, yBot: number) {
  const posA: number[] = [], colA: number[] = [], idx: number[] = [];
  const shallow = new THREE.Color(0xe9dcc6), deep = new THREE.Color(0xc4a888);
  const segV = 6;
  for (let k = 0; k <= SEGS; k++) {
    const a = (k / SEGS) * Math.PI * 2;
    const [x, z] = outlineAt(isl, a, 0);
    for (let v = 0; v <= segV; v++) {
      const t = v / segV;
      posA.push(x, yTop + (yBot - yTop) * t, z);
      const c = shallow.clone().lerp(deep, Math.min(1, t * 1.2));
      colA.push(c.r, c.g, c.b);
    }
  }
  for (let k = 0; k < SEGS; k++)
    for (let v = 0; v < segV; v++) {
      const a = k * (segV + 1) + v, b = a + 1, c = a + segV + 1, d = c + 1;
      // wound so the faces point outward: the other way round the near wall is culled and you see through the island
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(posA, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colA, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const TONE: Record<Ground, number> = { granite: 0xd9cbb4, lawn: 0xb9cd98, street: 0xcfc3b2, gravel: 0xc7b08f, sand: 0xead7ab, boardwalk: 0xc9a27c, plaza: 0xe6dccb };
export function groundTexture(type: Ground) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const rnd = mulberry32(type.length * 97 + 3);
  g.fillStyle = "#" + TONE[type].toString(16).padStart(6, "0");
  g.fillRect(0, 0, 256, 256);
  const speck = (n: number, cols: string[], rmin: number, rmax: number, a = 1) => {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * (0.4 + rnd() * 0.6);
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.arc(rnd() * 256, rnd() * 256, rmin + rnd() * (rmax - rmin), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  };
  const tiles = (sz: number, grout: string, jitter: number, cols: string[]) => {
    for (let y = 0; y < 256; y += sz)
      for (let x = 0; x < 256; x += sz) {
        g.fillStyle = cols[Math.floor(rnd() * cols.length)];
        g.fillRect(x + 1, y + 1, sz - 2, sz - 2);
        g.globalAlpha = jitter;
        g.fillStyle = rnd() > 0.5 ? "#ffffff" : "#000000";
        g.fillRect(x + 1, y + 1, sz - 2, sz - 2);
        g.globalAlpha = 1;
      }
    g.strokeStyle = grout;
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += sz) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i);
      g.stroke();
    }
  };
  switch (type) {
    case "granite":
      tiles(32, "#bfae95", 0.04, ["#dccfb8", "#d6c7ae", "#e0d3bd", "#d2c2a7"]);
      speck(400, ["#b8a68b", "#efe4d2"], 0.4, 1.1, 0.5);
      break;
    case "plaza":
      tiles(24, "#c9bba6", 0.035, ["#e8ddcb", "#e2d6c3", "#ece2d1"]);
      break;
    case "street":
      tiles(21, "#b3a796", 0.03, ["#d0c4b3", "#c8bba8", "#d6cbbb"]);
      break;
    case "gravel":
      speck(2600, ["#b29a78", "#d8c4a3", "#a68c6c", "#c9b392"], 0.5, 1.6, 0.8);
      break;
    case "sand":
      speck(2200, ["#e2cd9c", "#f3e3b8", "#d9c08c"], 0.5, 1.4, 0.6);
      break;
    case "boardwalk":
      for (let y = 0; y < 256; y += 16) {
        g.fillStyle = ["#c9a27c", "#bf9771", "#d1ab86"][Math.floor(rnd() * 3)];
        g.fillRect(0, y + 1, 256, 14);
        g.fillStyle = "#a9805e";
        for (let x = (y * 7) % 64; x < 256; x += 64) g.fillRect(x, y + 1, 2, 14);
      }
      break;
    default:
      speck(3200, ["#a9bf8e", "#c7d7a8", "#9fb684", "#b5c995"], 0.4, 1.4, 0.55);
      speck(70, ["#f3e7a6", "#ffffff", "#f2c4b2", "#d9c6f0"], 0.9, 1.6, 0.85);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export type IslandBody = { island: Island; top: THREE.Mesh; group: THREE.Group };

/** Build every plinth. Returns the top meshes (for raycasting) grouped per island. */
export function buildIslands(scene: THREE.Scene, islands: Island[]): IslandBody[] {
  const textures = new Map<Ground, THREE.Texture>();
  const texFor = (t: Ground) => {
    let x = textures.get(t);
    if (!x) textures.set(t, (x = groundTexture(t)));
    return x;
  };
  const cliffMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe9ddc9, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xeef6f4 });
  const out: IslandBody[] = [];
  for (const isl of islands) {
    const group = new THREE.Group();
    // top surface with world-space UV
    const topGeo = ringShape(isl, -0.04, null);
    const uv = topGeo.attributes.uv, p = topGeo.attributes.position;
    for (let n = 0; n < p.count; n++) uv.setXY(n, p.getX(n) / 2.2, p.getZ(n) / 2.2);
    const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ map: texFor(isl.ground), roughness: 0.92 }));
    top.position.y = TOP;
    top.receiveShadow = true;
    top.userData = { island: isl.id };
    group.add(top);
    // curb
    const curb = new THREE.Mesh(ringShape(isl, 0, -0.08), curbMat);
    curb.position.y = TOP + 0.02;
    curb.receiveShadow = true;
    group.add(curb);
    // the side
    const cliff = new THREE.Mesh(cliffGeometry(isl, TOP + 0.03, WATER_Y - 0.5), cliffMat);
    cliff.castShadow = true;
    cliff.receiveShadow = true;
    group.add(cliff);
    // a thin solid foam line where the clay meets the water (no translucent shelf: it read as see-through land)
    const foam = new THREE.Mesh(ringShape(isl, 0.05, -0.02), foamMat);
    foam.position.y = WATER_Y + 0.012;
    group.add(foam);
    scene.add(group);
    out.push({ island: isl, top, group });
  }
  return out;
}

export const BOROUGH_COLORS: Record<string, number> = { manhattan: PAL.coral, brooklyn: 0x3e7c8c, queens: 0x6f7fb5, bronx: 0x8db86f, staten: 0xe8b04a };
