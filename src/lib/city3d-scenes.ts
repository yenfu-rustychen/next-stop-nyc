/**
 * Clay NYC scenes: the places that matter, each a little diorama at its real spot — landmarks with props
 * around them and paths for the people who walk there. Plus the roads the cabs drive and the water routes.
 */
import * as THREE from "three";
import { Kit, PAL, TOP, toXZ, type V3 } from "@/lib/city3d-kit";

export type LL = [number, number];
export type Scene = { id: string; name: string; blurb: string; lat: number; lon: number; label: number; crowd: number; radius: number };

type F = ReturnType<Kit["frame"]>;

// ── little props ──
export function tree(f: F, x: number, z: number, h = 0.16, color: number = PAL.leaf[0], kind: "round" | "pine" | "blossom" = "round") {
  f.put("cyl", [x, h * 0.25, z], [0.018, h * 0.5, 0.018], PAL.wood);
  if (kind === "pine") {
    f.put("cone", [x, h * 0.6, z], [h * 0.55, h * 0.55, h * 0.55], 0x6f8a62);
    f.put("cone", [x, h * 0.85, z], [h * 0.4, h * 0.45, h * 0.4], 0x728f5f);
  } else {
    f.put("ico", [x, h * 0.75, z], [h * 0.62, h * 0.55, h * 0.62], kind === "blossom" ? PAL.pink : color);
    f.put("ico", [x + h * 0.12, h * 0.95, z - h * 0.05], [h * 0.4, h * 0.36, h * 0.4], kind === "blossom" ? 0xf6cbd6 : color);
  }
}
function planter(f: F, x: number, z: number) {
  f.put("rbox", [x, 0.02, z], [0.06, 0.04, 0.06], PAL.coral);
  f.put("ico", [x, 0.075, z], [0.07, 0.065, 0.07], PAL.leaf[1]);
}
function lamp(f: F, x: number, z: number) {
  f.put("cyl", [x, 0.06, z], [0.008, 0.12, 0.008], PAL.ink);
  f.put("glowsphere", [x, 0.125, z], [0.022, 0.022, 0.022], 0xffe2a8);
}
function bench(f: F, x: number, z: number, r = 0) {
  f.put("box", [x, 0.018, z], [0.07, 0.008, 0.022], PAL.wood, r);
  f.put("box", [x, 0.03, z + 0.01], [0.07, 0.02, 0.006], PAL.wood, r);
}
export function house(f: F, x: number, z: number, w: number, h: number, d: number, wall: number, roof: number, r = 0) {
  f.put("rbox", [x, h / 2, z], [w, h, d], wall, r);
  f.put("hip", [x, h + 0.035, z], [w * 0.8, 0.07, d * 0.9], roof, r);
  for (const k of [-0.25, 0.25]) f.put("win", [x + k * w, h * 0.55, z + d / 2 + 0.001], [w * 0.18, h * 0.22, 0.004], 0xffffff, r);
}
/** A tower with window bands on its faces. */
function tower(f: F, x: number, z: number, w: number, h: number, d: number, color: number, r = 0) {
  f.put("rbox", [x, h / 2, z], [w, h, d], color, r);
  const bands = Math.max(2, Math.round(h / 0.11));
  for (let i = 0; i < bands; i++) {
    const y = 0.07 + (i + 0.5) * ((h - 0.1) / bands);
    f.put("win", [x, y, z + d / 2 + 0.002], [w * 0.78, 0.03, 0.004], 0xffffff, r);
    f.put("win", [x + w / 2 + 0.002, y, z], [0.004, 0.03, d * 0.78], 0xffffff, r);
  }
}
function plaza(f: F, r: number, color = 0xefe3d0) {
  f.put("cyl", [0, 0.004, 0], [r * 2, 0.008, r * 2], color);
}

