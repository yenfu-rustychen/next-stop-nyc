/**
 * The city between the landmarks. Each borough gets a street grid turned with its island, and the lots between
 * the streets fill with walk-ups (stoops, storefronts and awnings, fire escapes, cornices, water towers), the
 * odd stepped tower with a crown, street trees, pocket parks with paths and a fountain — and on Staten Island,
 * houses with porches, driveways and yards. Everything keeps off the scene pads so the dioramas stay the stars;
 * the grid just joins them up, so the islands read as one city rather than villages on a lawn.
 */
import { Kit, PAL, TOP, mulberry32, tree, type Frame } from "@/lib/city3d-kit";
import { ISLANDS, LANDMASSES, PIECES, insideIsland, islandAt } from "@/lib/city3d-world";

/** a scene pad in world space: centre, turn, size */
export type PadRect = { x: number; z: number; rot: number; w: number; d: number };
/** a landmark: the ones without a pad (a bridge, a beach) keep their radius clear instead */
export type Mark = { x: number; z: number; radius: number; padded: boolean };
type Rnd = () => number;

type Style = {
  /** street spacing along the island's long and short axes */
  sx: number; sz: number;
  /** walk-up heights, tower heights and how often a lot gets a tower */
  low: [number, number]; tall: [number, number]; tallP: number;
  walls: number[];
  /** how often a block is a pocket park, a roof gets a water tower, a ground floor is a shop */
  park: number; towers: number; shops: number;
  houses?: boolean;
  street: number;
};
const LIMESTONE = 0xe8dcc6, CREAM = 0xf4ebdd, STONE = 0xd9cbb4, BRICK = 0xc9775a, BROWNSTONE = 0xa9654c, TAN = 0xd8b48e, SLATE = 0xb9c2c4, PALE = 0xeae0d0, GLASS = 0x9fbab8;
const SIDEWALK = 0xe9dfcf;
const AWNING = [PAL.coral, PAL.teal, 0x4f8a5b, PAL.yellow, 0x8a5a4a, 0x3b3a42];
const ROOF = [0x8a5a4a, 0x6b6d72, 0x9a7a60, 0x7a6f63, 0x5f6a74];
const STYLE: Record<string, Style> = {
  manhattan: { sx: 0.4, sz: 0.46, low: [0.2, 0.5], tall: [0.65, 1.1], tallP: 0.16, walls: [LIMESTONE, CREAM, STONE, BRICK, PALE, SLATE, 0xcfc0ac, BROWNSTONE], park: 0.05, towers: 0.35, shops: 0.55, street: 0xb9ad9a },
  brooklyn: { sx: 0.44, sz: 0.44, low: [0.12, 0.28], tall: [0.36, 0.5], tallP: 0.07, walls: [BROWNSTONE, BRICK, TAN, CREAM, LIMESTONE, 0xb8846a], park: 0.12, towers: 0.2, shops: 0.35, street: 0xc6b9a5 },
  queens: { sx: 0.46, sz: 0.44, low: [0.11, 0.26], tall: [0.32, 0.48], tallP: 0.06, walls: [BRICK, TAN, CREAM, 0xd7c2a8, LIMESTONE, 0xb8846a], park: 0.13, towers: 0.15, shops: 0.3, street: 0xc6b9a5 },
  bronx: { sx: 0.44, sz: 0.44, low: [0.13, 0.3], tall: [0.36, 0.52], tallP: 0.09, walls: [BRICK, BROWNSTONE, TAN, 0xd7c2a8, CREAM], park: 0.12, towers: 0.22, shops: 0.3, street: 0xc6b9a5 },
  staten: { sx: 0.5, sz: 0.5, low: [0.09, 0.15], tall: [0.2, 0.28], tallP: 0, walls: [CREAM, 0xf6e7d2, 0xd9e3dc, 0xf3d9c4, 0xe4e9d2, 0xf4ebdd, 0xe6d3c3], park: 0.26, towers: 0, shops: 0, houses: true, street: 0xc6b9a5 },
};
const pick = <T,>(rnd: Rnd, a: T[]) => a[Math.floor(rnd() * a.length)];

/** is the world point inside any pad, grown by `m` on every side? */
function inPad(pads: PadRect[], x: number, z: number, m: number) {
  for (const p of pads) {
    const dx = x - p.x, dz = z - p.z;
    const c = Math.cos(p.rot), s = Math.sin(p.rot);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < p.w / 2 + m && Math.abs(lz) < p.d / 2 + m) return true;
  }
  return false;
}
const nearMark = (marks: Mark[], x: number, z: number, m: number) => marks.some((k) => !k.padded && Math.hypot(k.x - x, k.z - z) < k.radius * 0.9 + m);

/** A rooftop water tower: tank on legs, conical cap. */
function waterTower(f: Frame, x: number, y: number, z: number, s = 1) {
  for (const [dx, dz] of [[-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02], [0.02, 0.02]]) f.put("box", [x + dx * s, y + 0.025 * s, z + dz * s], [0.006 * s, 0.05 * s, 0.006 * s], 0x5a4a3c);
  f.put("cyl", [x, y + 0.085 * s, z], [0.06 * s, 0.07 * s, 0.06 * s], 0x8a6a4e);
  f.put("cone", [x, y + 0.14 * s, z], [0.066 * s, 0.04 * s, 0.066 * s], 0x6b5a4a);
}

/** Rows of window panes on the two faces that look onto the street (`along`: the faces at ±z, else ±x). */
function panes(f: Frame, x: number, z: number, w: number, h: number, d: number, along: boolean, y0: number, step: number, tall = false) {
  const rows = Math.max(1, Math.round((h - y0 - 0.02) / step));
  const face = along ? w : d;
  const n = Math.max(1, Math.min(5, Math.round((face * 0.78) / 0.075)));
  const pw = Math.min(0.045, ((face * 0.78) / n) * 0.72), ph = tall ? step * 0.62 : 0.03;
  for (let i = 0; i < rows; i++) {
    const y = y0 + (i + 0.5) * ((h - y0 - 0.03) / rows);
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) * ((face * 0.78) / n);
      if (along) {
        f.put("win", [x + u, y, z + d / 2 + 0.002], [pw, ph, 0.006], 0xffffff);
        f.put("win", [x + u, y, z - d / 2 - 0.002], [pw, ph, 0.006], 0xffffff);
      } else {
        f.put("win", [x + w / 2 + 0.002, y, z + u], [0.006, ph, pw], 0xffffff);
        f.put("win", [x - w / 2 - 0.002, y, z + u], [0.006, ph, pw], 0xffffff);
      }
    }
  }
}