// ── the scenes ──
export const SCENES: Scene[] = [
  { id: "times", name: "Times Square", blurb: "Billboards, the red steps and the TKTS booth — loud, bright, once is plenty.", lat: 40.758, lon: -73.9855, label: 1.3, crowd: 26, radius: 0.32 },
  { id: "empire", name: "Empire State Building", blurb: "The Art Deco classic on 34th St — the 86th-floor deck is open-air.", lat: 40.7484, lon: -73.9857, label: 2.6, crowd: 8, radius: 0.28 },
  { id: "chrysler", name: "Chrysler Building", blurb: "The steel sunburst crown on 42nd and Lex.", lat: 40.7516, lon: -73.9755, label: 1.9, crowd: 4, radius: 0.22 },
  { id: "grandcentral", name: "Grand Central", blurb: "The most beautiful room in New York — look up at the ceiling.", lat: 40.7527, lon: -73.9772, label: 0.7, crowd: 10, radius: 0.25 },
  { id: "central", name: "Central Park", blurb: "Bethesda Terrace, Bow Bridge and the boathouse, all in the middle of the park.", lat: 40.7812, lon: -73.9665, label: 0.8, crowd: 26, radius: 0.9 },
  { id: "wtc", name: "One World Trade", blurb: "The tallest building in the Western Hemisphere, over the 9/11 Memorial pools.", lat: 40.7127, lon: -74.0134, label: 3.0, crowd: 12, radius: 0.32 },
  { id: "flatiron", name: "Flatiron Building", blurb: "The wedge where Broadway crosses Fifth.", lat: 40.7411, lon: -73.9897, label: 1.0, crowd: 6, radius: 0.2 },
  { id: "vessel", name: "Hudson Yards & the High Line", blurb: "The Vessel's honeycomb stairs and the park on an old rail line.", lat: 40.7538, lon: -74.0022, label: 1.7, crowd: 14, radius: 0.32 },
  { id: "brooklynbridge", name: "Brooklyn Bridge", blurb: "Walk it from Manhattan toward DUMBO for the skyline behind you.", lat: 40.7061, lon: -73.9969, label: 0.9, crowd: 0, radius: 0.2 },
  { id: "dumbo", name: "DUMBO", blurb: "Jane's Carousel and the Manhattan Bridge framed down Washington St.", lat: 40.7033, lon: -73.9881, label: 0.8, crowd: 14, radius: 0.28 },
  { id: "liberty", name: "Statue of Liberty", blurb: "Ferries from the Battery; book pedestal or crown tickets ahead.", lat: 40.6892, lon: -74.0445, label: 1.2, crowd: 6, radius: 0.22 },
  { id: "coney", name: "Coney Island", blurb: "The Wonder Wheel, the Cyclone, Nathan's and the boardwalk.", lat: 40.5745, lon: -73.9805, label: 1.0, crowd: 24, radius: 0.55 },
  { id: "unisphere", name: "Flushing Meadows", blurb: "The 1964 World's Fair globe, with Citi Field next door.", lat: 40.7465, lon: -73.8448, label: 1.0, crowd: 12, radius: 0.45 },
  { id: "yankee", name: "Yankee Stadium", blurb: "The Bronx ballpark — take the 4, B or D to 161 St.", lat: 40.8296, lon: -73.9262, label: 0.8, crowd: 14, radius: 0.4 },
  { id: "garden", name: "NY Botanical Garden", blurb: "The glass conservatory and 250 acres of gardens in the Bronx.", lat: 40.8634, lon: -73.8795, label: 0.8, crowd: 10, radius: 0.4 },
  { id: "prospect", name: "Prospect Park", blurb: "Grand Army Plaza's arch, the Long Meadow and the lake.", lat: 40.6702, lon: -73.9697, label: 0.8, crowd: 16, radius: 0.55 },
  { id: "stgeorge", name: "St. George & the Ferry", blurb: "The free orange ferry: 25 minutes past the Statue, both ways.", lat: 40.6437, lon: -74.0723, label: 0.8, crowd: 10, radius: 0.3 },
  { id: "lic", name: "Long Island City", blurb: "Gantry Plaza, the Pepsi-Cola sign and the best Midtown view.", lat: 40.7465, lon: -73.9585, label: 0.8, crowd: 10, radius: 0.3 },
];