/** A walk-up: a rounded block, panes on the street faces, a stoop or a shop with an awning, maybe a fire escape, something on the roof. */
function walkup(f: Frame, x: number, z: number, w: number, h: number, d: number, color: number, along: boolean, st: Style, rnd: Rnd, lean: boolean) {
  f.put("rbox", [x, h / 2, z], [w, h, d], color);
  const shop = rnd() < st.shops && h > 0.14;
  // the street face: +z when `along`, else +x; the sign of `side` picks which way the front looks
  const side = rnd() < 0.5 ? 1 : -1;
  const fx = along ? x : x + side * (w / 2), fz = along ? z + side * (d / 2) : z; // centre of the front face at ground
  const fw = along ? w : d; // width of the front face
  // a unit vector along the front face, and one pointing out of it
  const ax = along ? 1 : 0, az = along ? 0 : 1, ox = along ? 0 : side, oz = along ? side : 0;
  panes(f, x, z, w, h, d, along, shop ? 0.075 : 0.04, lean ? 0.2 : 0.115);
  if (!lean) panes(f, x, z, w, h, d, !along, shop ? 0.075 : 0.04, 0.115);
  if (shop) {
    // a dark storefront band with a coloured awning over it
    f.put("box", [fx + ox * 0.003, 0.03, fz + oz * 0.003], [along ? fw * 0.88 : 0.006, 0.05, along ? 0.006 : fw * 0.88], 0x4a4340);
    f.put("box", [fx + ox * 0.018, 0.058, fz + oz * 0.018], [along ? fw * 0.6 : 0.036, 0.005, along ? 0.036 : fw * 0.6], pick(rnd, AWNING));
    if (rnd() < 0.5) f.put("glow", [fx + ox * 0.005, 0.082, fz + oz * 0.005], [along ? fw * 0.32 : 0.008, 0.014, along ? 0.008 : fw * 0.32], pick(rnd, [PAL.coral, PAL.yellow, 0x7ed7d1, 0xf6a5c0, 0xffffff]));
  } else if (h > 0.1 && rnd() < 0.6) {
    if (color === BRICK || color === BROWNSTONE) f.put("box", [x, 0.028, z], [w * 1.012, 0.056, d * 1.012], 0x8d6a58); // a stone base
    // a stoop: two steps up to the door, the door a dark slot
    const dx = (rnd() - 0.5) * fw * 0.4;
    f.put("box", [fx + ax * dx + ox * 0.014, 0.008, fz + az * dx + oz * 0.014], [along ? 0.04 : 0.028, 0.016, along ? 0.028 : 0.04], 0xd9cbb4);
    f.put("box", [fx + ax * dx + ox * 0.006, 0.02, fz + az * dx + oz * 0.006], [along ? 0.04 : 0.012, 0.012, along ? 0.012 : 0.04], 0xd9cbb4);
    f.put("box", [fx + ax * dx + ox * 0.002, 0.045, fz + az * dx + oz * 0.002], [along ? 0.024 : 0.004, 0.045, along ? 0.004 : 0.024], 0x3b3a42);
  }
  if (!lean && h > 0.2 && rnd() < 0.3) {
    // a fire escape zig-zagging down the front
    const dx = (rnd() - 0.5) * fw * 0.3;
    for (const o of [-0.03, 0.03]) f.put("box", [fx + ax * (dx + o) + ox * 0.012, h * 0.55, fz + az * (dx + o) + oz * 0.012], [0.004, h * 0.72, 0.004], PAL.ink);
    const n = Math.max(2, Math.round(h / 0.11));
    for (let i = 1; i <= n; i++) f.put("box", [fx + ax * dx + ox * 0.012, (i / (n + 1)) * h * 0.9, fz + az * dx + oz * 0.012], [along ? 0.07 : 0.02, 0.004, along ? 0.02 : 0.07], PAL.ink);
  }
  // the roof: a cornice on the low ones, then a water tower, a bulkhead and AC units
  if (h < 0.34) f.put("box", [x, h + 0.004, z], [w * 1.05, 0.008, d * 1.05], color === BROWNSTONE || color === BRICK ? 0xe6d6c0 : 0xf1e7da);
  const r = rnd();
  if (r < st.towers && h > 0.16) waterTower(f, x + (rnd() - 0.5) * w * 0.4, h, z + (rnd() - 0.5) * d * 0.4, 0.7 + Math.min(h, 0.6) * 0.5);
  else if (r < 0.65) f.put("box", [x + (rnd() - 0.5) * w * 0.5, h + 0.015, z + (rnd() - 0.5) * d * 0.5], [w * 0.22, 0.03, d * 0.28], 0xd9cbb4);
  if (!lean && rnd() < 0.35) for (let k = 0; k < 2; k++) f.put("box", [x + (rnd() - 0.5) * w * 0.7, h + 0.008, z + (rnd() - 0.5) * d * 0.7], [0.016, 0.014, 0.016], 0xb8b4ad);
}

/** A tower: two or three stepped tiers, vertical glass strips or stone window rows, a crown or a spire. */
function towerBlock(f: Frame, x: number, z: number, w: number, h: number, d: number, along: boolean, rnd: Rnd, lean: boolean) {
  const glass = rnd() < 0.45;
  const color = glass ? pick(rnd, [GLASS, SLATE, 0x8fa9ad, 0xb6c3c6]) : pick(rnd, [LIMESTONE, STONE, PALE, 0xcfc0ac, BRICK]);
  const tiers = h > 0.85 ? 3 : 2;
  const cuts = tiers === 3 ? [0.55, 0.3, 0.15] : [0.68, 0.32];
  let y = 0, ww = w, dd = d;
  cuts.forEach((c, i) => {
    const th = h * c;
    f.put("rbox", [x, y + th / 2, z], [ww, th, dd], color);
    panes(f, x, z, ww, y + th, dd, along, y + (i === 0 ? 0.05 : 0.01), lean ? 0.2 : 0.12, glass);
    if (!lean) panes(f, x, z, ww, y + th, dd, !along, y + (i === 0 ? 0.05 : 0.01), 0.12, glass);
    if (!glass) f.put("box", [x, y + th + 0.003, z], [ww * 1.04, 0.006, dd * 1.04], 0xf1e7da); // a setback cornice
    y += th;
    ww *= 0.78;
    dd *= 0.78;
  });
  // the crown
  const c = rnd();
  if (c < 0.35) {
    f.put("box", [x, y + 0.02, z], [ww * 0.5, 0.04, dd * 0.5], glass ? 0x6f8a8c : 0xd9cbb4);
    f.put("cyl", [x, y + 0.04 + h * 0.08, z], [0.008, h * 0.16, 0.008], PAL.steel);
  } else if (c < 0.6) waterTower(f, x + ww * 0.15, y, z - dd * 0.1, 0.9);
  else f.put("box", [x, y + 0.012, z], [ww * 0.6, 0.024, dd * 0.6], glass ? 0x6f8a8c : color);
}

/** A house with a hip roof, a porch, a driveway, a chimney and a yard. The front faces +z. */
function house(f: Frame, x: number, z: number, w: number, h: number, d: number, color: number, rnd: Rnd, toStreet: number) {
  f.put("box", [x, h / 2, z], [w, h, d], color);
  f.put("hip", [x, h + 0.035, z], [w * 1.14, 0.07, d * 1.14], pick(rnd, ROOF));
  const dz = Math.sign(toStreet) || 1;
  f.put("win", [x + w * 0.22, h * 0.55, z + dz * (d / 2 + 0.002)], [w * 0.22, 0.03, 0.006], 0xffffff);
  f.put("win", [x - w * 0.25, h * 0.55, z + dz * (d / 2 + 0.002)], [w * 0.18, 0.03, 0.006], 0xffffff);
  f.put("box", [x - w * 0.22, 0.03, z + dz * (d / 2 + 0.002)], [0.022, 0.05, 0.004], 0x3b3a42); // the door
  // a porch along the front, two posts holding its little roof
  f.put("box", [x, 0.008, z + dz * (d / 2 + 0.022)], [w * 0.7, 0.016, 0.044], 0xd9cbb4);
  f.put("box", [x, h * 0.62, z + dz * (d / 2 + 0.024)], [w * 0.74, 0.008, 0.05], pick(rnd, ROOF));
  for (const o of [-1, 1]) f.put("box", [x + o * w * 0.33, h * 0.31, z + dz * (d / 2 + 0.042)], [0.008, h * 0.62, 0.008], 0xfbfbf7);
  // the driveway, running out to the street
  f.put("box", [x + w * 0.62, 0.003, z + (dz * Math.abs(toStreet)) / 2], [0.045, 0.006, Math.abs(toStreet)], 0xc6b9a5);
  if (rnd() < 0.6) f.put("box", [x - w * 0.3, h + 0.07, z - dz * d * 0.2], [0.016, 0.07, 0.016], 0x8a5a4a); // chimney
  if (rnd() < 0.5) f.put("leaf", [x - w * 0.6, 0.03, z + dz * (d / 2 + 0.03)], [0.05, 0.05, 0.05], PAL.leaf[Math.floor(rnd() * 5)]); // a bush by the porch
}