export type Built = { walkPaths: THREE.Vector3[][]; spinners: { obj: THREE.Object3D; axis: "x" | "y" | "z"; speed: number }[] };

/** Build every scene into the kit. Moving parts (the Wonder Wheel, the carousel) come back as groups to spin. */
export function buildScenes(kit: Kit, scene: THREE.Scene, solid: THREE.Material): Built {
  const walkPaths: THREE.Vector3[][] = [];
  const spinners: Built["spinners"] = [];
  const at = (id: string, rot = 0) => {
    const s = SCENES.find((x) => x.id === id)!;
    const [x, z] = toXZ(s.lat, s.lon);
    return kit.frame(x, TOP, z, rot);
  };
  const loop = (id: string, r: number, n = 18) => {
    const s = SCENES.find((x) => x.id === id)!;
    const [x, z] = toXZ(s.lat, s.lon);
    walkPaths.push(Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return new THREE.Vector3(x + Math.cos(a) * r, TOP + 0.01, z + Math.sin(a) * r * 0.8);
    }));
  };
  const along = (pts: LL[], y = TOP + 0.01) => walkPaths.push(pts.map(([la, lo]) => { const [x, z] = toXZ(la, lo); return new THREE.Vector3(x, y, z); }));

  // Times Square: billboards on slim towers, the red steps, a crowd
  {
    const f = at("times", 0.52);
    plaza(f, 0.3, 0xf0e2cf);
    const SIGN = [0xe8443a, 0x3aa3e8, 0xf7c948, 0x9b5de5, 0x2ec27e, 0xff7eb6];
    [[-0.2, -0.14, 0.9], [0.2, -0.12, 1.05], [-0.22, 0.14, 0.75], [0.22, 0.16, 0.85], [0, -0.26, 1.2]].forEach(([x, z, h], i) => {
      tower(f, x, z, 0.13, h, 0.13, [0xe9dccb, 0xd9cbbb, 0xf2e8da][i % 3]);
      f.put("glow", [x + (x < 0 ? 0.068 : -0.068), h * 0.6, z], [0.008, h * 0.35, 0.11], SIGN[i % SIGN.length]);
      f.put("glow", [x, h * 0.35, z + 0.068], [0.11, 0.12, 0.008], SIGN[(i + 2) % SIGN.length]);
    });
    for (let i = 0; i < 5; i++) f.put("box", [0, 0.012 + i * 0.012, 0.02 + i * 0.022], [0.16, 0.012, 0.024], 0xd9443a);
    f.put("rbox", [0, 0.03, -0.06], [0.08, 0.05, 0.04], PAL.coral);
    for (const [x, z] of [[-0.1, 0.22], [0.1, 0.22], [-0.27, 0], [0.27, 0]]) planter(f, x, z);
    loop("times", 0.14, 14);
  }
  // Empire State
  {
    const f = at("empire", 0.52);
    plaza(f, 0.24);
    f.put("rbox", [0, 0.25, 0], [0.34, 0.5, 0.3], 0xefe3cf);
    f.put("rbox", [0, 0.92, 0], [0.26, 0.85, 0.22], 0xefe3cf);
    f.put("rbox", [0, 1.55, 0], [0.18, 0.4, 0.15], 0xefe3cf);
    f.put("glow", [0, 1.82, 0], [0.11, 0.16, 0.1], 0xfcd27a);
    f.put("cyl", [0, 2.1, 0], [0.025, 0.42, 0.025], PAL.steel);
    for (let i = 0; i < 6; i++) f.put("win", [0, 0.6 + i * 0.16, 0.112], [0.18, 0.05, 0.004], 0xffffff);
    loop("empire", 0.22, 12);
  }
  // Chrysler
  {
    const f = at("chrysler", 0.52);
    f.put("rbox", [0, 0.55, 0], [0.2, 1.1, 0.2], 0xe9dccb);
    for (let i = 0; i < 4; i++) f.put("cone", [0, 1.18 + i * 0.07, 0], [0.2 - i * 0.04, 0.12, 0.2 - i * 0.04], PAL.steel);
    f.put("cyl", [0, 1.55, 0], [0.012, 0.22, 0.012], PAL.steel);
    for (let i = 0; i < 5; i++) f.put("win", [0, 0.25 + i * 0.17, 0.102], [0.14, 0.05, 0.004], 0xffffff);
  }
  // Grand Central: wide Beaux-Arts hall with the clock
  {
    const f = at("grandcentral", 0.52);
    f.put("rbox", [0, 0.09, 0], [0.34, 0.18, 0.22], 0xe8dcc6);
    f.put("rbox", [0, 0.2, 0], [0.24, 0.06, 0.16], 0xe8dcc6);
    for (const x of [-0.1, 0, 0.1]) f.put("win", [x, 0.1, 0.112], [0.06, 0.11, 0.004], 0xffffff);
    f.put("glowsphere", [0, 0.2, 0.09], [0.04, 0.04, 0.02], 0xfcea8b);
    f.put("sphere", [0, 0.26, 0.06], [0.05, 0.05, 0.05], 0x6fae96);
    for (const x of [-0.14, 0.14]) planter(f, x, 0.17);
    loop("grandcentral", 0.2, 12);
  }
  // Central Park: the lake, Bow Bridge, Bethesda fountain, lots of trees, people on the loop
  {
    const f = at("central", -0.98);
    f.put("cyl", [0.05, 0.006, 0.25], [0.5, 0.01, 0.32], 0x8fc6cc);
    f.put("torus", [0.05, 0.02, 0.1], [0.12, 0.12, 0.06], 0xefe3cf, 0, Math.PI / 2);
    f.put("cyl", [-0.05, 0.03, 0], [0.12, 0.05, 0.12], 0xe8dcc6);
    f.put("cyl", [-0.05, 0.07, 0], [0.03, 0.08, 0.03], 0xe8dcc6);
    f.put("sphere", [-0.05, 0.12, 0], [0.03, 0.03, 0.03], 0x6fae96);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 0.3 + (i % 3) * 0.12;
      tree(f, Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.9, 0.14 + (i % 4) * 0.03, PAL.leaf[i % 3], i % 7 === 0 ? "blossom" : "round");
    }
    for (const [x, z] of [[-0.25, -0.15], [0.3, -0.1], [-0.15, 0.2]]) bench(f, x, z);
    for (const [x, z] of [[-0.35, 0], [0.4, 0.05], [0, -0.3]]) lamp(f, x, z);
    loop("central", 0.55, 24);
    loop("central", 0.35, 18);
  }
  // One World Trade with the memorial pools
  {
    const f = at("wtc", 0.52);
    plaza(f, 0.3, 0xeae0d0);
    const g = new THREE.CylinderGeometry(0.05, 0.2, 2.5, 4, 1);
    g.rotateY(Math.PI / 4);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9fbcbb, roughness: 0.35, metalness: 0.1 }));
    const p = f.at([0, 1.37, -0.05]);
    m.position.set(...p);
    m.rotation.y = 0.52;
    m.castShadow = true;
    scene.add(m);
    f.put("rbox", [0, 0.06, -0.05], [0.3, 0.12, 0.3], 0xe9dccb);
    f.put("cyl", [0, 2.85, -0.05], [0.01, 0.45, 0.01], PAL.steel);
    for (const x of [-0.12, 0.12]) {
      f.put("box", [x, 0.006, 0.2], [0.12, 0.012, 0.12], 0x3e7c8c);
      f.put("box", [x, 0.01, 0.2], [0.13, 0.01, 0.13], 0x2f3437);
    }
    tower(f, -0.26, -0.18, 0.14, 0.9, 0.14, 0xd9cbbb);
    tower(f, 0.27, -0.2, 0.13, 1.1, 0.13, 0xc9d6d4);
    loop("wtc", 0.24, 14);
  }
  // Flatiron
  {
    const f = at("flatiron", 0.1);
    f.put("tri", [0, 0.32, 0], [0.24, 0.64, 0.24], 0xe7c8b4, Math.PI / 6);
    for (let i = 0; i < 5; i++) f.put("win", [0, 0.1 + i * 0.11, 0.065], [0.12, 0.04, 0.004], 0xffffff, Math.PI / 6);
    loop("flatiron", 0.16, 10);
  }
  // Hudson Yards: the Vessel and glass towers; the High Line
  {
    const f = at("vessel", 0.52);
    plaza(f, 0.28);
    f.put("cone", [0, 0.15, 0.05], [0.2, 0.3, 0.2], 0xc8875a, 0, Math.PI);
    f.put("torus", [0, 0.29, 0.05], [0.2, 0.2, 0.2], 0xb4744c, 0, Math.PI / 2);
    tower(f, -0.18, -0.15, 0.15, 1.45, 0.15, 0xb9cfcc);
    tower(f, 0.15, -0.2, 0.13, 1.2, 0.13, 0xc9d6d4);
    loop("vessel", 0.2, 12);
    along([[40.7399, -74.0081], [40.7445, -74.0066], [40.7485, -74.0046], [40.7525, -74.0028]], TOP + 0.09);
    // the High Line deck
    const hl: LL[] = [[40.7399, -74.0081], [40.7445, -74.0066], [40.7485, -74.0046], [40.7525, -74.0028]];
    for (let i = 0; i < hl.length - 1; i++) {
      const [ax, az] = toXZ(...hl[i]), [bx, bz] = toXZ(...hl[i + 1]);
      const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
      kit.add("box", [(ax + bx) / 2, TOP + 0.07, (az + bz) / 2], [len, 0.02, 0.06], 0x8a9a7c, -ang);
      for (let k = 0.2; k < 1; k += 0.3) kit.add("ico", [ax + (bx - ax) * k, TOP + 0.11, az + (bz - az) * k], [0.04, 0.035, 0.04], PAL.leaf[1]);
    }
  }
  // DUMBO: brick warehouses and Jane's Carousel (spins)
  {
    const f = at("dumbo", 0.3);
    for (const [x, z, h] of [[-0.15, -0.12, 0.28], [0.12, -0.15, 0.34], [-0.05, 0.1, 0.22]]) tower(f, x, z, 0.16, h, 0.12, PAL.brick);
    const c = new THREE.Group();
    const cm = (g: THREE.BufferGeometry, color: number, y: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
      m.position.y = y;
      m.castShadow = true;
      c.add(m);
    };
    cm(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 16), 0xefe3cf, 0.008);
    cm(new THREE.ConeGeometry(0.08, 0.05, 16), PAL.coral, 0.1);
    for (let i = 0; i < 6; i++) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.012), new THREE.MeshStandardMaterial({ color: [0xffffff, PAL.yellow, PAL.pink][i % 3] }));
      const a = (i / 6) * Math.PI * 2;
      h.position.set(Math.cos(a) * 0.05, 0.035, Math.sin(a) * 0.05);
      c.add(h);
    }
    c.position.set(...f.at([0.18, 0, 0.12]));
    scene.add(c);
    spinners.push({ obj: c, axis: "y", speed: 0.6 });
    loop("dumbo", 0.2, 12);
  }
  // Statue of Liberty on its island
  {
    const f = at("liberty");
    f.put("cyl", [0, -0.18, 0], [0.7, 0.4, 0.7], 0xe9dccb);
    f.put("tri", [0, 0.03, 0], [0.3, 0.06, 0.3], 0xd8ccb8);
    f.put("rbox", [0, 0.13, 0], [0.13, 0.16, 0.13], 0xd8ccb8);
    f.put("cone", [0, 0.36, 0], [0.13, 0.32, 0.13], 0x6fae96);
    f.put("sphere", [0, 0.56, 0], [0.07, 0.07, 0.07], 0x6fae96);
    f.put("cone", [0, 0.61, 0], [0.09, 0.05, 0.09], 0x6fae96);
    f.put("cyl", [0.045, 0.64, 0], [0.018, 0.16, 0.018], 0x6fae96, 0, 0, -0.2);
    f.put("glowsphere", [0.06, 0.73, 0], [0.04, 0.04, 0.04], 0xffc777);
    for (let i = 0; i < 6; i++) tree(f, Math.cos(i) * 0.24, Math.sin(i) * 0.24, 0.1, PAL.leaf[i % 3]);
    loop("liberty", 0.2, 12);
  }
  // Coney Island: beach, boardwalk, the Cyclone, Parachute Jump, the Wonder Wheel (spins)
  {
    const f = at("coney");
    f.put("box", [0, -0.004, 0.3], [1.3, 0.02, 0.22], PAL.sand);
    f.put("box", [0, 0.01, 0.17], [1.3, 0.012, 0.05], PAL.wood);
    for (let i = 0; i < 9; i++) {
      const x = -0.55 + i * 0.13;
      f.put("cyl", [x, 0.04, 0.32], [0.006, 0.07, 0.006], 0xffffff);
      f.put("cone", [x, 0.08, 0.32], [0.08, 0.03, 0.08], [PAL.coral, PAL.sea, PAL.yellow][i % 3]);
    }
    f.put("cyl", [-0.38, 0.4, -0.05], [0.025, 0.8, 0.025], 0xd9443a);
    f.put("cyl", [-0.38, 0.8, -0.05], [0.2, 0.03, 0.2], 0xd9443a);
    // the Cyclone: a white wooden hump track
    for (let i = 0; i < 12; i++) {
      const t = i / 11, x = 0.15 + t * 0.35, y = 0.06 + Math.abs(Math.sin(t * Math.PI * 2)) * 0.14;
      f.put("box", [x, y / 2, -0.12], [0.012, y, 0.012], 0xfbf4e8);
      f.put("box", [x, y, -0.12], [0.034, 0.012, 0.03], PAL.coral);
    }
    const wheel = new THREE.Group();
    const wm = new THREE.MeshStandardMaterial({ color: 0xd9443a, roughness: 0.6 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 36), wm);
    wheel.add(ring);
    for (let i = 0; i < 8; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.006, 0.006), new THREE.MeshStandardMaterial({ color: 0xfbf4e8 }));
      spoke.rotation.z = (i / 8) * Math.PI;
      wheel.add(spoke);
      const car = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: [PAL.yellow, PAL.sea, PAL.pink][i % 3] }));
      const a = (i / 8) * Math.PI * 2;
      car.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.02);
      wheel.add(car);
    }
    wheel.position.set(...f.at([0, 0.29, -0.05]));
    wheel.castShadow = true;
    scene.add(wheel);
    spinners.push({ obj: wheel, axis: "z", speed: 0.25 });
    f.put("box", [-0.08, 0.14, -0.05], [0.02, 0.28, 0.02], 0xfbf4e8, 0, 0, 0.3);
    f.put("box", [0.08, 0.14, -0.05], [0.02, 0.28, 0.02], 0xfbf4e8, 0, 0, -0.3);
    along([[40.5733, -73.995], [40.5738, -73.981], [40.5745, -73.967], [40.5755, -73.955]]);
    loop("coney", 0.3, 16);
  }
  // Flushing Meadows: the Unisphere and Citi Field
  {
    const f = at("unisphere");
    f.put("cyl", [0, 0.006, 0], [0.5, 0.012, 0.5], 0x8fc6cc);
    f.put("cyl", [0, 0.08, 0], [0.04, 0.14, 0.04], PAL.steel);
    const glob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: PAL.steel, wireframe: true }));
    glob.position.set(...f.at([0, 0.34, 0]));
    scene.add(glob);
    spinners.push({ obj: glob, axis: "y", speed: 0.15 });
    f.put("torus", [0, 0.34, 0], [0.44, 0.44, 0.44], PAL.steel, 0, Math.PI / 2.4);
    // Citi Field
    const g = at("unisphere");
    g.put("cyl", [-0.35, 0.07, -0.55], [0.5, 0.14, 0.42], 0x3e6db0);
    g.put("cyl", [-0.35, 0.09, -0.55], [0.4, 0.12, 0.33], 0x8db86f);
    for (let i = 0; i < 10; i++) tree(f, Math.cos(i * 0.63) * 0.42, Math.sin(i * 0.63) * 0.42, 0.12, PAL.leaf[i % 3]);
    loop("unisphere", 0.32, 16);
  }
  // Yankee Stadium
  {
    const f = at("yankee");
    f.put("cyl", [0, 0.08, 0], [0.62, 0.16, 0.52], 0xe8e2d8);
    f.put("cyl", [0, 0.1, 0], [0.5, 0.15, 0.42], 0x8db86f);
    f.put("box", [0.06, 0.18, 0.04], [0.05, 0.004, 0.05], 0xd8b88a, Math.PI / 4);
    for (const x of [-0.25, 0.25]) {
      f.put("cyl", [x, 0.25, -0.2], [0.01, 0.5, 0.01], PAL.steel);
      f.put("glow", [x, 0.5, -0.2], [0.08, 0.04, 0.02], 0xfff4cc);
    }
    loop("yankee", 0.4, 16);
  }
  // Botanical Garden: the glass conservatory
  {
    const f = at("garden");
    f.put("rbox", [0, 0.05, 0], [0.5, 0.1, 0.14], 0xe7efe8);
    f.put("dome", [0, 0.1, 0], [0.18, 0.2, 0.18], 0xbfe0dc);
    for (let i = 0; i < 18; i++) tree(f, Math.cos(i * 0.35) * (0.28 + (i % 2) * 0.1), 0.2 + Math.sin(i * 0.35) * 0.18, 0.12, PAL.leaf[i % 3], i % 4 === 0 ? "blossom" : "round");
    loop("garden", 0.32, 14);
  }
  // Prospect Park: Grand Army Plaza arch, the meadow, the lake
  {
    const f = at("prospect");
    f.put("box", [0, 0.12, -0.45], [0.16, 0.24, 0.06], 0xe8dcc6);
    f.put("box", [0, 0.07, -0.45], [0.07, 0.14, 0.07], 0x8a7a6c);
    f.put("cyl", [0.15, 0.006, 0.2], [0.35, 0.01, 0.25], 0x8fc6cc);
    for (let i = 0; i < 22; i++) tree(f, Math.cos(i * 0.29) * 0.42, Math.sin(i * 0.29) * 0.42, 0.13, PAL.leaf[i % 3]);
    loop("prospect", 0.3, 18);
  }
  // St. George ferry terminal
  {
    const f = at("stgeorge", 0.6);
    f.put("rbox", [0, 0.07, 0], [0.32, 0.14, 0.16], 0xe8dcc6);
    f.put("box", [0, 0.16, 0], [0.34, 0.03, 0.18], PAL.coral);
    for (let i = 0; i < 6; i++) house(f, -0.3 + (i % 3) * 0.15, -0.25 - Math.floor(i / 3) * 0.14, 0.09, 0.08, 0.08, PAL.wall, PAL.coral);
    loop("stgeorge", 0.22, 12);
  }
  // Long Island City: Gantry Plaza cranes and the Pepsi-Cola sign
  {
    const f = at("lic", -0.2);
    for (const z of [-0.08, 0.08]) {
      f.put("box", [-0.12, 0.12, z], [0.03, 0.24, 0.03], 0x2f3437);
      f.put("box", [-0.17, 0.22, z], [0.12, 0.03, 0.03], 0x2f3437);
    }
    f.put("glow", [-0.18, 0.12, 0.25], [0.24, 0.06, 0.01], 0xe8443a);
    tower(f, 0.15, -0.1, 0.13, 0.7, 0.13, 0xc9d6d4);
    tower(f, 0.15, 0.12, 0.12, 0.55, 0.12, 0xe9dccb);
    loop("lic", 0.2, 12);
  }
  void solid;
  return { walkPaths, spinners };
}