/** A pocket park: lawn, a cross of paths, trees, benches, and a fountain or a playground in the middle. */
function park(f: Frame, cx: number, cz: number, cw: number, cd: number, rnd: Rnd, lean: boolean) {
  f.put("rbox", [cx, 0.008, cz], [cw * 0.96, 0.016, cd * 0.96], 0xa9c48a);
  f.put("box", [cx, 0.017, cz], [cw * 0.9, 0.006, 0.03], PAL.path);
  f.put("box", [cx, 0.017, cz], [0.03, 0.006, cd * 0.9], PAL.path);
  const n = (lean ? 2 : 3) + Math.floor(rnd() * (lean ? 2 : 3));
  for (let k = 0; k < n; k++) {
    const qx = (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.3) * cw, qz = (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.3) * cd;
    tree(f, cx + qx, cz + qz, 0.08 + rnd() * 0.06, Math.floor(rnd() * 5), rnd() < 0.12 ? "blossom" : "round");
  }
  for (const o of [-1, 1]) f.put("box", [cx + o * cw * 0.2, 0.03, cz + 0.035], [0.08, 0.012, 0.025], PAL.wood);
  const r = rnd();
  if (r < 0.35) {
    f.put("cyl", [cx, 0.022, cz], [0.11, 0.02, 0.11], 0xd9cbb4);
    f.put("cyl", [cx, 0.03, cz], [0.09, 0.012, 0.09], PAL.water);
    f.put("cyl", [cx, 0.05, cz], [0.012, 0.05, 0.012], 0xd9cbb4);
  } else if (r < 0.6) {
    f.put("box", [cx + 0.04, 0.03, cz - 0.03], [0.05, 0.04, 0.04], PAL.coral);
    f.put("box", [cx - 0.04, 0.025, cz - 0.03], [0.04, 0.03, 0.03], PAL.yellow);
    f.put("cyl", [cx, 0.045, cz + 0.03], [0.006, 0.07, 0.006], PAL.teal);
  }
}

/**
 * `clear` rects are open ground: no lot is built inside them, and the blocks beside them step down as they do beside a
 * pad, but the streets still cross them (the avenue in front of the Public Library, so the forecourt and the lions
 * stay in view)
 */