/** Avenues and highways the cabs drive (and the bridges they cross). */
export const ROADS: LL[][] = [
  // FDR Drive
  [[40.7015, -74.0115], [40.7085, -73.998], [40.7105, -73.978], [40.7275, -73.973], [40.745, -73.9715], [40.7585, -73.958], [40.7735, -73.944], [40.7875, -73.937], [40.799, -73.929]],
  // West Side Highway
  [[40.7045, -74.0165], [40.7175, -74.0135], [40.735, -74.0105], [40.75, -74.008], [40.765, -73.9945], [40.79, -73.976], [40.82, -73.96], [40.85, -73.946]],
  // Broadway
  [[40.7055, -74.013], [40.7265, -73.9965], [40.7413, -73.9897], [40.7505, -73.9876], [40.758, -73.9855], [40.768, -73.982], [40.8, -73.968], [40.84, -73.94]],
  // Fifth Avenue
  [[40.7315, -73.997], [40.7484, -73.9848], [40.7644, -73.973], [40.7966, -73.9496]],
  // 42nd St
  [[40.7576, -74.0006], [40.7489, -73.968]],
  // Brooklyn Bridge, then down to the Verrazzano
  [[40.7117, -74.0011], [40.7006, -73.9905], [40.69, -73.99], [40.676, -74.0], [40.66, -74.004], [40.64, -74.022], [40.6087, -74.0337], [40.6005, -74.0597], [40.6, -74.08], [40.62, -74.085], [40.6437, -74.0723]],
  // Manhattan Bridge and Flatbush Ave
  [[40.7139, -73.9935], [40.7026, -73.9878], [40.6862, -73.9776], [40.6726, -73.9701], [40.65, -73.958], [40.61, -73.932]],
  // Williamsburg Bridge
  [[40.7168, -73.9826], [40.7114, -73.9628], [40.708, -73.95]],
  // Queensboro Bridge and Queens Blvd to Flushing
  [[40.7598, -73.9606], [40.7524, -73.9423], [40.742, -73.92], [40.737, -73.88], [40.743, -73.85], [40.757, -73.83]],
  // Grand Concourse
  [[40.81, -73.93], [40.828, -73.922], [40.86, -73.89], [40.88, -73.88]],
];