export function buildInfill(kit: Kit, pads: PadRect[], marks: Mark[], mobile = false, rails: PadRect[] = [], clear: PadRect[] = []) {
  // phones get about half the parts: fewer lots, street faces only, no sidewalk bands or crosswalks, fewer trees
  const density = mobile ? 0.55 : 1;
  // every borough, and the border pieces that share a landmass with one (the Brooklyn–Queens border builds in
  // Brooklyn's style); a piece defers to the boroughs it overlaps, and every lot keeps the shore margin from the
  // landmass's real shore, not from the borough's old outline, which is now an inland seam
  for (const isl of [...ISLANDS, ...PIECES.filter((q) => q.style)]) {
    const st = STYLE[isl.style ?? isl.id];
    if (!st) continue;
    const land = LANDMASSES.find((l) => l.members?.includes(isl)) ?? isl;
    const owners = isl.style ? (land.members ?? []).filter((m) => m !== isl && !m.nofill && !m.style) : [];
    const rnd = mulberry32(isl.id.length * 131 + 7);
    const f = kit.frame(isl.x, TOP, isl.z, isl.rot); // island-local: x along rx, z along rz
    const free = (lx: number, lz: number, edge: number, padM: number) => {
      const [X, Z] = islandAt(isl, lx, lz);
      return insideIsland(isl, X, Z, 0) && insideIsland(land, X, Z, edge) && !owners.some((m) => insideIsland(m, X, Z)) && !inPad(pads, X, Z, padM) && !nearMark(marks, X, Z, padM);
    };
    // a lot also keeps off the el's corridor (the streets and lamps run under the track as they would)
    const freeLot = (lx: number, lz: number, edge: number, padM: number) => {
      const [X, Z] = islandAt(isl, lx, lz);
      return free(lx, lz, edge, padM) && !inPad(rails, X, Z, padM) && !inPad(clear, X, Z, padM);
    };
    const nx = Math.ceil((isl.rx * 1.15) / st.sx), nz = Math.ceil((isl.rz * 1.15) / st.sz);

    // ── streets: the grid lines as short flat segments wherever there's land and no pad; crosswalks and lamps at corners ──
    const SEG = 0.14;
    for (let i = -nx; i <= nx; i++) {
      const lx = i * st.sx;
      for (let lz = -isl.rz * 1.2; lz < isl.rz * 1.2; lz += SEG) if (free(lx, lz + SEG / 2, 0.2, 0.02)) {
        if (!mobile) f.put("box", [lx, 0.003, lz + SEG / 2], [0.13, 0.006, SEG * 1.06], SIDEWALK);
        f.put("box", [lx, 0.0045, lz + SEG / 2], [0.075, 0.008, SEG * 1.06], st.street);
      }
    }
    for (let j = -nz; j <= nz; j++) {
      const lz = j * st.sz;
      for (let lx = -isl.rx * 1.2; lx < isl.rx * 1.2; lx += SEG) if (free(lx + SEG / 2, lz, 0.2, 0.02)) {
        if (!mobile) f.put("box", [lx + SEG / 2, 0.003, lz], [SEG * 1.06, 0.006, 0.13], SIDEWALK);
        f.put("box", [lx + SEG / 2, 0.0045, lz], [SEG * 1.06, 0.008, 0.075], st.street);
      }
    }
    for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) {
      const lx = i * st.sx, lz = j * st.sz;
      if (!free(lx, lz, 0.3, 0.06)) continue;
      if (!mobile && rnd() < 0.5) for (const o of [-0.065, 0.065]) f.put("box", [lx + o, 0.0095, lz], [0.022, 0.004, 0.07], 0xf7f0e4); // crosswalks
      if (rnd() < 0.3) {
        f.put("cyl", [lx + 0.06, 0.09, lz + 0.06], [0.012, 0.18, 0.012], PAL.ink);
        f.put("glowsphere", [lx + 0.06, 0.2, lz + 0.06], [0.035, 0.035, 0.035], 0xffe2a8);
      }
    }

    // ── blocks: each cell between four streets becomes a park, or lots of buildings placed one by one ──
    const gutter = 0.06; // half a street plus a sidewalk
    const EDGE = 0.27, PADM = 0.09; // lots stop just inside the shore road, and a sidewalk short of every pad
    for (let i = -nx; i < nx; i++) for (let j = -nz; j < nz; j++) {
      const x0 = i * st.sx + gutter, x1 = (i + 1) * st.sx - gutter, z0 = j * st.sz + gutter, z1 = (j + 1) * st.sz - gutter;
      const cw = x1 - x0, cd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (!free(cx, cz, EDGE - 0.02, 0.03)) continue;
      const whole = ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][]).every(([a, b]) => freeLot(a, b, EDGE, PADM));
      const roll = rnd();
      if (whole && roll < st.park) {
        park(f, cx, cz, cw, cd, rnd, mobile);
        continue;
      }
      if (whole && roll < st.park + 0.05) continue; // an empty lot now and then keeps it from gridding up
      if (st.houses) {
        // houses in two rows, each facing its own street, yards between
        const n = 2 + Math.floor(rnd() * 2), lw = cw / n;
        for (const row of [-1, 1]) for (let k = 0; k < n; k++) {
          if (rnd() > density * 0.85) continue;
          const hx = x0 + lw * (k + 0.5), hz = cz + row * cd * 0.27;
          const w = lw * (0.46 + rnd() * 0.14), d = cd * 0.3, h = st.low[0] + rnd() * (st.low[1] - st.low[0]);
          const ok = ([[hx - w / 2, hz - d / 2], [hx + w / 2, hz - d / 2], [hx + w / 2, hz + d / 2], [hx - w / 2, hz + d / 2]] as [number, number][]).every(([a, b]) => freeLot(a, b, EDGE, PADM));
          if (!ok) continue;
          house(f, hx, hz, w, h, d, pick(rnd, st.walls), rnd, row * (cd / 2 - row * (hz - cz) - d / 2 + 0.02));
          if (rnd() < (mobile ? 0.3 : 0.6)) tree(f, hx + (rnd() < 0.5 ? -1 : 1) * lw * 0.38, hz - row * d * 0.3, 0.06 + rnd() * 0.04, Math.floor(rnd() * 5));
        }
        continue;
      }
      // walk-ups shoulder to shoulder along the long side of the block, a stepped tower now and then
      const alongX = cw >= cd;
      const span = alongX ? cw : cd, across = alongX ? cd : cw;
      const n = Math.max(1, Math.round(span / (0.12 + rnd() * 0.07)));
      const lot = span / n;
      for (let k = 0; k < n; k++) {
        if (rnd() > density) continue;
        const u = (alongX ? x0 : z0) + lot * (k + 0.5);
        const off0 = 0;
        // the blocks step down toward the dioramas: nothing within 0.3 of a pad rises above a low walk-up, measured
        // from the lot's corners so a tower touching a pad can't slip through on its centre point
        const hw = alongX ? lot / 2 : across / 2, hd = alongX ? across / 2 : lot / 2, ux = alongX ? u : cx + off0, uz = alongX ? cz + off0 : u;
        const byPad = !free(ux, uz, 0, 0.3) || ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]).some(([a, b]) => {
          const [WX, WZ] = islandAt(isl, ux + a * hw, uz + b * hd);
          return inPad(pads, WX, WZ, 0.3) || inPad(clear, WX, WZ, 0.45) || nearMark(marks, WX, WZ, 0.3);
        });
        const tall = !byPad && rnd() < st.tallP;
        const h = tall ? st.tall[0] + rnd() * (st.tall[1] - st.tall[0]) : Math.min(st.low[0] + rnd() * (st.low[1] - st.low[0]), byPad ? st.low[0] + 0.12 : 9);
        const w = lot * (0.84 + rnd() * 0.1), depth = across * (tall ? 0.5 + rnd() * 0.2 : 0.6 + rnd() * 0.32);
        const off = (rnd() - 0.5) * (across - depth) * (tall ? 1 : 0.5);
        const bx = alongX ? u : cx + off, bz = alongX ? cz + off : u;
        const bw = alongX ? w : depth, bd = alongX ? depth : w;
        const ok = ([[bx - bw / 2, bz - bd / 2], [bx + bw / 2, bz - bd / 2], [bx + bw / 2, bz + bd / 2], [bx - bw / 2, bz + bd / 2]] as [number, number][]).every(([a, b]) => freeLot(a, b, EDGE, PADM));
        if (!ok) continue;
        if (tall) towerBlock(f, bx, bz, bw, h, bd, alongX, rnd, mobile);
        else walkup(f, bx, bz, bw, h, bd, pick(rnd, st.walls), alongX, st, rnd, mobile);
      }
      // street trees along both sidewalks of the long side
      for (let t = 0.08; t < span; t += 0.14) {
        if (rnd() > (mobile ? 0.25 : 0.55)) continue;
        const side = rnd() < 0.5 ? -1 : 1;
        const tx = alongX ? x0 + t : cx + side * (cw / 2 + 0.035), tz = alongX ? cz + side * (cd / 2 + 0.035) : z0 + t;
        if (freeLot(tx, tz, 0.28, 0.06)) tree(f, tx, tz, 0.06 + rnd() * 0.03, Math.floor(rnd() * 5));
      }
    }
  }
}