/** Water routes: the orange Staten Island Ferry, NYC Ferry up the East River, a harbor tour. */
export const FERRIES: { path: LL[]; color: number; size: number; speed: number }[] = [
  { path: [[40.7005, -74.0125], [40.687, -74.03], [40.67, -74.05], [40.6445, -74.0705]], color: 0xf28a2e, size: 1.4, speed: 0.12 },
  { path: [[40.6445, -74.0705], [40.665, -74.055], [40.685, -74.035], [40.7005, -74.0125]], color: 0xf28a2e, size: 1.4, speed: 0.12 },
  { path: [[40.7035, -74.0065], [40.705, -73.993], [40.712, -73.972], [40.735, -73.965], [40.745, -73.963]], color: 0x2a6fb5, size: 1, speed: 0.16 },
  { path: [[40.699, -74.02], [40.69, -74.035], [40.693, -74.05], [40.705, -74.03], [40.7, -74.018]], color: 0xfbf4e8, size: 1.1, speed: 0.1 },
];
export const SAIL_SPOTS: LL[] = [[40.683, -74.03], [40.676, -74.02], [40.69, -74.06], [40.66, -74.04], [40.71, -74.025], [40.76, -74.0145], [40.6, -73.9], [40.79, -73.88]];
export const AIRPORTS: { lat: number; lon: number; heading: number }[] = [
  { lat: 40.7769, lon: -73.874, heading: 0.4 },
  { lat: 40.6413, lon: -73.7781, heading: -0.55 },
];

export const llToV = (pts: LL[], y: number) => pts.map(([la, lo]) => { const [x, z] = toXZ(la, lo); return new THREE.Vector3(x, y, z); });
export type { V3 };
