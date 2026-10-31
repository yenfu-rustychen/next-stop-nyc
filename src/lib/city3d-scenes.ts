/**
 * The landmarks: one hand-built clay diorama each, sitting on its borough's plinth. Every scene is a tidy tile —
 * a pad of paving or lawn, the landmark itself, the small things around it (trees, lamps, benches) and the paths
 * the people walk. Built in "toy" units: a person is 0.22 tall, the Empire State 2.6.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, PAL, TOP, WATER_Y, tree, type Frame, type V3 } from "@/lib/city3d-kit";
import { buildInfill, type PadRect } from "@/lib/city3d-infill";
export { tree };
import { ISLANDS, ISLETS, LANDMASSES, insideIsland, islandAt, outlineAt, type Island } from "@/lib/city3d-world";

export type Landmark = {
  id: string;
  borough: string;
  name: string;
  blurb: string;
  /** the interesting stuff: what to do there, when, what most people miss */
  tips: string[];
  /** real spot, for nearby places */
  lat: number;
  lon: number;
  /** world position (computed) */
  x: number;
  z: number;
  /** how high the pill floats */
  label: number;
  /** tap radius and framing */
  radius: number;
  /** how tall the model is, for framing */
  h: number;
  /** camera direction override (unit-ish vector from the scene toward the camera) */
  view?: [number, number, number];
};

const isl = (id: string) => [...ISLANDS, ...ISLETS].find((i) => i.id === id)!;
const L = (borough: string, id: string, name: string, lx: number, lz: number, h: number, radius: number, lat: number, lon: number, blurb: string, tips: string[], on = borough): Landmark => {
  const [x, z] = islandAt(isl(on), lx, lz);
  return { id, borough, name, blurb, tips, lat, lon, x, z, label: Math.min(1.0, 0.45 + h * 0.18), radius, h };
};


export const LANDMARKS: Landmark[] = [
  // ── Manhattan (south → north) ──
  L("manhattan", "liberty", "Statue of Liberty", 0, 0, 2.2, 0.9, 40.6892, -74.0445,
    "Lady Liberty on her island, a 15-minute ferry from the Battery.",
    ["Crown tickets sell out months ahead; pedestal tickets a few weeks. Both are worth it for the view back at Manhattan.", "The free Staten Island Ferry passes close enough for photos — no ticket, no line.", "Stay on for Ellis Island: the immigration museum is the better half of the trip."], "liberty"),
  L("manhattan", "wtc", "One World Trade", -0.15, 3.3, 3.1, 1.0, 40.7127, -74.0134,
    "The tallest building in the Western Hemisphere, rising over the 9/11 Memorial pools.",
    ["The memorial pools are free and open daily; go early or at dusk when the names are lit.", "The Oculus next door is the white winged hall — walk through it even if you're not catching a train.", "One World Observatory on 102: book sunset, and look south to the Statue."]),
  L("manhattan", "westside", "High Line, Little Island & the Vessel", -1.95, 1.85, 1.3, 1.0, 40.748, -74.0048,
    "The far west side: a park on old rail tracks, an island on tulip stilts, and a copper honeycomb at Hudson Yards.",
    ["Walk the High Line north from Gansevoort St: 1.5 miles above the streets, with Chelsea Market's food hall at 16th St on the way.", "Little Island is free and open until dusk; the hill has the best Hudson view and the amphitheater has summer shows.", "The Vessel climbs again with a timed ticket; Edge next door is the highest outdoor deck in the city."]),
  L("manhattan", "empire", "Empire State Building", -0.15, 0.55, 3.4, 0.9, 40.7484, -73.9857,
    "The Art Deco classic on 34th Street, lit a different colour most nights.",
    ["The 86th-floor deck is open-air; the 102nd is glassed in. Go for the 86th, late evening, when the lines fade.", "Its lights change for holidays and causes — check tonight's colours on the way.", "The best photo of it isn't from it: try the Top of the Rock, or 5th Ave around 20th St."]),
  L("manhattan", "msg", "Madison Square Garden", -2.05, 0.35, 0.6, 0.6, 40.7505, -73.9934,
    "The world's most famous arena: a round drum over Penn Station, home of the Knicks and Rangers since 1968.",
    ["Knicks home games run October to April, with the Rangers in between; a 200-level seat is the view for the money.", "Penn Station is directly underneath: the 1/2/3 and A/C/E, LIRR, NJ Transit and Amtrak.", "Moynihan Train Hall across 8th Avenue is the pretty way in, under its skylit atrium."]),
  L("manhattan", "grandcentral", "Grand Central", 1.75, -0.9, 3.0, 1.0, 40.7527, -73.9772,
    "The most beautiful room in New York, with the Chrysler Building's crown right behind it.",
    ["Look up: the ceiling is a backwards zodiac, 2,500 stars, with one dark patch left uncleaned on purpose.", "The Whispering Gallery is outside the Oyster Bar — talk into a corner and a friend hears you across the arch.", "The Chrysler lobby on Lexington is open weekdays: marble, murals, and those elevator doors."]),
  L("manhattan", "times", "Times Square", -1.4, -1.7, 1.5, 1.0, 40.758, -73.9855,
    "Billboards, the red steps, and more people than anywhere else in the city.",
    ["Climb the red TKTS steps for the view, then buy same-day Broadway tickets at the booth underneath.", "Come back at 1 AM: just as bright, half as crowded.", "Costumed characters work for tips — a photo isn't free."]),
  L("manhattan", "bryant", "Bryant Park & the Public Library", -0.2, -0.8, 0.5, 0.75, 40.7536, -73.9832,
    "A lawn behind the lions: the Public Library's marble palace on 5th Avenue, and the park that leans on its back wall.",
    ["Patience and Fortitude, the lions, flank the 5th Avenue steps; the Rose Main Reading Room is up on the third floor, free.", "The lawn is yours to sit on, with the library's back wall and the towers for a view; grab a green chair.", "From late October the lawn becomes the Winter Village: a free ice rink and the holiday market."]),
  L("manhattan", "chinatown", "Chinatown", 1.05, 1.85, 0.6, 0.6, 40.7158, -73.997,
    "Lanterns over Mott Street, dim sum carts, and the fruit stands on Canal.",
    ["Dim sum at Jing Fong or Golden Unicorn before noon, then an egg tart from Mei Lai Wah on Bayard.", "Columbus Park at 8 AM: tai chi, erhu players, and the best people-watching downtown.", "Doyers Street's crooked bend is the most photographed block; the Nom Wah Tea Parlor on it has been open since 1920."]),
  L("manhattan", "central", "Central Park", 0.15, -3.1, 1.5, 1.5, 40.7745, -73.9718,
    "843 acres in the middle of it all: the lake, Bow Bridge and Bethesda Terrace.",
    ["Bethesda Terrace to Bow Bridge is the classic 20-minute loop; rent a rowboat from the Loeb Boathouse.", "The Mall's elm canopy is the one straight path in the park — the film shot you recognise.", "Belvedere Castle has the best free view; the Conservatory Garden up at 105th is the quietest corner."]),
  L("manhattan", "roosevelt", "Roosevelt Island Tram", 0, 0.25, 1.2, 0.5, 40.7614, -73.9499,
    "The red cable cars over the East River, and the skinny island they land on.",
    ["It's a subway fare — swipe or tap and ride it over the river in 4 minutes.", "Walk south to Four Freedoms Park, the white granite point looking straight at the UN.", "The lighthouse at the north tip, and the ruin of the smallpox hospital on the way."], "roosevelt"),
  L("manhattan", "harlem", "Harlem & the Apollo", 0.2, -4.75, 0.7, 0.55, 40.8101, -73.9501,
    "125th Street's marquee, the brownstone blocks, and Sunday gospel.",
    ["Amateur Night at the Apollo is Wednesdays — the crowd decides, and they're honest.", "Sylvia's for soul food since 1962; Red Rooster across the street for the newer take.", "Strivers' Row (138th–139th) is the prettiest brownstone block in the city."]),
  // ── Brooklyn ──
  L("brooklyn", "williamsburg", "Williamsburg", 0.9, -1.75, 1.0, 0.7, 40.7142, -73.9614,
    "Bedford Avenue, the Domino waterfront and the skyline across the river.",
    ["Domino Park's elevated catwalk runs through the old refinery's syrup tanks — go at sunset.", "Smorgasburg is here Saturdays (April–October): 100 food stalls on the waterfront lawn.", "The L to Bedford Av drops you in the middle of it; NYC Ferry lands at North 6th."]),
  L("brooklyn", "brooklynbridge", "Brooklyn Bridge & DUMBO", -1.85, -1.2, 1.0, 1.2, 40.7033, -73.9903,
    "The 1883 bridge and the cobblestoned neighbourhood under it.",
    ["Walk it from Brooklyn to Manhattan so the skyline is ahead of you — 25 minutes.", "The Washington Street photo: the Manhattan Bridge framed by brick warehouses. Then Jane's Carousel on the waterfront.", "Brooklyn Bridge Park's Pier 1 lawn at sunset is the best free seat in the city."]),
  L("brooklyn", "prospect", "Prospect Park", 0.5, -0.25, 0.7, 1.3, 40.6602, -73.969,
    "Olmsted's other park: the Long Meadow, the lake, and the arch at Grand Army Plaza.",
    ["Saturdays: the Greenmarket at Grand Army Plaza, then the Long Meadow — a mile of lawn with no buildings in sight.", "The Boathouse and Lullwater are the postcard; the Ravine is the wild part most visitors miss.", "Smorgasburg is at Breeze Hill on Sundays (April–October)."]),
  L("brooklyn", "heights", "Brooklyn Heights Promenade", -2.7, 0.05, 0.6, 0.9, 40.6962, -73.9969,
    "A third of a mile of benches hung over the harbor: the skyline across the water, brownstones behind you.",
    ["Go an hour before sunset and walk south to north, so the Brooklyn Bridge is ahead of you.", "Montague Street for a coffee, then the stairs down to Brooklyn Bridge Park's Pier 1 lawn.", "The 2/3 to Clark St drops you a block away, inside an old hotel."]),
  L("brooklyn", "redhook", "Red Hook", -1.6, 1.2, 0.5, 0.9, 40.6764, -74.0129,
    "Cobblestones, brick warehouses on the water, lobster rolls, and the closest you get to Lady Liberty without a boat.",
    ["Louis Valentino Jr. Pier looks straight at the Statue of Liberty; sit on the rocks at golden hour.", "Red Hook Lobster Pound on Van Brunt, then a glass at the Red Hook Winery's pier.", "No subway: NYC Ferry's South Brooklyn line to Red Hook/Atlantic Basin, or the B61 bus."]),
  L("brooklyn", "bushwick", "Bushwick Collective", 1.9, -0.9, 0.5, 0.8, 40.7051, -73.9222,
    "An outdoor museum of street art: whole blocks painted by artists from everywhere, repainted every year.",
    ["Start at Troutman and St Nicholas and wander; the murals cover about ten blocks.", "Roberta's pizza is around the corner on Moore St; the line moves.", "The L to Jefferson St puts you in the middle of it."]),
  L("brooklyn", "bkmuseum", "Brooklyn Museum & Botanic Garden", 1.9, 0.4, 0.6, 1.0, 40.6712, -73.9636,
    "A Beaux-Arts museum with a glass front, and next door the garden with the cherry esplanade and the Japanese pond.",
    ["The cherry trees peak in mid-to-late April; Sakura Matsuri weekend is the party.", "The museum is pay-what-you-wish for New Yorkers; the Egyptian wing and Judy Chicago's Dinner Party are the must-sees.", "The 2/3 to Eastern Parkway–Brooklyn Museum stops at the front steps."]),
  L("brooklyn", "coney", "Coney Island", 0.3, 1.45, 1.3, 1.3, 40.5745, -73.9805,
    "The Wonder Wheel, the Cyclone, Nathan's and the boardwalk at the end of the line.",
    ["The Wonder Wheel's swinging cars are the ride; the Cyclone is 1927 and feels it. Both run April–October.", "Nathan's original stand has been on Surf Avenue since 1916 — eat on the boardwalk.", "Friday nights in summer there are fireworks at 9:30; the Mermaid Parade is in June."]),
  // ── Queens ──
  L("queens", "lic", "Gantry Plaza & the Pepsi sign", -1.75, 0.35, 1.4, 1.1, 40.7465, -73.9585,
    "Long Island City's waterfront: old rail gantries, the 1940 Pepsi-Cola sign and the whole Midtown skyline.",
    ["Best skyline view in the city, and it's a 2-minute walk from the 7 train at Vernon Blvd.", "Come at blue hour: the sign lights up and the UN, Chrysler and Empire State line up across the river.", "NYC Ferry stops right here — take it up to Astoria or down to Wall St."]),
  L("queens", "citi", "Citi Field", 0.3, -1.05, 0.8, 1.1, 40.7571, -73.8458,
    "Home of the Mets, with the Home Run Apple and the Jackie Robinson Rotunda.",
    ["Sit in the upper deck behind home plate for the cheapest good seat; the food is the best in baseball.", "Take the 7 to Mets–Willets Point; it drops you at the gate.", "The Apple in centre field rises for every Mets home run."]),
  L("queens", "unisphere", "Unisphere", 1.2, 0.55, 1.2, 1.2, 40.7462, -73.845,
    "The 1964 World's Fair globe in Flushing Meadows, 12 storeys of stainless steel.",
    ["The fountains run spring to fall — walk right up to the rim.", "The three saucer towers next to it are the New York State Pavilion from Men in Black.", "The Queens Museum has the Panorama: every building in New York, at 1:1200."]),
  L("queens", "flushing", "Flushing", 2.3, -0.9, 0.9, 0.55, 40.7596, -73.83,
    "Main Street's signs, the best food in the city, and Arthur Ashe Stadium up the road.",
    ["Go hungry: the New World Mall food court, dumplings at White Bear, and the Golden Shopping Mall basement.", "The 7 train ends here; the LIRR gets you from Penn in 20 minutes.", "The US Open is late August at Arthur Ashe — grounds passes get you onto the outer courts."]),
  L("queens", "astoria", "Astoria", -1.6, -1.3, 0.8, 0.8, 40.7644, -73.9235,
    "Greek tavernas, the Museum of the Moving Image, a beer garden under the trees, and the Hell Gate Bridge over the park.",
    ["Bohemian Hall & Beer Garden has been pouring since 1910; go on a warm evening.", "The Museum of the Moving Image is the one museum you can play with; Socrates Sculpture Park on the river is free.", "The N/W to Astoria Blvd or Ditmars Blvd; Taverna Kyclades for the grilled octopus."]),
  L("queens", "jackson", "Jackson Heights", -0.4, 0.3, 0.6, 0.8, 40.7474, -73.8917,
    "The most diverse square mile on Earth: momos, arepas and samosas under the 7 train, garden courtyards a block away.",
    ["Diversity Plaza at 74th St: Nepali momos from the carts, then Jackson Diner for the lunch buffet.", "Walk 37th Avenue for the courtyards; the 1920s garden apartments are a historic district.", "The 7 to 74th St–Broadway; the E/F/M/R meet it at Roosevelt Av."]),
  L("queens", "rockaway", "Rockaway Beach", -0.6, 1.95, 0.5, 0.8, 40.5832, -73.8156,
    "The city's surf beach: boardwalk, tacos and the A train to the sand.",
    ["Surfers are at Beach 90th; swimmers at Beach 97th; the quiet stretch is past 110th.", "Rockaway Beach Surf Club and the taco stand on the boardwalk are the post-beach stops.", "NYC Ferry from Wall St is an hour on the water and the better ride than the A."]),
  // ── The Bronx ──
  L("bronx", "yankee", "Yankee Stadium", -1.3, 0.45, 0.8, 1.1, 40.8296, -73.9262,
    "The Bronx ballpark, with the frieze, Monument Park and the pinstripes.",
    ["Monument Park opens before the game — get there when the gates do.", "The 4, B and D all stop at 161 St right outside.", "Bleacher seats are the Bronx experience; the Bleacher Creatures do roll call in the first inning."]),
  L("bronx", "zoo", "Bronx Zoo", 0.55, 0.45, 0.6, 1.1, 40.8506, -73.8769,
    "265 acres and 6,000 animals — the biggest city zoo in America.",
    ["Wednesdays are pay-what-you-wish. The Congo Gorilla Forest and the Bug Carousel are the ones to see.", "Enter at Asia Gate from the 2/5 at West Farms Sq, and plan half a day.", "Arthur Avenue, the Bronx's Little Italy, is a 15-minute walk for lunch after."]),
  L("bronx", "garden", "NY Botanical Garden", 1.1, -0.55, 0.7, 1.1, 40.8623, -73.8803,
    "250 acres: the glass Haupt Conservatory, a cherry allée and the last old-growth forest in the city.",
    ["The Orchid Show runs February–April; the Holiday Train Show in winter is the one New Yorkers go back for.", "Metro-North from Grand Central to Botanical Garden station is 20 minutes and stops at the gate.", "Grounds are free on Wednesdays."]),
  // ── Staten Island ──
  L("bronx", "arthur", "Arthur Avenue", -0.5, -0.9, 0.5, 0.8, 40.8549, -73.8883,
    "The real Little Italy: salumerias, the covered retail market, and red-sauce dinners on Arthur Avenue.",
    ["The Arthur Avenue Retail Market: Mike's Deli for the sandwich, cigars rolled by the door.", "Dominick's has no menu; they tell you what's good. Cash only.", "Bx12 Select Bus from Fordham Rd on the B/D, or Metro-North to Fordham."]),
  L("bronx", "cityisland", "City Island", 2.0, 0.6, 0.4, 0.6, 40.8468, -73.7864,
    "A New England fishing village at the end of the Bronx: one main street, seafood shacks on the water, boats everywhere.",
    ["Johnny's Reef at the tip: fried shrimp on a paper plate, picnic tables, the Sound in front of you.", "Walk City Island Avenue end to end: a mile of clam bars, antique shops and the Nautical Museum.", "The 6 to Pelham Bay Park, then the Bx29 bus over the bridge."]),
  L("staten", "stgeorge", "Staten Island Ferry", 1.55, -0.65, 0.6, 1.0, 40.6437, -74.0723,
    "The free orange ferry: 25 minutes across the harbor, past the Statue, both ways.",
    ["Stand on the right side going out for the Statue of Liberty; the left coming back for the skyline.", "Boats run every 30 minutes, every day, all night. Have a drink on the top deck.", "Walk 10 minutes to Snug Harbor's gardens, or just ride back."]),
  L("staten", "snug", "Snug Harbor", 0.2, -0.9, 0.5, 0.9, 40.6437, -74.1021,
    "Greek Revival halls built for retired sailors, now gardens: the Chinese Scholar's Garden is the finest in the country.",
    ["The Scholar's Garden was built by craftsmen from Suzhou; the Tuscan Garden and the hedge maze are free.", "The S40 bus from the ferry terminal takes 10 minutes; the Staten Island Museum is in Building A.", "Make a half day of it: ferry over, Snug Harbor, lunch on Bay Street, ferry back at sunset."]),
  L("staten", "verrazzano", "Verrazzano-Narrows Bridge", 2.2, 0.55, 1.6, 1.2, 40.6066, -74.0447,
    "The mouth of the harbor: the longest suspension bridge in the Americas when it opened in 1964.",
    ["The Marathon starts on it every November — the only day you can cross on foot.", "The towers are so far apart they're built out of parallel by 1.6 inches to follow the curve of the Earth.", "See it from Shore Road in Bay Ridge, or from the beach at Fort Wadsworth below."]),
];
// Central Park is seen from the north, so the Midtown towers stand behind it instead of in front
LANDMARKS.find((l) => l.id === "central")!.view = [0.35, 1.05, -0.95];
// Times Square too, so the Empire State stands behind the square instead of in front of it
// the West Side from over the Hudson, so Little Island and the High Line are in front and Hudson Yards behind
LANDMARKS.find((l) => l.id === "westside")!.view = [-0.75, 0.8, 0.7];
// Times Square from the south, low: the classic look up Broadway at One Times Square, the screens facing you
LANDMARKS.find((l) => l.id === "times")!.view = [0.25, 0.75, 0.95];
// the Public Library from over 5th Avenue, where its steps and the lions face, so the Empire State (south of it since the
// 42nd Street row) stands off to the side instead of in front of it
LANDMARKS.find((l) => l.id === "bryant")!.view = [0.95, 0.95, -0.15];
// Gantry Plaza from over the river, so the Pepsi sign faces you with the towers behind
LANDMARKS.find((l) => l.id === "lic")!.view = [-0.97, 0.75, 0.2];
// Liberty from the south-east, so she faces you with the torch arm nearest
LANDMARKS.find((l) => l.id === "liberty")!.view = [0.55, 0.7, 0.85];
export const byBorough = (id: string) => LANDMARKS.filter((l) => l.borough === id);
export const landmarkById = new Map(LANDMARKS.map((l) => [l.id, l]));

// ───────────────────────────── props ─────────────────────────────
type Rnd = () => number;
function lamp(f: Frame, x: number, z: number, h = 0.22) {
  f.put("cyl", [x, h / 2, z], [0.014, h, 0.014], PAL.ink);
  f.put("glowsphere", [x, h + 0.02, z], [0.04, 0.04, 0.04], 0xffe2a8);
}
function bench(f: Frame, x: number, z: number, r = 0) {
  f.put("box", [x, 0.035, z], [0.14, 0.014, 0.05], PAL.wood, r);
  f.put("box", [x, 0.065, z - 0.022], [0.14, 0.045, 0.012], PAL.wood, r);
  for (const d of [-0.055, 0.055]) f.put("box", [x + d * Math.cos(r), 0.015, z + d * Math.sin(r)], [0.012, 0.03, 0.04], PAL.ink, r);
}
function planter(f: Frame, x: number, z: number, c = PAL.leaf[1]) {
  f.put("rbox", [x, 0.03, z], [0.1, 0.06, 0.1], 0xd9c7b3);
  f.put("leaf", [x, 0.095, z], [0.11, 0.09, 0.11], c);
}
/** Fold a group's plain meshes into one vertex-coloured mesh: a ride is one draw call instead of thirty. */
function mergeGroup(g: THREE.Group) {
  const parts: THREE.BufferGeometry[] = [], keep: THREE.Object3D[] = [];
  for (const o of [...g.children]) {
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!m.isMesh || Array.isArray(m.material) || mat.wireframe) { keep.push(o); continue; }
    m.updateMatrix();
    const geo = m.geometry.clone().applyMatrix4(m.matrix).toNonIndexed();
    const n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mat.color.toArray(col, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    parts.push(geo);
  }
  if (!parts.length) return;
  g.clear();
  for (const o of keep) g.add(o);
  const merged = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  g.add(merged);
}
/** A rooftop water tower: a wooden tank on legs with a conical cap. */
function waterTower(f: Frame, x: number, y: number, z: number, s = 1) {
  for (const [dx, dz] of [[-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02], [0.02, 0.02]]) f.put("box", [x + dx * s, y + 0.025 * s, z + dz * s], [0.006 * s, 0.05 * s, 0.006 * s], 0x5a4a3c);
  f.put("cyl", [x, y + 0.085 * s, z], [0.06 * s, 0.07 * s, 0.06 * s], 0x8a6a4e);
  f.put("cone", [x, y + 0.14 * s, z], [0.066 * s, 0.04 * s, 0.066 * s], 0x6b5a4a);
}
/** every scene pad, so the city between them keeps off them */
export const PADS: PadRect[] = [];
/** open ground the infill leaves unbuilt (streets still cross it) */
export const CLEAR: PadRect[] = [];
function clearing(f: Frame, w: number, d: number, x = 0, z = 0) {
  const c = f.at([x, 0, z]);
  CLEAR.push({ x: c[0], z: c[2], rot: f.rot, w: w * f.s, d: d * f.s });
}
/** A flat pad the scene sits on: paving or lawn, slightly proud of the island. */
function pad(f: Frame, w: number, d: number, color: number, x = 0, z = 0) {
  f.put("rbox", [x, 0.006, z], [w, 0.03, d], color);
  const c = f.at([x, 0, z]);
  PADS.push({ x: c[0], z: c[2], rot: f.rot, w: w * f.s, d: d * f.s });
}
/** Window bands on a tower's four faces. */
function bands(f: Frame, x: number, y0: number, z: number, w: number, h: number, d: number, step = 0.11, inset = 0.78, vertical = false) {
  if (vertical) {
    const n = Math.max(2, Math.round((w * inset) / 0.09));
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * ((w * inset) / n);
      f.put("win", [x + u, y0 + h / 2, z + d / 2 + 0.002], [0.035, h * 0.86, 0.006], 0xffffff);
      f.put("win", [x + u, y0 + h / 2, z - d / 2 - 0.002], [0.035, h * 0.86, 0.006], 0xffffff);
    }
    const m = Math.max(2, Math.round((d * inset) / 0.09));
    for (let i = 0; i < m; i++) {
      const u = (i - (m - 1) / 2) * ((d * inset) / m);
      f.put("win", [x + w / 2 + 0.002, y0 + h / 2, z + u], [0.006, h * 0.86, 0.035], 0xffffff);
      f.put("win", [x - w / 2 - 0.002, y0 + h / 2, z + u], [0.006, h * 0.86, 0.035], 0xffffff);
    }
    return;
  }
  const n = Math.max(2, Math.round(h / step));
  for (let i = 0; i < n; i++) {
    const y = y0 + 0.05 + (i + 0.5) * ((h - 0.08) / n);
    f.put("win", [x, y, z + d / 2 + 0.002], [w * inset, 0.03, 0.006], 0xffffff);
    f.put("win", [x, y, z - d / 2 - 0.002], [w * inset, 0.03, 0.006], 0xffffff);
    f.put("win", [x + w / 2 + 0.002, y, z], [0.006, 0.03, d * inset], 0xffffff);
    f.put("win", [x - w / 2 - 0.002, y, z], [0.006, 0.03, d * inset], 0xffffff);
  }
}
function tower(f: Frame, x: number, z: number, w: number, h: number, d: number, color: number, vertical = false) {
  f.put("rbox", [x, h / 2, z], [w, h, d], color);
  bands(f, x, 0, z, w, h, d, 0.11, 0.78, vertical);
}
/** A low city block for context at the edge of a scene. */
function block(f: Frame, x: number, z: number, w: number, h: number, d: number, color: number, roof = 0) {
  f.put("rbox", [x, h / 2, z], [w, h, d], color);
  bands(f, x, 0, z, w, h, d, 0.1, 0.7);
  if (roof) f.put("box", [x, h + 0.015, z], [w * 0.5, 0.03, d * 0.5], roof);
}
/** A ballpark: a ring of stands around a lawn, light towers, a diamond. */
function stadium(f: Frame, rx: number, rz: number, wall: number, trim: number, seats: number) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz, x2 = Math.cos(a2) * rx, z2 = Math.sin(a2) * rz;
    const len = Math.hypot(x2 - x, z2 - z) * 1.08, ang = -Math.atan2(z2 - z, x2 - x);
    const open = i > 3 && i < 8; // the outfield is lower
    const h = open ? 0.16 : 0.3;
    f.put("box", [(x + x2) / 2, h / 2, (z + z2) / 2], [len, h, 0.16], wall, ang);
    f.put("box", [((x + x2) / 2) * 0.93, h * 0.55, ((z + z2) / 2) * 0.93], [len * 0.95, 0.025, 0.1], seats, ang, 0.55);
    if (!open) f.put("box", [(x + x2) / 2, h + 0.012, (z + z2) / 2], [len, 0.025, 0.17], trim, ang);
  }
  f.put("cyl", [0, 0.012, 0], [rx * 1.75, 0.024, rz * 1.75], 0x8db86f);
  f.put("box", [0.08, 0.026, 0.1], [rx * 0.55, 0.008, rz * 0.55], 0xd8b88a, Math.PI / 4);
  f.put("cyl", [0, 0.028, 0.02], [0.22, 0.008, 0.2], 0x8db86f);
  for (const [x, z] of [[-rx * 0.8, -rz * 0.9], [rx * 0.8, -rz * 0.9], [-rx * 1.05, rz * 0.4], [rx * 1.05, rz * 0.4]]) {
    f.put("cyl", [x, 0.35, z], [0.02, 0.7, 0.02], PAL.steel);
    f.put("glow", [x, 0.72, z], [0.16, 0.06, 0.03], 0xfff4cc);
  }
}
type Susp = { towerH: number; towerW: number; towerD: number; towerColor: number; arch: number; deckW: number; deckColor: number; cable: number; gothic?: boolean; twoDeck?: boolean; promenade?: boolean };
/** Suspension bridge between two world points. Returns the deck centreline for walkers. */
function suspension(kit: Kit, A: THREE.Vector3, B: THREE.Vector3, o: Susp) {
  const len = A.distanceTo(B), ang = Math.atan2(B.z - A.z, B.x - A.x), yaw = -ang;
  const N = Math.max(10, Math.round(len / 0.14));
  const lift = (t: number) => Math.sin(t * Math.PI) * o.arch;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, tm = (t0 + t1) / 2;
    const p = A.clone().lerp(B, tm);
    const tilt = Math.atan2(lift(t1) - lift(t0), len / N);
    kit.add("box", [p.x, p.y + lift(tm), p.z], [(len / N) * 1.04, 0.03, o.deckW], o.deckColor, yaw, 0, tilt);
    if (o.promenade) kit.add("box", [p.x, p.y + lift(tm) + 0.02, p.z], [(len / N) * 1.04, 0.012, o.deckW * 0.3], PAL.wood, yaw, 0, tilt);
    if (o.twoDeck) kit.add("box", [p.x, p.y + lift(tm) - 0.09, p.z], [(len / N) * 1.04, 0.03, o.deckW], o.deckColor, yaw, 0, tilt);
    pts.push(new THREE.Vector3(p.x, p.y + lift(tm) + 0.03, p.z));
  }
  for (const side of [-1, 1]) {
    const nx = -Math.sin(ang) * (o.deckW / 2) * side, nz = Math.cos(ang) * (o.deckW / 2) * side;
    for (let i = 0; i < N; i++) {
      const tm = (i + 0.5) / N, p = A.clone().lerp(B, tm);
      kit.add("box", [p.x + nx, p.y + lift(tm) + 0.04, p.z + nz], [(len / N) * 1.02, 0.008, 0.008], o.deckColor, yaw, 0, Math.atan2(lift((i + 1) / N) - lift(i / N), len / N));
    }
  }
  // the approaches: a ramp at each end from the deck's height down to the ground, so the bridge meets the land
  {
    const ux = Math.cos(ang), uz = Math.sin(ang), R = 0.3, drop = A.y - TOP;
    for (const [P, dir] of [[A, -1], [B, 1]] as [THREE.Vector3, number][]) {
      const cx = P.x + ux * dir * R / 2, cz = P.z + uz * dir * R / 2;
      kit.add("box", [cx, P.y - drop / 2, cz], [R * 1.04, 0.03, o.deckW], o.deckColor, yaw, 0, -dir * Math.atan2(drop, R));
      if (o.promenade) kit.add("box", [cx, P.y - drop / 2 + 0.02, cz], [R * 1.04, 0.012, o.deckW * 0.3], PAL.wood, yaw, 0, -dir * Math.atan2(drop, R));
    }
  }
  const tops: THREE.Vector3[] = [];
  for (const t of [0.26, 0.74]) {
    const p = A.clone().lerp(B, t);
    const h = o.towerH;
    if (o.gothic) {
      kit.add("box", [p.x, p.y + h / 2 - 0.1, p.z], [o.towerW, h, o.towerD], o.towerColor, yaw);
      // two pointed arches on each face, a cornice, pointed caps
      for (const side of [-1, 1]) {
        const fx = -Math.sin(ang) * (o.towerD / 2 + 0.003) * side, fz = Math.cos(ang) * (o.towerD / 2 + 0.003) * side;
        for (const u of [-0.07, 0.07]) {
          const ux = Math.cos(ang) * u, uz = Math.sin(ang) * u;
          kit.add("box", [p.x + fx + ux, p.y + 0.26, p.z + fz + uz], [0.06, 0.44, 0.006], 0x8f7d6e, yaw);
          kit.add("tri", [p.x + fx + ux, p.y + 0.5, p.z + fz + uz], [0.062, 0.006, 0.062], 0x8f7d6e, yaw, Math.PI / 2, 0);
        }
      }
      kit.add("box", [p.x, p.y + h - 0.1, p.z], [o.towerW * 1.08, 0.03, o.towerD * 1.08], o.towerColor, yaw);
      for (const u of [-0.07, 0.07]) kit.add("hip", [p.x + Math.cos(ang) * u, p.y + h - 0.06, p.z + Math.sin(ang) * u], [0.07, 0.07, o.towerD * 0.9], o.towerColor, yaw);
    } else {
      for (const u of [-o.towerW / 2, o.towerW / 2]) {
        const ux = Math.cos(ang) * u, uz = Math.sin(ang) * u;
        kit.add("box", [p.x + ux, p.y + h / 2 - 0.1, p.z + uz], [0.05, h, o.towerD], o.towerColor, yaw);
      }
      for (const y of [0.25, 0.55, 0.85]) kit.add("box", [p.x, p.y + h * y, p.z], [o.towerW, 0.035, o.towerD * 0.9], o.towerColor, yaw);
      kit.add("box", [p.x, p.y + h - 0.1, p.z], [o.towerW + 0.05, 0.04, o.towerD], o.towerColor, yaw);
    }
    tops.push(new THREE.Vector3(p.x, p.y + h - 0.1, p.z));
  }
  // main cables: anchor → tower → tower → anchor, sagging between, with hangers down to the deck
  const path = [A.clone().setY(A.y + 0.04), ...tops, B.clone().setY(B.y + 0.04)];
  for (const side of [-1, 1]) {
    const nx = -Math.sin(ang) * (o.deckW / 2 - 0.01) * side, nz = Math.cos(ang) * (o.deckW / 2 - 0.01) * side;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const segs = 10;
      const sag = (t: number) => (i === 1 ? -Math.sin(t * Math.PI) * o.towerH * 0.42 : 0);
      for (let k = 0; k < segs; k++) {
        const t0 = k / segs, t1 = (k + 1) / segs;
        const p0 = a.clone().lerp(b, t0), p1 = a.clone().lerp(b, t1);
        p0.y += sag(t0); p1.y += sag(t1);
        const mid = p0.clone().lerp(p1, 0.5), l = p0.distanceTo(p1);
        const pitch = Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z));
        kit.add("box", [mid.x + nx, mid.y, mid.z + nz], [l * 1.03, 0.012, 0.012], o.cable, yaw, 0, pitch);
        if (side > 0 && k % 2 === 1) kit.add("glowsphere", [p0.x + nx, p0.y + 0.012, p0.z + nz], [0.022, 0.022, 0.022], 0xfff0c2); // the necklace lights
        if (k % 2 === 0) {
          const tAll = p0.clone().sub(A).dot(B.clone().sub(A)) / (len * len);
          const deckY = A.y + lift(tAll) + 0.03;
          if (p0.y - deckY > 0.03) kit.add("box", [p0.x + nx, (p0.y + deckY) / 2, p0.z + nz], [0.006, p0.y - deckY, 0.006], o.cable);
        }
      }
    }
  }
  return pts;
}

/** The Pepsi-Cola sign as a neon drawing: red script with a pale tube highlight and a soft glow, the bottle beside it. */
function pepsiSign() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const g = c.getContext("2d")!;
  g.textBaseline = "middle";
  g.textAlign = "center";
  const text = "Pepsi:Cola";
  // size the lettering to the space left of the bottle, whatever cursive font the device has
  let size = 196;
  for (; size > 80; size -= 8) {
    g.font = `italic 900 ${size}px 'Snell Roundhand', 'Apple Chancery', 'Brush Script MT', 'Segoe Script', cursive`;
    if (g.measureText(text).width <= 600) break;
  }
  const cx = 90 + g.measureText(text).width / 2; // the P's swash needs room on the left
  // the glow, laid down twice
  g.shadowColor = "rgba(255,60,60,0.95)";
  g.shadowBlur = 42;
  g.lineJoin = "round";
  g.strokeStyle = "#ff2e3a";
  g.lineWidth = 14;
  g.strokeText(text, cx, 200);
  g.strokeText(text, cx, 200);
  g.shadowBlur = 0;
  // the tube: red, with a thin bright core
  g.fillStyle = "#ff3b3b";
  g.fillText(text, cx, 200);
  g.strokeStyle = "#ffd6d6";
  g.lineWidth = 3;
  g.strokeText(text, cx, 200);
  // the swash under the name
  g.strokeStyle = "#ff3b3b";
  g.lineWidth = 12;
  g.shadowColor = "rgba(255,60,60,0.9)";
  g.shadowBlur = 30;
  g.beginPath();
  g.moveTo(cx - 260, 300);
  g.bezierCurveTo(cx - 100, 360, cx + 180, 340, cx + 300, 290);
  g.stroke();
  // the bottle, tilted, with its cap and label
  g.save();
  g.translate(880, 200);
  g.rotate(0.28);
  g.shadowColor = "rgba(255,240,200,0.9)";
  g.shadowBlur = 24;
  g.fillStyle = "#fff1c9";
  g.beginPath();
  g.roundRect(-38, -100, 76, 240, 30);
  g.fill();
  g.fillRect(-18, -150, 36, 60);
  g.fillStyle = "#ff3b3b";
  g.fillRect(-20, -158, 40, 14);
  g.shadowBlur = 0;
  g.strokeStyle = "#ff2e3a";
  g.lineWidth = 5;
  g.stroke();
  g.fillStyle = "#2a5fb0";
  g.beginPath();
  g.arc(0, 0, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ff3b3b";
  g.beginPath();
  g.arc(0, 0, 22, Math.PI, Math.PI * 2);
  g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export type WalkPath = { pts: THREE.Vector3[]; closed: boolean; weight: number };
export type Mover = { obj: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; speed: number; phase: number };
/** parts the city recolours later: the Empire State's lights, Times Square's screens */
export type Lights = { esb: number[]; screens: number[]; beacon: number };
export type Built = { walkPaths: WalkPath[]; spinners: { obj: THREE.Object3D; axis: "x" | "y" | "z"; speed: number }[]; movers: Mover[]; lights: Lights };

// ═════════ the els: elevated lines across the boroughs, found by a grid search between the scene pads ═════════
/** an elevated line: island-local waypoints (y below the island's top = in a tunnel), its stops, its trains */
type ElLine = {
  id: string;
  island: string;
  /** [x, z, y?]: y defaults to the deck height; a lower y puts that stretch underground */
  way: [number, number, number?][];
  /** [x, z, side, dir]: the island-local anchor the platform snaps to, which side of the track it sits (±1), which way along it the stair tower stands */
  stops: [number, number, number, number][];
  color: number;
  trains: number;
  cars: number;
  speed: number;
};
export const EL_Y = 0.3; // the deck's height above the island
const EL_LINES: ElLine[] = [
  {
    // the 7 (.tmp9/route-7.mts): up out of the Steinway Tunnel beside Gantry Plaza, east past Jackson Heights' corner, north
    // between Astoria and Citi Field, a short run along the north shore, then down the gap between Citi Field and Flushing
    id: "7", island: "queens", color: 0xb933ad, trains: 2, cars: 4, speed: 0.42,
    way: [[-2.95, -0.58, -0.14], [-2.55, -0.58, -0.14], [-2.0, -0.58], [-0.9, -0.58], [-0.95, -0.78], [-0.85, -1.05], [-0.32, -2.24], [-0.05, -2.28], [1.62, -1.56], [1.62, -1.3], [1.55, -1.0], [1.5, -0.7]],
    stops: [[-1.72, -0.58, -1, 1], [-1.05, -0.58, -1, -1], [1.62, -1.42, 1, 1], [1.5, -0.9, 1, -1]],
  },
  {
    // the 2/5 (.tmp9/map-el.mts): up from a tunnel at the island's south-west, east along the south band past the zoo's
    // south edge (West Farms Square), to a terminal short of City Island — the zoo's other sides are closed by Yankee
    // Stadium's, the Botanical Garden's and City Island's pads
    id: "2", island: "bronx", color: 0xee352e, trains: 2, cars: 4, speed: 0.38,
    way: [[-1.95, 1.6, -0.14], [-1.6, 1.58, -0.14], [-1.1, 1.52], [-0.4, 1.47], [0.6, 1.44], [1.25, 1.38], [1.6, 1.26]],
    stops: [[0.85, 1.43, -1, 1], [1.42, 1.32, -1, -1]],
  },
];

/** A line's track as a smooth world-space polyline at deck height: three rounds of corner-cutting on the waypoints. */
export function elLine(def: ElLine): THREE.Vector3[] {
  const q = isl(def.island);
  let pts: [number, number, number][] = def.way.map(([x, z, y]) => [x, z, y ?? EL_Y]);
  const mix = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  for (let r = 0; r < 3; r++) {
    const out: [number, number, number][] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      if (i) out.push(mix(pts[i], pts[i + 1], 0.25));
      if (i < pts.length - 2) out.push(mix(pts[i], pts[i + 1], 0.75));
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts.map(([lx, lz, y]) => {
    const [x, z] = islandAt(q, lx, lz);
    return new THREE.Vector3(x, TOP + y, z);
  });
}
/** every line, for the check scripts */
export const elLines = () => EL_LINES.map((def) => ({ def, pts: elLine(def) }));
/** distance from (x, z) to the segment ab, in the ground plane */
function segDist(x: number, z: number, a: THREE.Vector3, b: THREE.Vector3) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}
/** The lines Life runs trains on. */
export function elRoutes(): { pts: THREE.Vector3[]; color: number; cars: number; speed: number; trains: number }[] {
  return EL_LINES.map((def) => ({ pts: elLine(def).map((p) => p.clone().setY(p.y + 0.045)), color: def.color, cars: def.cars, speed: def.speed, trains: def.trains }));
}

/** Build every landmark and the island furniture into the kit. */
export function buildScenes(kit: Kit, scene: THREE.Scene, mobile = false): Built {
  PADS.length = 0;
  CLEAR.length = 0;
  const walkPaths: WalkPath[] = [];
  const spinners: Built["spinners"] = [];
  const movers: Mover[] = [];
  const lights: Lights = { esb: [], screens: [], beacon: -1 };
  const at = (id: string, rot = 0, s = 1) => {
    const l = landmarkById.get(id)!;
    return kit.frame(l.x, TOP, l.z, rot, s);
  };
  const loop = (f: Frame, rx: number, rz: number, weight = 1, x = 0, z = 0, y = 0.015) => {
    const n = 24;
    walkPaths.push({ closed: true, weight, pts: Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return new THREE.Vector3(...f.at([x + Math.cos(a) * rx, y, z + Math.sin(a) * rz]));
    }) });
  };
  const line = (f: Frame, pts: V3[], weight = 1) => walkPaths.push({ closed: false, weight, pts: pts.map((p) => new THREE.Vector3(...f.at(p))) });
  const spin = (f: Frame, p: V3, axis: "x" | "y" | "z", speed: number, build: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    build(g);
    mergeGroup(g);
    g.position.set(...f.at(p));
    g.rotation.y = f.rot;
    g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    scene.add(g);
    spinners.push({ obj: g, axis, speed });
    return g;
  };
  const mesh = (geo: THREE.BufferGeometry, color: number, p: V3, rot: V3 = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    m.position.set(...p);
    m.rotation.set(...rot);
    return m;
  };
  const PLAZA = 0xe6dccb, GRANITE = 0xd9cbb4, LAWN = 0xa9c48a, STREET = 0xcfc3b2, SAND = 0xead7ab;

  // ═════════ Statue of Liberty ═════════
  {
    // she faces south-east, out to the harbor mouth, the way the real one does
    const f = at("liberty", 0.55);
    pad(f, 1.1, 0.95, LAWN);
    // Fort Wood's star base: two offset octagons with a raised wall and a walkway inside it
    f.put("oct", [0, 0.045, 0], [0.86, 0.09, 0.86], 0xcfc3b3);
    f.put("oct", [0, 0.045, 0], [0.86, 0.09, 0.86], 0xcfc3b3, Math.PI / 8);
    f.put("oct", [0, 0.115, 0], [0.74, 0.05, 0.74], 0xc4b7a6);
    f.put("oct", [0, 0.115, 0], [0.74, 0.05, 0.74], 0xc4b7a6, Math.PI / 8);
    f.put("oct", [0, 0.14, 0], [0.6, 0.02, 0.6], 0xd9cfc0);
    // the pedestal: a base, the loggia of dark arches, a cornice, the upper block
    f.put("rbox", [0, 0.26, 0], [0.42, 0.26, 0.42], 0xd8ccb8);
    f.put("box", [0, 0.4, 0], [0.46, 0.03, 0.46], 0xcfc3b3);
    f.put("rbox", [0, 0.55, 0], [0.34, 0.28, 0.34], 0xd8ccb8);
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      for (const u of [-0.08, 0.08]) {
        const x = Math.cos(a) * 0.172 + Math.sin(a) * u, z = -Math.sin(a) * 0.172 + Math.cos(a) * u;
        f.put("box", [x, 0.56, z], [0.006, 0.14, 0.05], 0x7d6e62, a);
        f.put("dome", [x, 0.63, z], [0.05, 0.025, 0.012], 0x7d6e62, a + Math.PI / 2, Math.PI / 2, 0);
      }
    f.put("box", [0, 0.7, 0], [0.38, 0.03, 0.38], 0xcfc3b3);
    f.put("rbox", [0, 0.78, 0], [0.26, 0.14, 0.26], 0xd8ccb8);
    f.put("box", [0, 0.86, 0], [0.3, 0.02, 0.3], 0xcfc3b3);
    // Liberty herself, in weathered copper — chibi style: a big head, a short robe, the torch held high
    const C = 0x74b098, C2 = 0x92c6ae, C3 = 0x5f9a84, y0 = 0.87;
    f.put("taper", [0, y0 + 0.24, 0], [0.42, 0.48, 0.38], C); // the robe, short and wide
    f.put("taper", [0.02, y0 + 0.2, 0.03], [0.4, 0.4, 0.36], C3, 0.4); // a second fold, turned, for the drape
    f.put("box", [0.08, y0 + 0.02, 0.17], [0.09, 0.04, 0.09], C); // a foot peeking out
    f.put("capsule", [0, y0 + 0.52, 0], [0.24, 0.1, 0.2], C); // the torso
    f.put("box", [-0.02, y0 + 0.53, 0.05], [0.27, 0.05, 0.2], C3, 0, 0, 0.3); // the sash
    for (const dx of [-0.12, 0.12]) f.put("sphere", [dx, y0 + 0.58, 0], [0.07, 0.06, 0.07], C); // shoulders
    // the left arm comes down and across to hold the tablet against her
    f.put("cyl", [-0.13, y0 + 0.47, 0.09], [0.05, 0.22, 0.05], C, 0, -0.7, 0.3);
    f.put("sphere", [-0.09, y0 + 0.39, 0.17], [0.055, 0.055, 0.055], C); // the hand
    f.put("box", [-0.06, y0 + 0.45, 0.2], [0.11, 0.17, 0.03], C3, 0.15, 0, 0.08); // the tablet, held upright
    f.put("box", [-0.06, y0 + 0.45, 0.217], [0.09, 0.15, 0.004], C2, 0.15, 0, 0.08);
    // the right arm straight up with the torch
    f.put("cyl", [0.15, y0 + 0.78, 0], [0.055, 0.4, 0.055], C, 0, 0, -0.06);
    f.put("sphere", [0.165, y0 + 0.99, 0], [0.075, 0.075, 0.075], C); // the hand
    f.put("cyl", [0.165, y0 + 1.06, 0], [0.04, 0.1, 0.04], C3);
    f.put("ring", [0.165, y0 + 1.11, 0], [0.095, 0.095, 0.095], 0xd9a441, 0, Math.PI / 2, 0);
    f.put("glowsphere", [0.165, y0 + 1.2, 0], [0.1, 0.17, 0.1], 0xffc95c);
    f.put("glowsphere", [0.165, y0 + 1.29, 0], [0.055, 0.09, 0.055], 0xfff0b0);
    // the head: big, with blush, hair under the crown band and seven rays over the front
    f.put("sphere", [0, y0 + 0.78, 0], [0.26, 0.26, 0.25], C2);
    for (const dx of [-0.06, 0.06]) f.put("sphere", [dx, y0 + 0.75, 0.12], [0.035, 0.022, 0.015], 0xf2a1a1); // blush
    for (const dx of [-0.045, 0.045]) f.put("sphere", [dx, y0 + 0.8, 0.122], [0.022, 0.03, 0.012], 0x2e3d38); // eyes
    f.put("dome", [0, y0 + 0.8, -0.015], [0.275, 0.17, 0.265], C3); // the hair
    f.put("cyl", [0, y0 + 0.92, 0], [0.22, 0.045, 0.22], C3); // the crown's band
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.45 + (i / 6) * Math.PI * 0.9;
      const dx = Math.sin(a), dz = Math.cos(a) * 0.5;
      f.put("cone", [dx * 0.14, y0 + 1.04, 0.03 + dz * 0.14], [0.03, 0.2, 0.03], C2, 0, 0.5 * dz, -0.9 * dx);
    }
    // the island: paths radiating from the fort, the museum, a flag, lamps, the dock with a ferry alongside
    for (const a of [0.5, 2.1, 3.7, 5.3]) f.put("box", [Math.cos(a) * 0.45, 0.012, Math.sin(a) * 0.4], [0.05, 0.006, 0.26], PAL.path, -a + Math.PI / 2);
    f.put("rbox", [-0.48, 0.07, -0.3], [0.28, 0.14, 0.18], 0xf1ece4); // the museum
    f.put("box", [-0.48, 0.145, -0.3], [0.3, 0.012, 0.2], 0x8fb3ad);
    f.put("win", [-0.48, 0.07, -0.21], [0.22, 0.08, 0.006], 0xffffff);
    for (const [x, z, sz] of [[0.5, -0.3, 0.2], [-0.52, 0.25, 0.18], [0.5, 0.3, 0.2], [0.05, -0.5, 0.16], [0.3, 0.48, 0.14], [-0.2, 0.48, 0.15]]) tree(f, x, z, sz);
    f.put("cyl", [0.36, 0.2, -0.46], [0.012, 0.4, 0.012], 0xffffff);
    f.put("box", [0.4, 0.37, -0.46], [0.07, 0.04, 0.006], PAL.coral);
    f.put("box", [-0.15, 0.01, 0.62], [0.5, 0.025, 0.14], 0xc9a27c);
    for (const x of [-0.37, -0.15, 0.07]) f.put("cyl", [x, 0.0, 0.69], [0.025, 0.1, 0.025], 0x5a4a3c);
    f.put("rbox", [-0.15, 0.0, 0.8], [0.44, 0.05, 0.14], 0xfbf4e8); // the Statue Cruises boat
    f.put("box", [-0.15, 0.03, 0.8], [0.45, 0.012, 0.15], 0x2a6fb5);
    f.put("rbox", [-0.15, 0.06, 0.8], [0.36, 0.05, 0.11], 0xfbf4e8);
    for (let i = 0; i < 6; i++) f.put("win", [-0.3 + i * 0.06, 0.06, 0.857], [0.04, 0.025, 0.006], 0xffffff);
    for (const [x, z] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]]) lamp(f, x, z, 0.18);
    bench(f, 0.3, 0.1, Math.PI / 2);
    bench(f, -0.32, 0.05, -Math.PI / 2);
    loop(f, 0.46, 0.4, 1.2);
  }

  // ═════════ One World Trade ═════════
  {
    const f = at("wtc", 0.1);
    pad(f, 1.7, 1.6, PLAZA);
    const wx = -0.05, wz = -0.3, GL = 0xa4c8d9;
    // the podium: a near-cube of pale stone behind a comb of glass fins
    f.put("box", [wx, 0.19, wz], [0.5, 0.38, 0.5], 0xd3d8d8);
    for (let i = 0; i < 8; i++) f.put("win", [wx - 0.24 + i * 0.068, 0.19, wz + 0.252], [0.03, 0.3, 0.006], 0xffffff);
    for (let i = 0; i < 10; i++) for (const side of [-1, 1]) f.put("box", [wx - 0.225 + i * 0.05, 0.19, wz + side * 0.255], [0.008, 0.36, 0.01], 0xe6eef0); // the podium's glass fins
    // the tower: a square footprint whose corners are chamfered away as it rises, so from any side it is an
    // eight-sided glass spike narrowing to the top — a tapered octagon, its eight edges picked out in white
    const H = 2.1, R0 = 0.28, R1 = 0.19; // height, circumradius at the foot and at the top
    f.put("taper", [wx, 0.38 + H / 2, wz], [R0 * 2, H, R0 * 2], GL);
    for (let m = 0; m < 8; m++) {
      const a = Math.PI / 8 + (m * Math.PI) / 4, rm = (R0 + R1) / 2;
      f.put("box", [wx + Math.cos(a) * rm, 0.38 + H / 2, wz - Math.sin(a) * rm], [0.014, H, 0.014], 0xeef5f7, a, 0, Math.atan((R0 - R1) / H));
    }
    f.put("glow", [wx, 0.38 + H - 0.04, wz], [0.33, 0.03, 0.33], 0xeaf6ff, Math.PI / 4); // the lit parapet, its corners just proud of the glass
    f.put("oct", [wx, 0.38 + H + 0.03, wz], [R1 * 2.1, 0.06, R1 * 2.1], 0xd3d8d8);
    f.put("cone", [wx, 0.38 + H + 0.12, wz], [0.2, 0.14, 0.2], 0xcdd3d3); // the spire's base
    f.put("cyl", [wx, 2.76, wz], [0.035, 0.46, 0.035], PAL.steel);
    f.put("cyl", [wx, 3.06, wz], [0.012, 0.18, 0.012], PAL.steel);
    f.put("glowsphere", [wx, 3.16, wz], [0.03, 0.03, 0.03], 0xff8a7a);
    // the memorial pools, each in its square of oaks
    for (const px of [-0.5, 0.0]) {
      f.put("box", [px, 0.025, 0.38], [0.4, 0.016, 0.4], 0x8a8580);
      f.put("box", [px, 0.03, 0.38], [0.34, 0.01, 0.34], 0x2f3437);
      f.put("box", [px, 0.034, 0.38], [0.2, 0.008, 0.2], 0x1b2126);
      for (const [dx, dz] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27], [0, -0.3], [0, 0.3]]) tree(f, px + dx, 0.38 + dz, 0.15, 2);
    }
    // the Oculus: white ribs fanning up from a spine
    {
      const ox = 0.6, oz = -0.25;
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) / 5, x = ox + u * 0.3;
        const h = 0.14 + 0.2 * Math.cos(u * 1.2);
        for (const s of [-1, 1]) {
          const tilt = 0.55 * s;
          f.put("box", [x, (h / 2) * Math.cos(tilt), oz + s * 0.07], [0.014, h, 0.014], 0xfbfbf7, 0, tilt, 0);
        }
      }
      f.put("box", [ox, 0.03, oz], [0.66, 0.06, 0.2], 0xf1f1ee);
    }
    tower(f, 0.72, -0.75, 0.26, 1.2, 0.26, 0xc9d6d4, true); // 7 WTC
    tower(f, -0.75, -0.6, 0.3, 0.9, 0.24, 0xd9cbbb);
    tower(f, -0.72, 0.6, 0.22, 0.7, 0.22, 0xb9cfcc, true);
    for (const [x, z] of [[-0.85, 0.75], [0.85, 0.75], [-0.85, -0.1], [0.85, 0.2]]) lamp(f, x, z);
    for (const [x, z] of [[0.45, 0.6], [0.6, 0.3]]) planter(f, x, z);
    loop(f, 0.72, 0.62, 1.3, -0.1, 0.1);
  }

  // ═════════ Empire State Building ═════════
  {
    const f = at("empire", 0.15);
    pad(f, 1.6, 1.5, PLAZA);
    const S = PAL.limestone, S2 = 0xdfd2ba, MULL = 0x7a6f63;
    // five-storey base with the storefront band, then the wide lower block with its corner wings
    f.put("rbox", [0, 0.11, 0], [1.0, 0.22, 0.72], S);
    f.put("win", [0, 0.07, 0.362], [0.9, 0.06, 0.006], 0xffffff);
    for (const dx of [-0.42, 0.42]) f.put("rbox", [dx, 0.42, 0], [0.16, 0.4, 0.6], S2);
    f.put("rbox", [0, 0.44, 0], [0.76, 0.44, 0.66], S);
    bands(f, 0, 0.22, 0, 0.76, 0.44, 0.66, 0.09, 0.8);
    f.put("box", [0, 0.665, 0], [0.8, 0.02, 0.7], S2);
    f.put("rbox", [0, 0.78, 0], [0.62, 0.22, 0.48], S);
    f.put("box", [0, 0.895, 0], [0.66, 0.02, 0.52], S2);
    // the shaft: limestone piers with continuous window strips between them (the Art Deco verticals)
    f.put("rbox", [0, 1.62, 0], [0.46, 1.46, 0.34], S);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.put("box", [sx * 0.215, 1.62, sz * 0.155], [0.04, 1.46, 0.04], S2); // the corner piers, a hair proud
    for (const side of [1, -1])
      for (let i = 0; i < 5; i++) {
        const u = (i - 2) * 0.078;
        f.put("win", [u, 1.62, side * 0.172], [0.04, 1.36, 0.006], 0xffffff);
        f.put("box", [u + 0.039 * side, 1.62, side * 0.1735], [0.016, 1.4, 0.004], MULL);
      }
    for (const side of [1, -1])
      for (let i = 0; i < 4; i++) {
        const u = (i - 1.5) * 0.072;
        f.put("win", [side * 0.232, 1.62, u], [0.006, 1.36, 0.04], 0xffffff);
      }
    // setbacks with the lit observation deck ring, then the crown
    f.put("rbox", [0, 2.41, 0], [0.36, 0.14, 0.26], S);
    // the top thirty floors light up at night: panels just proud of each face, stone-coloured by day
    for (const side of [1, -1]) {
      lights.esb.push(f.put("glow", [0, 2.12, side * 0.174], [0.4, 0.36, 0.006], S));
      lights.esb.push(f.put("glow", [side * 0.234, 2.12, 0], [0.006, 0.36, 0.28], S));
    }
    lights.esb.push(f.put("glow", [0, 2.49, 0], [0.38, 0.025, 0.28], 0xfff0c2)); // the 86th floor, lit
    f.put("rbox", [0, 2.56, 0], [0.26, 0.12, 0.2], S);
    f.put("cyl", [0, 2.66, 0], [0.18, 0.1, 0.18], S2);
    for (let i = 0; i < 3; i++) f.put("cyl", [0, 2.73 + i * 0.05, 0], [0.15 - i * 0.03, 0.05, 0.15 - i * 0.03], i % 2 ? S : S2);
    lights.esb.push(f.put("glow", [0, 2.86, 0], [0.09, 0.05, 0.09], 0xfff0c2)); // the crown lights
    lights.esb.push(f.put("glow", [0, 2.66, 0], [0.2, 0.03, 0.2], 0xfff0c2)); // and the tier between
    f.put("cyl", [0, 3.0, 0], [0.05, 0.24, 0.05], PAL.steel);
    f.put("cyl", [0, 3.24, 0], [0.014, 0.26, 0.014], PAL.steel);
    lights.beacon = f.put("glowsphere", [0, 3.38, 0], [0.025, 0.025, 0.025], 0xff8a7a); // the aircraft beacon, which blinks at night
    // 34th Street: neighbours, street trees, lamps, benches
    block(f, -0.65, -0.45, 0.25, 0.5, 0.4, 0xd9cbbb, 0xa34e34);
    block(f, 0.62, -0.5, 0.28, 0.42, 0.34, 0xe7c8b4, 0xa34e34);
    block(f, 0.66, 0.42, 0.22, 0.34, 0.3, 0xc5b5a7);
    for (const [x, z] of [[-0.7, 0.55], [-0.45, 0.6], [0.3, 0.62], [-0.68, 0.1]]) tree(f, x, z, 0.16, 1);
    for (const [x, z] of [[-0.3, 0.55], [0.5, 0.2], [-0.72, -0.1]]) lamp(f, x, z);
    bench(f, 0.2, 0.52);
    bench(f, -0.1, 0.52);
    for (const [x, z] of [[-0.55, 0.35], [0.0, 0.42]]) planter(f, x, z);
    loop(f, 0.62, 0.55, 1.2);
  }

  // ═════════ Madison Square Garden ═════════
  {
    const f = at("msg", 0.15, 0.84); // built a little smaller: the strip between the Empire State and the river is narrow
    pad(f, 0.95, 0.92, PLAZA);
    const KB = 0x006bb6, KO = 0xf58426, DRUM = 0xe8dcc6, RIB = 0xcfc0ab;
    const ring = (i: number, n: number) => (i / n) * Math.PI * 2;
    // the drum: a round arena on a wide plinth, ribbed round its sides, under a shallow cable-hung roof
    f.put("cyl", [0, 0.03, 0.02], [0.74, 0.06, 0.74], 0xd9cbb4);
    f.put("cyl", [0, 0.19, 0.02], [0.62, 0.26, 0.62], DRUM);
    for (let i = 0; i < 28; i++) { const a = ring(i, 28); f.put("box", [Math.cos(a) * 0.312, 0.17, 0.02 + Math.sin(a) * 0.312], [0.022, 0.2, 0.012], RIB, -a - Math.PI / 2); } // the ribs
    f.put("cyl", [0, 0.33, 0.02], [0.65, 0.02, 0.65], RIB); // the roof lip
    f.put("dome", [0, 0.33, 0.02], [0.6, 0.07, 0.6], 0xd9d4cc); // the cable roof
    // the Knicks band: a lit orange ring round the upper level with a blue stripe above it
    for (let i = 0; i < 28; i++) {
      const a = ring(i, 28) + 0.06, ry = -a - Math.PI / 2;
      f.put("glow", [Math.cos(a) * 0.317, 0.275, 0.02 + Math.sin(a) * 0.317], [0.056, 0.026, 0.006], KO, ry);
      f.put("box", [Math.cos(a) * 0.316, 0.3, 0.02 + Math.sin(a) * 0.316], [0.062, 0.012, 0.006], KB, ry);
    }
    // the 7th Avenue entrance: a glass front under a dark canopy, the big orange marquee in a blue frame above it,
    // and a basketball on the roof over the door
    f.put("win", [0, 0.1, 0.336], [0.36, 0.17, 0.006], 0xffffff);
    f.put("box", [0, 0.205, 0.39], [0.44, 0.02, 0.12], 0x3b3a42);
    for (const x of [-0.19, 0.19]) f.put("cyl", [x, 0.1, 0.44], [0.014, 0.2, 0.014], 0x3b3a42);
    f.put("box", [0, 0.25, 0.338], [0.48, 0.09, 0.012], KB);
    f.put("glow", [0, 0.25, 0.346], [0.44, 0.07, 0.008], KO);
    f.put("sphere", [0, 0.46, 0.17], [0.12, 0.12, 0.12], 0xe8702a);
    f.put("ring", [0, 0.46, 0.17], [0.122, 0.122, 0.122], 0x3b3a42, 0, 0, 0); // the seams
    f.put("ring", [0, 0.46, 0.17], [0.122, 0.122, 0.122], 0x3b3a42, Math.PI / 2, 0, 0);
    f.put("ring", [0, 0.46, 0.17], [0.122, 0.122, 0.122], 0x3b3a42, 0, Math.PI / 2, 0);
    // Two Penn Plaza, the dark slab behind the arena
    tower(f, -0.02, -0.4, 0.42, 1.05, 0.13, 0x7f8a94, true);
    // the plaza: Knicks banners on poles, the Penn Station stair, lamps, people round the drum
    for (const [x, col] of [[-0.4, KB], [0.4, KO]] as [number, number][]) {
      f.put("cyl", [x, 0.17, 0.3], [0.01, 0.34, 0.01], 0x3b3a42);
      f.put("glow", [x, 0.26, 0.3], [0.012, 0.14, 0.05], col);
    }
    f.put("box", [-0.33, 0.012, 0.4], [0.14, 0.024, 0.08], 0x8a8580); // the subway stair
    f.put("box", [-0.33, 0.06, 0.36], [0.14, 0.01, 0.02], 0x2f8f6a); // its green rail
    for (const [x, z] of [[-0.44, -0.2], [0.44, -0.2]]) lamp(f, x, z);
    loop(f, 0.38, 0.38, 1.3, 0, 0.02);
  }

  // ═════════ Bryant Park & the New York Public Library ═════════
  {
    const f = at("bryant", 0.15, 0.85); // a touch smaller: it sits between Times Square and Grand Central
    pad(f, 1.5, 0.85, STREET, 0.17, 0); // the pad reaches further east: a 5th Avenue forecourt keeps the blocks back from the steps
    clearing(f, 0.6, 1.6, 0.17 + 0.75 + 0.3, 0); // and 5th Avenue itself stays open in front of the lions, so the library's front is seen from the east
    const MARBLE = 0xf1e7d6, M2 = 0xe3d6c2, BASE = 0xd9cbb4, BRONZE = 0x6b5a3e, GREEN = 0x3f7a4a;
    // ── the library, on the 5th Avenue (east) end: a marble Beaux-Arts palace on a balustraded terrace ──
    const LX = 0.22; // the block's centre
    f.put("box", [LX, 0.02, 0], [0.56, 0.04, 0.7], BASE); // the terrace
    for (let i = 0; i < 9; i++) for (const z of [-0.345, 0.345]) f.put("box", [LX - 0.26 + i * 0.065, 0.06, z], [0.012, 0.04, 0.012], MARBLE); // balusters along the sides
    for (const z of [-0.345, 0.345]) f.put("box", [LX, 0.085, z], [0.56, 0.012, 0.02], MARBLE); // their rails
    f.put("rbox", [LX, 0.09, 0], [0.44, 0.1, 0.58], BASE); // the rusticated base storey
    f.put("rbox", [LX, 0.26, 0], [0.44, 0.26, 0.58], MARBLE); // the main storeys
    for (let i = 0; i < 12; i++) f.put("box", [LX - 0.2 + i * 0.036, 0.395, 0.296], [0.018, 0.02, 0.02], M2); // dentils, front
    f.put("box", [LX, 0.41, 0], [0.48, 0.03, 0.62], M2); // the cornice
    f.put("rbox", [LX - 0.02, 0.455, 0], [0.36, 0.06, 0.48], MARBLE); // the attic
    f.put("box", [LX - 0.02, 0.495, 0], [0.32, 0.02, 0.42], 0x8aa39b); // the copper roof
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (const y of [0.17, 0.3]) f.put("win", [LX - 0.15 + i * 0.1, y, side * 0.292], [0.05, 0.08, 0.006], 0xffffff); // the side windows
    // the front: three great arches with keystones between three pairs of Corinthian columns, an entablature,
    // a pediment with its figures, and the Reading Room's row of arched windows along the back
    const FX = LX + 0.22;
    for (const z of [-0.18, 0, 0.18]) {
      f.put("win", [FX + 0.002, 0.14, z], [0.006, 0.18, 0.09], 0xfff4dc);
      f.put("dome", [FX, 0.23, z], [0.09, 0.045, 0.012], 0xfff4dc, 0, 0, Math.PI / 2);
      f.put("box", [FX + 0.004, 0.27, z], [0.012, 0.03, 0.02], M2); // the keystone
    }
    for (const z of [-0.3, -0.24, -0.09, -0.03, 0.03, 0.09, 0.24, 0.3]) {
      f.put("cyl", [FX + 0.05, 0.2, z], [0.03, 0.34, 0.03], MARBLE);
      f.put("box", [FX + 0.05, 0.375, z], [0.045, 0.02, 0.045], M2); // the capital
    }
    f.put("box", [FX + 0.05, 0.4, 0], [0.09, 0.035, 0.66], MARBLE); // the entablature
    f.put("tri", [FX + 0.05, 0.445, 0], [0.11, 0.05, 0.4], MARBLE, 0, 0, Math.PI / 2); // the pediment
    for (const z of [-0.08, 0, 0.08]) { f.put("capsule", [FX + 0.05, 0.49, z], [0.025, 0.03, 0.025], M2); f.put("sphere", [FX + 0.05, 0.52, z], [0.02, 0.02, 0.02], M2); } // its figures
    for (const z of [-0.2, -0.1, 0, 0.1, 0.2]) { f.put("win", [LX - 0.222, 0.3, z], [0.006, 0.14, 0.06], 0xfff4dc); f.put("dome", [LX - 0.222, 0.37, z], [0.06, 0.03, 0.012], 0xfff4dc, 0, 0, -Math.PI / 2); } // the Reading Room, lit
    // the steps, the lions, the bronze lampposts and the flagpoles
    for (let k = 0; k < 4; k++) f.put("box", [FX + 0.115 + k * 0.022, 0.03 - k * 0.008, 0], [0.024, 0.014, 0.5], M2);
    // the forecourt on 5th Avenue, and Patience and Fortitude on their plinths, big enough to be the point of the view
    f.put("box", [FX + 0.33, 0.006, 0], [0.34, 0.012, 0.72], 0xd4c6b2);
    const PINK = 0xe3cfc0, PINK2 = 0xd4bfae; // Tennessee pink marble
    // each lion reclines on its long plinth facing the avenue, built the way Karim Maaloul builds his lion: a cube
    // face with the eyes set into its sides, a square mane of sixteen small blocks behind it with the corners pushed
    // back, block ears, a block nose and mouth, lips under it and thin mustaches out to the sides; on a long low body
    // with the haunches at the rear, the chest raised between the forelegs, the forelegs stretched out with the paws
    // side by side at the plinth's edge, the hind paws tucked under the flanks, and the tail along the right flank
    // (every size here is a full width: the kit's blocks and spheres are unit-sized)
    const DARK = 0xc4ad9c, EYE = 0xf3e9df;
    const lion = (x: number, z: number) => {
      const y = 0.111; // the plinth's top
      f.put("box", [x + 0.01, 0.06, z], [0.28, 0.08, 0.14], BASE);
      f.put("box", [x + 0.01, 0.105, z], [0.29, 0.012, 0.15], PINK2);
      // the body
      f.put("rbox", [x - 0.03, y + 0.03, z], [0.16, 0.06, 0.078], PINK); // long and low
      f.put("rbox", [x - 0.085, y + 0.034, z], [0.07, 0.068, 0.088], PINK); // the haunches
      f.put("rbox", [x + 0.025, y + 0.038, z], [0.08, 0.076, 0.08], PINK); // the chest, raised
      for (const s of [-1, 1]) {
        f.put("box", [x + 0.085, y + 0.015, z + s * 0.026], [0.11, 0.03, 0.028], PINK); // a foreleg, stretched ahead
        f.put("box", [x + 0.145, y + 0.012, z + s * 0.026], [0.036, 0.024, 0.032], PINK); // its paw
        f.put("box", [x - 0.045, y + 0.01, z + s * 0.052], [0.045, 0.02, 0.026], PINK); // a hind paw, tucked under the flank
      }
      f.put("cyl", [x - 0.065, y + 0.007, z + 0.052], [0.009, 0.1, 0.009], PINK, 0, 0, Math.PI / 2); // the tail, along the flank
      f.put("box", [x - 0.012, y + 0.008, z + 0.052], [0.014, 0.012, 0.012], PINK2); // its tuft
      // the head, held up ahead of the chest and looking down the avenue
      const hx = x + 0.045, hy = y + 0.096;
      const FACE = 0.058, fx = hx + 0.045; // the face cube and its centre
      f.put("rbox", [x + 0.06, y + 0.058, z], [0.09, 0.05, 0.05], PINK); // the neck, from the chest up under the face
      f.put("rbox", [fx, hy, z], [FACE, FACE, FACE], PINK);
      for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { // the mane: a square of blocks behind the face
        const corner = (j === 0 || j === 3) && (k === 0 || k === 3), edge = j === 0 || j === 3 || k === 0 || k === 3;
        const tilt = (((j * 3 + k) % 5) - 2) * 0.09;
        f.put("box", [hx + 0.02 - (corner ? 0.006 : edge ? 0.002 : 0), hy - 0.0075 + k * 0.03 - 0.045, z + j * 0.03 - 0.045], [0.011, 0.031, 0.031], PINK2, tilt, 0, -tilt);
      }
      for (const s of [-1, 1]) {
        f.put("box", [fx - 0.022, hy + 0.036, z + s * 0.036], [0.015, 0.015, 0.015], PINK); // an ear
        f.put("box", [fx - 0.011, hy + 0.018, z + s * 0.029], [0.022, 0.022, 0.004], EYE); // an eye, set into the face's side
        f.put("box", [fx - 0.011, hy + 0.018, z + s * 0.0305], [0.008, 0.008, 0.003], DARK); // its iris
        for (const [dy, dz] of [[0, 0.003], [-0.007, 0.011], [-0.011, 0.001], [-0.015, 0.007]]) f.put("box", [fx + 0.011 + dz, hy + dy, z + s * 0.0285], [0.003, 0.003, 0.003], DARK); // the spots on the cheek
        for (const [dy, dx] of [[-0.004, 0.034], [-0.009, 0.038], [-0.014, 0.034]]) f.put("box", [fx + 0.03, hy + dy, z + s * dx], [0.001, 0.0015, 0.022], DARK); // a mustache
      }
      f.put("box", [fx + 0.026, hy + 0.019, z], [0.015, 0.029, 0.029], DARK); // the nose
      f.put("box", [fx + 0.027, hy - 0.022, z], [0.007, 0.007, 0.007], DARK); // the mouth
      f.put("box", [fx + 0.022, hy - 0.033, z], [0.015, 0.011, 0.029], PINK); // the lips
    };
    for (const z of [-0.3, 0.3]) lion(FX + 0.22, z);
    for (const z of [-0.12, 0.12]) planter(f, FX + 0.4, z);
    for (const z of [-0.25, 0.25]) { f.put("cyl", [FX + 0.12, 0.1, z], [0.012, 0.2, 0.012], BRONZE); f.put("glowsphere", [FX + 0.12, 0.21, z], [0.035, 0.035, 0.035], 0xffe2a8); }
    for (const z of [-0.14, 0.14]) {
      f.put("cyl", [FX + 0.09, 0.03, z], [0.04, 0.06, 0.04], BRONZE); // the gilded base
      f.put("cyl", [FX + 0.09, 0.35, z], [0.008, 0.64, 0.008], 0xfbf4e8);
      f.put("box", [FX + 0.12, 0.62, z], [0.06, 0.035, 0.006], z < 0 ? 0xc0392b : 0x2f5a9e);
      f.put("glowsphere", [FX + 0.09, 0.68, z], [0.016, 0.016, 0.016], 0xd9a441);
    }
    // ── the park: the lawn in its hedge, the gravel walks, the allée of London planes with the green chairs under them ──
    f.put("box", [-0.17, 0.006, 0], [0.7, 0.012, 0.72], BASE); // the gravel
    f.put("rbox", [-0.14, 0.014, 0], [0.5, 0.018, 0.32], LAWN);
    for (const [x, z, w, d] of [[-0.14, -0.175, 0.52, 0.02], [-0.14, 0.175, 0.52, 0.02], [-0.4, 0, 0.02, 0.36], [0.12, 0, 0.02, 0.36]] as [number, number, number, number][]) f.put("box", [x, 0.03, z], [w, 0.035, d], 0x4f7f4a); // the hedge
    for (let i = 0; i < 7; i++) for (const z of [-0.24, 0.3]) tree(f, -0.46 + i * 0.1, z, 0.105, (i + (z > 0 ? 3 : 0)) % 5);
    for (let i = 0; i < 6; i++) for (const z of [-0.26, 0.27]) {
      const x = -0.42 + i * 0.1 + 0.05;
      f.put("cyl", [x, 0.028, z], [0.035, 0.005, 0.035], GREEN); // a table
      for (const dx of [-0.03, 0.03]) f.put("box", [x + dx, 0.022, z], [0.016, 0.028, 0.016], GREEN); // its chairs
    }
    // the fountain at the 6th Avenue end: a granite basin, the bowl on its pedestal, jets
    f.put("cyl", [-0.47, 0.03, 0], [0.16, 0.03, 0.16], 0xcfc0ab);
    f.put("cyl", [-0.47, 0.05, 0], [0.13, 0.012, 0.13], PAL.water);
    f.put("cyl", [-0.47, 0.08, 0], [0.03, 0.06, 0.03], 0xcfc0ab);
    f.put("cyl", [-0.47, 0.115, 0], [0.09, 0.015, 0.09], 0xcfc0ab);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; f.put("cyl", [-0.47 + Math.cos(a) * 0.03, 0.15, Math.sin(a) * 0.03], [0.004, 0.05, 0.004], 0xffffff); } // the jets
    // the carousel under its striped roof, the two kiosks, the ping-pong tables
    spin(f, [-0.02, 0.0, 0.3], "y", 0.6, (g) => {
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 12), 0xefe3cf, [0, 0, 0]));
      g.add(mesh(new THREE.ConeGeometry(0.072, 0.045, 12), 0xf2a1a1, [0, 0.085, 0]));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(new THREE.BoxGeometry(0.004, 0.06, 0.004), 0xd9a441, [Math.cos(a) * 0.045, 0.035, Math.sin(a) * 0.045])); g.add(mesh(new THREE.SphereGeometry(0.011, 6, 5), [0xf7c948, 0xdb6a41, 0x58a6a6, 0x6f7fb5, 0xf2b5c6, 0x8db86f][i], [Math.cos(a) * 0.045, 0.03, Math.sin(a) * 0.045])); }
    });
    for (const [x, z] of [[-0.3, -0.37], [0.05, -0.37]]) { f.put("box", [x, 0.035, z], [0.07, 0.07, 0.05], 0x2f6b3a); f.put("box", [x, 0.075, z], [0.085, 0.008, 0.065], 0x25552f); f.put("win", [x, 0.04, z + 0.026], [0.05, 0.03, 0.004], 0xffffff); } // the kiosks
    for (const x of [-0.3, -0.18]) { f.put("box", [x, 0.03, 0.36], [0.08, 0.006, 0.045], GREEN); f.put("box", [x, 0.034, 0.36], [0.004, 0.006, 0.05], 0xffffff); } // ping-pong
    for (const [x, z] of [[-0.55, -0.3], [-0.55, 0.3], [0.1, -0.4], [0.1, 0.4]]) lamp(f, x, z);
    bench(f, -0.06, -0.12);
    bench(f, -0.06, 0.12);
    loop(f, 0.3, 0.2, 1.4, -0.14, 0);
  }

  // ═════════ Grand Central & the Chrysler Building ═════════
  {
    const f = at("grandcentral", 0.15);
    pad(f, 1.9, 1.3, STREET, 0, 0.15); // the terminal, 42nd Street and the two towers behind; the blocks fill in north of them
    const S = 0xe8dcc6, S2 = 0xd9cbb4, GOLD = 0xd9a441;
    // the terminal: a wide Beaux-Arts hall, a storey taller than before, with a granite base, three great arched
    // windows that glow at night, paired columns between them, a dentil cornice and a copper-green roof ridge
    f.put("box", [0, 0.03, 0.25], [1.14, 0.06, 0.66], 0xcbbba4); // the granite base
    f.put("rbox", [0, 0.3, 0.25], [1.1, 0.54, 0.62], S);
    for (let i = 0; i < 14; i++) f.put("box", [-0.52 + i * 0.08, 0.575, 0.57], [0.04, 0.025, 0.02], S2); // dentils
    f.put("box", [0, 0.59, 0.25], [1.18, 0.04, 0.7], S2); // the cornice
    f.put("rbox", [0, 0.655, 0.25], [0.92, 0.09, 0.52], S); // the attic
    f.put("box", [0, 0.71, 0.15], [0.86, 0.025, 0.3], PAL.copper); // the copper roof ridge
    for (const x of [-0.3, 0, 0.3]) {
      f.put("win", [x, 0.27, 0.562], [0.19, 0.4, 0.006], 0xffffff);
      f.put("dome", [x, 0.47, 0.56], [0.19, 0.095, 0.012], 0xffffff, 0, Math.PI / 2, 0);
      for (const u of [-0.06, 0, 0.06]) f.put("box", [x + u, 0.27, 0.566], [0.008, 0.4, 0.004], 0xb9ad9c); // mullions
      for (const y of [0.2, 0.34]) f.put("box", [x, y, 0.566], [0.19, 0.008, 0.004], 0xb9ad9c);
      f.put("box", [x, 0.52, 0.563], [0.26, 0.02, 0.012], S2); // the arch's keystone course
    }
    for (const x of [-0.47, -0.41, -0.17, -0.11, 0.11, 0.17, 0.41, 0.47]) f.put("cyl", [x, 0.3, 0.575], [0.045, 0.54, 0.045], 0xf1e7d6); // paired columns
    for (const x of [-0.44, -0.14, 0.14, 0.44]) f.put("box", [x, 0.575, 0.575], [0.13, 0.03, 0.07], 0xf1e7d6); // their capitals
    // the facade lights: warm floods along the cornice that read at night
    for (const x of [-0.3, 0, 0.3]) f.put("glow", [x, 0.6, 0.6], [0.2, 0.012, 0.012], 0xffd9a0);
    // the clock, gold-rimmed, with Mercury (winged) flanked by Minerva and Hercules above it, on their own plinth
    f.put("box", [0, 0.74, 0.44], [0.5, 0.05, 0.14], S2);
    f.put("cyl", [0, 0.73, 0.5], [0.15, 0.02, 0.15], 0xfff8f4, 0, Math.PI / 2, 0);
    f.put("ring", [0, 0.73, 0.51], [0.16, 0.16, 0.16], GOLD, 0, 0, 0);
    f.put("box", [0, 0.745, 0.512], [0.008, 0.05, 0.006], PAL.ink);
    f.put("box", [0.022, 0.73, 0.512], [0.045, 0.008, 0.006], PAL.ink);
    f.put("capsule", [0, 0.9, 0.44], [0.08, 0.09, 0.065], PAL.copper);
    f.put("sphere", [0, 0.99, 0.44], [0.055, 0.055, 0.055], PAL.copper);
    for (const sx of [-1, 1]) f.put("box", [sx * 0.07, 0.95, 0.42], [0.06, 0.1, 0.012], PAL.copper, 0, 0, sx * 0.5); // Mercury's wings
    f.put("cyl", [0.06, 0.98, 0.46], [0.006, 0.16, 0.006], GOLD, 0, 0, -0.6); // his staff
    for (const dx of [-0.22, 0.22]) {
      f.put("capsule", [dx, 0.8, 0.44], [0.065, 0.065, 0.06], PAL.copper);
      f.put("sphere", [dx, 0.875, 0.44], [0.045, 0.045, 0.045], PAL.copper);
    }
    // flags on the roof
    for (const x of [-0.42, 0.42]) {
      f.put("cyl", [x, 0.82, 0.3], [0.008, 0.24, 0.008], 0xfbf4e8);
      f.put("box", [x + 0.04, 0.9, 0.3], [0.08, 0.05, 0.006], x < 0 ? 0xc0392b : 0x2f5a9e);
    }
    // the Park Avenue viaduct wrapping the terminal
    for (const side of [-1, 1]) {
      f.put("box", [side * 0.62, 0.14, 0.2], [0.09, 0.03, 0.9], 0xd4c6b2, 0, 0, side * 0.08);
      for (const z of [-0.2, 0.1, 0.4]) f.put("box", [side * 0.62, 0.065, z], [0.07, 0.13, 0.06], 0xcfc0ab);
      f.put("box", [side * 0.66, 0.18, 0.2], [0.008, 0.04, 0.9], 0xb9ad9c);
    }
    // the Chrysler behind it: a two-tone brick shaft with dark verticals, then the stacked steel crown and spire
    const cx = 0.3, cz = -0.3; // close behind the terminal's east half, at Lexington, as it stands
    f.put("rbox", [cx, 0.9, cz], [0.36, 1.8, 0.36], 0xe9dccb);
    for (const side of [1, -1])
      for (let i = 0; i < 4; i++) {
        const u = (i - 1.5) * 0.08;
        f.put("win", [cx + u, 0.95, cz + side * 0.182], [0.03, 1.6, 0.006], 0xffffff);
        f.put("win", [cx + side * 0.182, 0.95, cz + u], [0.006, 1.6, 0.03], 0xffffff);
        f.put("box", [cx + u + 0.038, 0.95, cz + side * 0.183], [0.01, 1.62, 0.004], 0x8a7f73);
      }
    f.put("box", [cx, 0.34, cz], [0.4, 0.03, 0.4], 0xd4c6b2);
    f.put("rbox", [cx, 1.96, cz], [0.28, 0.32, 0.28], 0xe9dccb);
    for (let i = 0; i < 7; i++) f.put("dome", [cx, 2.12 + i * 0.08, cz], [0.28 - i * 0.034, 0.1, 0.28 - i * 0.034], 0xd6dadd);
    for (let i = 0; i < 7; i++) f.put("cone", [cx, 2.17 + i * 0.08, cz], [0.3 - i * 0.036, 0.04, 0.3 - i * 0.036], 0xc0c6cb);
    for (let i = 0; i < 5; i++) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) f.put("glow", [cx + Math.sin(a) * (0.13 - i * 0.017), 2.14 + i * 0.08, cz + Math.cos(a) * (0.13 - i * 0.017)], [0.05 - i * 0.006, 0.03, 0.006], 0xfff0c2, a); // the lit triangles
    f.put("cyl", [cx, 2.78, cz], [0.02, 0.36, 0.02], 0xd6dadd);
    for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) {
      f.put("cone", [cx + dx * 1.1, 1.86, cz + dz * 1.1], [0.05, 0.1, 0.05], 0xd6dadd, 0, 0.9 * Math.sign(dz), -0.9 * Math.sign(dx)); // the eagles
      f.put("sphere", [cx + dx * 1.22, 1.9, cz + dz * 1.22], [0.03, 0.03, 0.03], 0xd6dadd);
    }
    // MetLife, the slab behind the terminal's east end beside the Chrysler: both towers keep to the pad's east half so
    // the west side, toward the Public Library two avenues over, stays low and the library's front is seen from here
    f.put("rbox", [0.74, 0.7, -0.28], [0.22, 1.4, 0.46], 0xc9cfcf);
    bands(f, 0.74, 0, -0.28, 0.22, 1.4, 0.46, 0, 0.8, true);
    // 42nd Street
    for (const [x, z] of [[-0.8, 0.68], [-0.4, 0.7], [0.45, 0.7], [0.82, 0.66]]) lamp(f, x, z);
    for (const [x, z] of [[-0.82, 0.4], [0.84, 0.35]]) tree(f, x, z, 0.14, 3);
    for (const [x, z] of [[-0.65, 0.66], [0.65, 0.66]]) planter(f, x, z);
    loop(f, 0.7, 0.4, 1.3, 0, 0.35);
  }

  // ═════════ Times Square ═════════
  {
    const f = at("times", 0.15);
    pad(f, 1.8, 1.8, 0xd6cbbb);
    const SIGN = [0xe8443a, 0x3aa3e8, 0xf7c948, 0x9b5de5, 0x2ec27e, 0xff7eb6, 0xffffff];
    const bill = (x: number, y: number, z: number, w: number, h: number, c: number, face: "n" | "s" | "e" | "w") => {
      const d = 0.012, out = face === "s" || face === "e" ? 1 : -1;
      // a white frame behind every screen, so each reads as a billboard and not a painted wall
      if (face === "s" || face === "n") {
        f.put("box", [x, y, z - out * 0.004], [w + 0.03, h + 0.03, 0.008], 0xf6f3ee);
        lights.screens.push(f.put("glow", [x, y, z], [w, h, d], c));
      } else {
        f.put("box", [x - out * 0.004, y, z], [0.008, h + 0.03, w + 0.03], 0xf6f3ee);
        lights.screens.push(f.put("glow", [x, y, z], [d, h, w], c));
      }
    };
    // One Times Square: slim, wrapped in screens, the ball on its pole
    tower(f, 0, -0.35, 0.3, 1.7, 0.3, 0xcfc3b8);
    bill(0, 0.6, -0.19, 0.27, 0.5, SIGN[0], "s");
    bill(0, 1.15, -0.19, 0.27, 0.38, SIGN[2], "s");
    bill(0, 1.5, -0.19, 0.27, 0.22, SIGN[1], "s");
    bill(0.16, 0.7, -0.35, 0.27, 0.4, SIGN[4], "e");
    bill(-0.16, 1.0, -0.35, 0.27, 0.5, SIGN[5], "w");
    f.put("cyl", [0, 1.85, -0.35], [0.016, 0.3, 0.016], PAL.steel);
    f.put("glowsphere", [0, 2.02, -0.35], [0.09, 0.09, 0.09], 0xfff6d5);
    // the round tower with the wraparound screen (the one with the curved ticker)
    f.put("cyl", [-0.72, 0.5, -0.75], [0.3, 1.0, 0.3], 0xd9cbbb);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      f.put("glow", [-0.72 + Math.sin(a) * 0.152, 0.55, -0.75 + Math.cos(a) * 0.152], [0.08, 0.3, 0.008], SIGN[(i * 3) % 7], a);
      f.put("glow", [-0.72 + Math.sin(a) * 0.152, 0.86, -0.75 + Math.cos(a) * 0.152], [0.08, 0.08, 0.008], i % 2 ? 0xffffff : SIGN[1], a);
    }
    // the bowl of towers around the square, screens at every height; the tall ones stand at the back and sides so
    // the square itself stays open to the camera. Each has its own shape so the bowl doesn't read as four boxes:
    // a stepped limestone slab, a dark glass tower with a lit crown, a squat one wrapped in screens, a slim one with a spire
    const T: [number, number, number, number, number, "step" | "glass" | "wrap" | "spire"][] = [
      [-0.62, -0.35, 0.36, 1.15, 0xe9dccb, "step"], [0.62, -0.3, 0.32, 1.35, 0x6f8f9c, "glass"], [-0.3, -0.85, 0.34, 0.9, 0xd4c6b6, "wrap"], [0.35, -0.85, 0.3, 0.75, 0xc9d6d4, "spire"],
    ];
    T.forEach(([x, z, w, h, c, kind], i) => {
      let wTop = w; // the width of the face the upper screen hangs on
      if (kind === "step") {
        tower(f, x, z, w, h * 0.6, w, c);
        f.put("box", [x, h * 0.6 + 0.012, z], [w * 1.04, 0.025, w * 1.04], 0xa34e34); // the setback's cornice
        wTop = w * 0.72;
        tower(f, x, z, wTop, h, wTop, c);
      } else if (kind === "glass") {
        f.put("rbox", [x, h / 2, z], [w, h, w], c);
        bands(f, x, 0, z, w, h, w, 0, 0.8, true);
        f.put("glow", [x, h + 0.02, z], [w * 0.9, 0.04, w * 0.9], 0xfff4cc); // the lit crown
      } else if (kind === "spire") {
        tower(f, x, z, w, h, w, c);
        f.put("cone", [x, h + 0.12, z], [w * 0.9, 0.24, w * 0.9], 0xb9ad9c);
        f.put("cyl", [x, h + 0.32, z], [0.012, 0.18, 0.012], PAL.steel);
      } else tower(f, x, z, w, h, w, c);
      const inward = x < 0 ? "e" : "w";
      bill(x + (x < 0 ? w / 2 + 0.006 : -w / 2 - 0.006), h * 0.3, z, w * 0.88, h * 0.28, SIGN[(i * 2) % 7], inward);
      bill(x + (x < 0 ? wTop / 2 + 0.006 : -wTop / 2 - 0.006), h * 0.78, z, wTop * 0.88, h * 0.22, SIGN[(i * 2 + 3) % 7], inward);
      bill(x, h * 0.3, z + w / 2 + 0.006, w * 0.88, h * 0.32, SIGN[(i + 4) % 7], "s");
      if (kind === "wrap") bill(x, h * 0.72, z + w / 2 + 0.006, w * 0.88, h * 0.26, SIGN[(i + 1) % 7], "s");
    });
    // the red TKTS steps, with the booth under them
    for (let i = 0; i < 8; i++) f.put("box", [0, 0.015 + i * 0.028, 0.12 - i * 0.05], [0.5, 0.028, 0.055], 0xd9443a);
    f.put("box", [0, 0.09, -0.12], [0.3, 0.16, 0.12], 0xbfe0e2);
    f.put("glow", [0, 0.19, -0.05], [0.3, 0.03, 0.01], 0xe8443a);
    // plaza furniture and the crowd
    for (const [x, z] of [[-0.3, 0.45], [0.3, 0.45], [-0.3, 0.72], [0.3, 0.72]]) planter(f, x, z, 0x9cc27a);
    for (const [x, z] of [[-0.42, 0.1], [0.42, 0.1], [-0.42, 0.82], [0.42, 0.82]]) lamp(f, x, z, 0.26);
    f.put("box", [0, 0.012, 0.42], [0.36, 0.01, 0.5], 0xd9443a); // the red mats of the pedestrian plaza
    loop(f, 0.42, 0.5, 2.6, 0, 0.3);
    loop(f, 0.25, 0.3, 1.6, 0, 0.35);
  }

  // ═════════ Central Park ═════════
  {
    const f = at("central", 0.05);
    pad(f, 1.4, 1.9, LAWN);
    // the lake with Bow Bridge and rowboats
    f.put("cyl", [0.15, 0.012, 0.15], [0.78, 0.02, 0.56], PAL.water);
    f.put("cyl", [-0.1, 0.012, -0.1], [0.42, 0.02, 0.34], PAL.water);
    for (let i = 0; i < 7; i++) {
      const t = i / 6, x = -0.05 + t * 0.32, y = 0.03 + Math.sin(t * Math.PI) * 0.05;
      f.put("box", [x, y, 0.0], [0.06, 0.014, 0.07], 0xf1e7d6, 0, 0, Math.cos(t * Math.PI) * -0.3);
    }
    for (const [x, z] of [[0.3, 0.25], [0.05, 0.32], [0.4, 0.05]]) f.put("box", [x, 0.03, z], [0.06, 0.02, 0.03], [0xf7c948, 0xdb6a41, 0x58a6a6][Math.round(x * 10) % 3]);
    // Bethesda Terrace and the fountain's angel
    f.put("rbox", [-0.1, 0.012, 0.58], [0.6, 0.03, 0.34], GRANITE);
    f.put("cyl", [-0.1, 0.04, 0.58], [0.3, 0.02, 0.3], GRANITE);
    f.put("cyl", [-0.1, 0.05, 0.58], [0.24, 0.012, 0.24], PAL.water);
    f.put("cyl", [-0.1, 0.1, 0.58], [0.06, 0.1, 0.06], GRANITE);
    f.put("cyl", [-0.1, 0.15, 0.58], [0.14, 0.012, 0.14], GRANITE);
    f.put("capsule", [-0.1, 0.22, 0.58], [0.04, 0.05, 0.04], PAL.copper);
    f.put("sphere", [-0.1, 0.27, 0.58], [0.035, 0.035, 0.035], PAL.copper);
    for (const s of [-1, 1]) f.put("box", [-0.1 + s * 0.04, 0.24, 0.57], [0.05, 0.06, 0.01], PAL.copper, 0, 0, s * 0.3);
    f.put("box", [-0.1, 0.05, 0.78], [0.6, 0.1, 0.08], 0xd9cbb4); // the arcade wall
    for (const x of [-0.34, -0.22, -0.1, 0.02, 0.14]) f.put("dome", [x, 0.1, 0.74], [0.08, 0.06, 0.012], 0x8f7d6e, 0, Math.PI / 2, 0);
    // the Mall's straight allée and a winding path
    f.put("box", [-0.1, 0.014, 0.96], [0.09, 0.008, 0.26], PAL.path);
    f.put("ring", [0.05, 0.012, -0.2], [1.1, 0.012, 1.4], PAL.path, 0, Math.PI / 2, 0);
    // the Reservoir up north, Sheep Meadow's open lawn, Wollman Rink by 59th
    f.put("cyl", [0.05, 0.012, -0.62], [0.8, 0.02, 0.42], PAL.water);
    f.put("ring", [0.05, 0.016, -0.62], [0.84, 0.016, 0.46], PAL.path, 0, Math.PI / 2, 0);
    f.put("cyl", [-0.3, 0.014, 0.25], [0.5, 0.012, 0.4], 0xb7cf96);
    f.put("cyl", [0.35, 0.014, 0.88], [0.3, 0.014, 0.2], 0xe9f1f2);
    f.put("ring", [0.35, 0.02, 0.88], [0.32, 0.02, 0.22], 0xc9c2b8, 0, Math.PI / 2, 0);
    // Belvedere Castle on its rock
    f.put("ico", [-0.48, 0.04, -0.36], [0.26, 0.09, 0.22], 0x9a9088);
    f.put("rbox", [-0.48, 0.14, -0.36], [0.14, 0.14, 0.12], 0xb4a89a);
    f.put("cyl", [-0.42, 0.24, -0.33], [0.06, 0.22, 0.06], 0xb4a89a);
    f.put("cone", [-0.42, 0.38, -0.33], [0.08, 0.08, 0.08], 0x6b5a4a);
    f.put("box", [-0.42, 0.46, -0.33], [0.03, 0.02, 0.004], PAL.coral);
    // a horse carriage waiting at the south end
    f.put("rbox", [0.05, 0.05, 0.9], [0.1, 0.06, 0.07], 0xfbf4e8);
    f.put("box", [0.05, 0.1, 0.9], [0.11, 0.008, 0.08], PAL.coral);
    for (const dx of [-0.04, 0.04]) f.put("cyl", [0.05 + dx, 0.03, 0.9], [0.05, 0.008, 0.05], 0x3b3a42, 0, 0, Math.PI / 2);
    f.put("capsule", [0.16, 0.05, 0.9], [0.04, 0.05, 0.035], 0x6b4a33, 0, 0, Math.PI / 2);
    f.put("sphere", [0.21, 0.08, 0.9], [0.035, 0.03, 0.03], 0x6b4a33);
    // trees, lots of them, a few in blossom
    const rnd = mulberry(5);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      const r = 0.55 + (i % 3) * 0.1 + rnd() * 0.08;
      const x = Math.cos(a) * r * 1.0, z = -0.15 + Math.sin(a) * r * 1.75;
      if (Math.abs(x) > 0.62 || z > 0.8 || z < -0.88) continue;
      if (Math.hypot(x - 0.15, (z - 0.15) / 0.7) < 0.45) continue;
      if (Math.hypot((x - 0.05) / 0.8, (z + 0.62) / 0.42) < 0.58) continue;
      if (Math.hypot(x + 0.3, (z - 0.25) / 0.8) < 0.24) continue;
      tree(f, x, z, 0.16 + rnd() * 0.12, i % 5, i % 9 === 0 ? "blossom" : "round");
    }
    for (const x of [-0.26, 0.06]) for (const z of [0.92, 1.02]) tree(f, x, z, 0.18, 2);
    for (const [x, z] of [[-0.45, 0.35], [0.5, 0.5], [-0.5, -0.45], [0.48, -0.55]]) bench(f, x, z, z > 0 ? 0 : Math.PI);
    for (const [x, z] of [[-0.42, 0.72], [0.22, 0.72], [-0.3, -0.75], [0.35, -0.3]]) lamp(f, x, z, 0.16);
    // Billionaires' Row along 57th: a few very thin towers at the park's south edge, kept to its western half so
    // nothing stands north of the Public Library's forecourt and the lions stay in view from the east
    tower(f, -0.78, 1.02, 0.2, 0.75, 0.2, 0xc9d6d4);
    tower(f, -0.48, 1.02, 0.14, 1.05, 0.16, 0xd9cbbb, true);
    tower(f, -0.18, 1.04, 0.1, 1.45, 0.1, 0xe9dccb, true);
    loop(f, 0.55, 0.9, 2.0, 0, -0.1);
    line(f, [[-0.1, 0.015, 1.08], [-0.1, 0.015, 0.84], [-0.1, 0.015, 0.74], [-0.12, 0.015, 0.4]], 1);
  }

  // ═════════ Macombs Dam Bridge: Manhattan to the Bronx over the Harlem River, just upriver of Yankee Stadium ═════════
  // the two are not one land (the Harlem River runs between them) but they are stitched together by a dozen bridges;
  // this is the one by the stadium: a steel truss on stone piers with a swing span's drum mid-river, lamps and a walk.
  // It lands on the Bronx's south-west shoulder, clear of the 2/5's tunnel portal further along the shore
  {
    const man = isl("manhattan"), bx = isl("bronx");
    const B = edgeToward(bx, [2.0, -5.9], 0.1), A = edgeToward(man, B, 0.1);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ang = -Math.atan2(B[1] - A[1], B[0] - A[0]);
    const Y = TOP + 0.06, STEEL = 0x5f6a72;
    const f = kit.frame((A[0] + B[0]) / 2, Y, (A[1] + B[1]) / 2, ang); // x runs along the bridge
    f.put("box", [0, 0, 0], [L + 0.1, 0.03, 0.24], 0xb8ad9c); // the deck
    f.put("box", [0, 0.017, 0], [L + 0.1, 0.006, 0.12], 0x8c8378); // its roadway
    const span = L - 0.16, n = Math.max(4, Math.round(span / 0.11));
    for (const s of [-1, 1]) {
      f.put("box", [0, 0.12, s * 0.105], [span, 0.016, 0.016], STEEL); // the top chord
      f.put("box", [0, 0.025, s * 0.105], [span, 0.012, 0.012], STEEL); // the bottom chord
      for (let i = 0; i <= n; i++) {
        const x = -span / 2 + (i / n) * span;
        f.put("box", [x, 0.072, s * 0.105], [0.012, 0.1, 0.012], STEEL); // a post
        if (i < n) f.put("box", [x + span / n / 2, 0.072, s * 0.105], [0.01, 0.13, 0.01], STEEL, 0, 0, (i % 2 ? 1 : -1) * 0.62); // and a diagonal
      }
      f.put("box", [0, 0.035, s * 0.125], [L + 0.1, 0.03, 0.006], 0xcfc3b2); // the railing
    }
    for (const s of [-1, 1]) f.put("box", [s * ((L + 0.1) / 2 + 0.14), -0.03, 0], [0.3, 0.03, 0.2], 0xb8ad9c, 0, 0, s * Math.atan2(0.06, 0.3)); // the approaches, down to the ground at each end
    const ph = Y - WATER_Y + 0.1;
    for (const x of [-L / 4, L / 4]) f.put("cyl", [x, -ph / 2, 0], [0.08, ph, 0.18], 0xcbbba4); // stone piers
    f.put("cyl", [0, -ph / 2, 0], [0.16, ph, 0.22], 0xcbbba4); // the swing span's drum mid-river
    for (let i = -2; i <= 2; i++) lamp(f, (i * L) / 5.5, 0.1, 0.16);
    walkPaths.push({ closed: false, weight: 1.6, pts: [new THREE.Vector3(A[0], Y + 0.015, A[1]), new THREE.Vector3(B[0], Y + 0.015, B[1])] });
  }

  // ═════════ Brooklyn Bridge & DUMBO ═════════
  {
    const man = isl("manhattan"), bk = isl("brooklyn");
    const landing = islandAt(bk, -2.4, -1.5);
    const A = edgeToward(man, landing, 0.12), B = edgeToward(bk, A, 0.12);
    const pts = suspension(kit, new THREE.Vector3(A[0], TOP + 0.06, A[1]), new THREE.Vector3(B[0], TOP + 0.06, B[1]), {
      towerH: 0.9, towerW: 0.2, towerD: 0.32, towerColor: 0xc9b7a4, arch: 0.08, deckW: 0.26, deckColor: 0xb8ad9c, cable: 0x8a7a6c, gothic: true, promenade: true,
    });
    walkPaths.push({ closed: false, weight: 2.2, pts });
    // DUMBO at the foot: cobbles, brick warehouses, Jane's Carousel in its glass box, the park on the water
    // the warehouses inland (south-east), the park, the pier and the carousel on the river side (north-west)
    const f = at("brooklynbridge", -2.4);
    pad(f, 1.5, 1.4, 0xcfc3b2, 0.15, 0.15);
    for (const [x, z, w, h, d] of [[-0.15, -0.45, 0.34, 0.42, 0.3], [0.3, -0.5, 0.3, 0.52, 0.28], [0.68, -0.3, 0.26, 0.36, 0.3]]) {
      f.put("rbox", [x, h / 2, z], [w, h, d], PAL.brick);
      bands(f, x, 0, z, w, h, d, 0.09, 0.7);
      f.put("box", [x, h + 0.01, z], [w * 0.3, 0.05, d * 0.3], 0x6b5a4a);
    }
    f.put("box", [0.25, 0.012, 0.08], [1.0, 0.012, 0.1], 0xb9ad9c); // Washington St
    for (let i = 0; i < 14; i++) f.put("box", [-0.2 + i * 0.07, 0.02, 0.08], [0.03, 0.004, 0.1], 0xa39889); // its cobbles
    f.put("rbox", [-0.45, 0.14, -0.05], [0.5, 0.28, 0.22], 0xb86a50); // Empire Stores
    bands(f, -0.45, 0, -0.05, 0.5, 0.28, 0.22, 0.09, 0.8);
    for (const dx of [-0.17, 0, 0.17]) f.put("dome", [-0.45 + dx, 0.1, 0.062], [0.08, 0.06, 0.012], 0x6b4a3a, 0, Math.PI / 2, 0); // its arches
    f.put("box", [-0.1, 0.004, 0.72], [0.5, 0.012, 0.12], PAL.sand); // the pebble beach
    // the carousel in its glass pavilion
    f.put("box", [0.45, 0.12, 0.55], [0.38, 0.24, 0.38], 0xd8ecee);
    for (const u of [-0.19, 0.19]) { f.put("box", [0.45 + u, 0.12, 0.55], [0.012, 0.24, 0.38], 0xffffff); f.put("box", [0.45, 0.12, 0.55 + u], [0.38, 0.24, 0.012], 0xffffff); }
    f.put("box", [0.45, 0.245, 0.55], [0.4, 0.014, 0.4], 0xffffff);
    spin(f, [0.45, 0.02, 0.55], "y", 0.7, (g) => {
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 20), 0xefe3cf, [0, 0, 0]));
      g.add(mesh(new THREE.ConeGeometry(0.16, 0.07, 20), PAL.coral, [0, 0.19, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), PAL.cream, [0, 0.09, 0]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = 0.11;
        g.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6), 0xd9a441, [Math.cos(a) * r, 0.08, Math.sin(a) * r]));
        g.add(mesh(new THREE.BoxGeometry(0.045, 0.03, 0.02), [0xffffff, PAL.yellow, PAL.pink, PAL.sea][i % 4], [Math.cos(a) * r, 0.05 + (i % 2) * 0.02, Math.sin(a) * r], [0, -a, 0]));
      }
    });
    // Brooklyn Bridge Park: lawn and a pier reaching into the river
    f.put("rbox", [-0.35, 0.012, 0.5], [0.6, 0.02, 0.5], LAWN);
    for (const [x, z] of [[-0.55, 0.35], [-0.2, 0.68], [-0.6, 0.7], [0.05, 0.3]]) tree(f, x, z, 0.16, 2);
    bench(f, -0.3, 0.45);
    for (const [x, z] of [[0.75, 0.75], [0.1, 0.75], [0.8, 0.0]]) lamp(f, x, z);
    loop(f, 0.5, 0.42, 1.4, 0.15, 0.3);
  }

  // ═════════ Prospect Park ═════════
  {
    const f = at("prospect", 0.1);
    pad(f, 1.7, 1.5, LAWN);
    // Grand Army Plaza's arch at the north end
    const az = -0.6;
    for (const x of [-0.16, 0.16]) f.put("rbox", [x, 0.2, az], [0.14, 0.4, 0.16], GRANITE);
    f.put("rbox", [0, 0.46, az], [0.5, 0.12, 0.17], GRANITE);
    f.put("dome", [0, 0.4, az + 0.086], [0.18, 0.1, 0.012], 0x8f7d6e, 0, Math.PI / 2, 0);
    f.put("box", [0, 0.54, az], [0.3, 0.04, 0.12], PAL.copper);
    for (const x of [-0.08, 0, 0.08]) f.put("sphere", [x, 0.6, az], [0.04, 0.05, 0.04], PAL.copper);
    f.put("cyl", [0, 0.012, az + 0.05], [0.6, 0.02, 0.3], GRANITE);
    // the Long Meadow, the lake, the Boathouse
    f.put("cyl", [0.25, 0.012, 0.35], [0.6, 0.02, 0.44], PAL.water);
    f.put("rbox", [-0.15, 0.08, 0.3], [0.26, 0.16, 0.16], 0xf4ebdd);
    f.put("hip", [-0.15, 0.2, 0.3], [0.3, 0.08, 0.2], 0xc9775a);
    for (const x of [-0.24, -0.15, -0.06]) f.put("win", [x, 0.08, 0.382], [0.05, 0.08, 0.006], 0xffffff);
    f.put("dome", [-0.5, 0.0, -0.15], [0.26, 0.2, 0.26], 0xd9cbb4); // the bandshell
    f.put("ring", [0, 0.012, 0.05], [1.3, 0.012, 1.1], PAL.path, 0, Math.PI / 2, 0);
    const rnd = mulberry(9);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2, r = 0.5 + (i % 3) * 0.1 + rnd() * 0.06;
      const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r * 1.1;
      if (Math.abs(x) > 0.78 || Math.abs(z) > 0.68 || Math.hypot(x - 0.25, z - 0.35) < 0.35 || Math.hypot(x, z - az) < 0.3) continue;
      tree(f, x, z, 0.17 + rnd() * 0.12, i % 5, i % 11 === 0 ? "blossom" : "round");
    }
    // the carousel at the east edge, LeFrak's rink, ball fields on the Parade Ground, rowboats, the Picnic House
    f.put("cyl", [0.62, 0.02, -0.2], [0.2, 0.03, 0.2], 0xefe3cf);
    f.put("cone", [0.62, 0.14, -0.2], [0.22, 0.08, 0.22], PAL.coral);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; f.put("box", [0.62 + Math.cos(a) * 0.07, 0.07, -0.2 + Math.sin(a) * 0.07], [0.03, 0.02, 0.015], [0xffffff, PAL.yellow, PAL.pink][i % 3], -a); f.put("cyl", [0.62 + Math.cos(a) * 0.07, 0.07, -0.2 + Math.sin(a) * 0.07], [0.004, 0.08, 0.004], 0xd9a441); }
    f.put("cyl", [0.55, 0.014, 0.52], [0.26, 0.014, 0.18], 0xe9f1f2);
    f.put("ring", [0.55, 0.02, 0.52], [0.28, 0.02, 0.2], 0xc9c2b8, 0, Math.PI / 2, 0);
    for (const x of [-0.45, -0.2]) f.put("box", [x, 0.016, 0.62], [0.14, 0.004, 0.14], 0xd8b88a, Math.PI / 4);
    for (const [x, z] of [[0.2, 0.3], [0.35, 0.45], [0.1, 0.48]]) f.put("box", [x, 0.03, z], [0.06, 0.02, 0.03], [0xf7c948, 0xdb6a41, 0x58a6a6][Math.round(x * 10) % 3]);
    f.put("rbox", [-0.55, 0.07, 0.05], [0.22, 0.14, 0.14], 0xfbf4e8);
    f.put("hip", [-0.55, 0.18, 0.05], [0.26, 0.07, 0.18], 0x6b5a4a);
    for (const [x, z] of [[-0.45, 0.55], [0.6, -0.3], [0.35, 0.7]]) bench(f, x, z);
    for (const [x, z] of [[-0.3, -0.62], [0.3, -0.62], [0.65, 0.6]]) lamp(f, x, z, 0.16);
    loop(f, 0.62, 0.52, 1.6, 0, 0.05);
  }

  // ═════════ Coney Island ═════════
  {
    const f = at("coney", 0);
    // sand to the water's edge, the boardwalk, the rides behind
    f.put("rbox", [0, 0.004, 0.45], [2.3, 0.025, 0.55], SAND);
    f.put("rbox", [0, 0.012, 0.12], [2.3, 0.028, 0.2], 0xc9a27c);
    for (let x = -1.1; x < 1.15; x += 0.06) f.put("box", [x, 0.028, 0.12], [0.008, 0.004, 0.2], 0xa9805e);
    pad(f, 2.3, 0.9, 0xd6cbbb, 0, -0.45);
    // the Wonder Wheel
    spin(f, [0.45, 0.55, -0.35], "z", 0.25, (g) => {
      const red = 0xd9443a;
      for (const dz of [-0.04, 0.04]) g.add(mesh(new THREE.TorusGeometry(0.42, 0.012, 6, 40), red, [0, 0, dz]));
      g.add(mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 24), 0xfbf4e8, [0, 0, 0]));
      for (let i = 0; i < 12; i++) {
        const s = mesh(new THREE.BoxGeometry(0.84, 0.008, 0.008), 0xfbf4e8, [0, 0, (i % 2) * 0.08 - 0.04]);
        s.rotation.z = (i / 12) * Math.PI;
        g.add(s);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.42 : 0.26;
        g.add(mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), [0xfbf4e8, PAL.sea, PAL.yellow, PAL.pink][i % 4], [Math.cos(a) * r, Math.sin(a) * r, 0]));
      }
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), 0xfbf4e8, [0, 0, 0], [Math.PI / 2, 0, 0]));
    });
    for (const s of [-1, 1]) {
      f.put("box", [0.45 + s * 0.22, 0.28, -0.35 - 0.07], [0.025, 0.6, 0.025], 0xfbf4e8, 0, 0, s * 0.4);
      f.put("box", [0.45 + s * 0.22, 0.28, -0.35 + 0.07], [0.025, 0.6, 0.025], 0xfbf4e8, 0, 0, s * 0.4);
    }
    // the Cyclone: white timber lattice with a coral track rising and falling along it
    for (let i = 0; i < 16; i++) {
      const t = i / 15, x = -1.0 + t * 0.85;
      const h = 0.12 + Math.abs(Math.sin(t * Math.PI * 1.5 + 0.4)) * 0.4;
      for (const dz of [-0.07, 0.07]) f.put("box", [x, h / 2, -0.4 + dz], [0.014, h, 0.014], 0xfbf4e8);
      f.put("box", [x, h * 0.55, -0.4], [0.014, 0.008, 0.14], 0xfbf4e8);
      f.put("box", [x, h, -0.4], [0.07, 0.014, 0.16], PAL.coral);
      if (i % 3 === 0) f.put("box", [x + 0.03, h / 2, -0.47], [0.012, h * 0.95, 0.012], 0xfbf4e8, 0, 0, 0.3);
    }
    f.put("box", [-0.98, 0.06, -0.3], [0.12, 0.12, 0.1], 0xd9443a); // the station
    // the Parachute Jump at the west end
    f.put("cyl", [-0.95, 0.6, 0.0], [0.045, 1.2, 0.045], 0xd9443a);
    f.put("ring", [-0.95, 1.2, 0.0], [0.4, 0.4, 0.4], 0xd9443a, 0, Math.PI / 2, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      f.put("box", [-0.95 + Math.cos(a) * 0.1, 1.2, Math.sin(a) * 0.1], [0.2, 0.01, 0.01], 0xd9443a, -a);
      if (i % 2 === 0) f.put("dome", [-0.95 + Math.cos(a) * 0.19, 1.05, Math.sin(a) * 0.19], [0.07, 0.05, 0.07], [PAL.yellow, PAL.sea, PAL.pink][i / 2]);
    }
    // Nathan's and a swing ride
    f.put("rbox", [0.95, 0.1, -0.4], [0.3, 0.2, 0.24], 0xf2c744);
    f.put("glow", [0.95, 0.24, -0.27], [0.28, 0.06, 0.012], 0x2ec27e);
    f.put("box", [0.95, 0.21, -0.4], [0.32, 0.02, 0.26], 0x2ec27e);
    spin(f, [-0.35, 0.0, -0.78], "y", 1.2, (g) => {
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.5, 8), 0xfbf4e8, [0, 0.25, 0]));
      g.add(mesh(new THREE.ConeGeometry(0.2, 0.08, 16), PAL.sea, [0, 0.5, 0]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 4), 0x555555, [Math.cos(a) * 0.18, 0.37, Math.sin(a) * 0.18], [0.25 * Math.sin(a), 0, -0.25 * Math.cos(a)]));
        g.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.03), [PAL.coral, PAL.yellow][i % 2], [Math.cos(a) * 0.2, 0.27, Math.sin(a) * 0.2]));
      }
    });
    // the beach: umbrellas, towels, a lifeguard chair
    const rnd = mulberry(21);
    for (let i = 0; i < 14; i++) {
      const x = -1.0 + i * 0.155 + rnd() * 0.04, z = 0.32 + rnd() * 0.24;
      f.put("cyl", [x, 0.06, z], [0.008, 0.12, 0.008], 0xffffff);
      f.put("cone", [x, 0.13, z], [0.13, 0.04, 0.13], [PAL.coral, PAL.sea, PAL.yellow, PAL.pink, 0xffffff][i % 5]);
      f.put("box", [x + 0.07, 0.018, z + 0.08], [0.05, 0.004, 0.08], [PAL.lilac, PAL.yellow, PAL.coral][i % 3], rnd() * 0.5);
    }
    f.put("box", [0.3, 0.09, 0.6], [0.05, 0.18, 0.05], 0xffffff);
    f.put("box", [0.3, 0.2, 0.6], [0.09, 0.04, 0.08], 0xffffff);
    // Luna Park's striped spire, the Thunderbolt's loop, Steeplechase Pier out over the water, the Cyclone's sign
    f.put("cyl", [-0.05, 0.3, -0.65], [0.05, 0.6, 0.05], 0xfbf4e8);
    for (let i = 0; i < 4; i++) f.put("ring", [-0.05, 0.12 + i * 0.14, -0.65], [0.07, 0.07, 0.07], [PAL.coral, PAL.sea][i % 2], 0, Math.PI / 2, 0);
    f.put("cone", [-0.05, 0.66, -0.65], [0.1, 0.14, 0.1], PAL.coral);
    f.put("glowsphere", [-0.05, 0.75, -0.65], [0.04, 0.04, 0.04], PAL.yellow);
    f.put("ring", [0.8, 0.26, -0.7], [0.4, 0.4, 0.4], PAL.coral, 0, 0, 0); // the Thunderbolt's vertical loop
    for (const x of [0.6, 1.0]) f.put("box", [x, 0.1, -0.7], [0.012, 0.2, 0.012], 0xfbf4e8);
    f.put("box", [-0.45, 0.02, 0.85], [0.1, 0.02, 0.6], 0xc9a27c); // Steeplechase Pier
    for (const z of [0.7, 0.9, 1.1]) for (const dx of [-0.04, 0.04]) f.put("cyl", [-0.45 + dx, -0.02, z], [0.015, 0.1, 0.015], 0x5a4a3c);
    lamp(f, -0.45, 1.12, 0.14);
    f.put("box", [-0.55, 0.52, -0.4], [0.3, 0.07, 0.012], 0xfbf4e8);
    f.put("glow", [-0.55, 0.52, -0.393], [0.26, 0.04, 0.006], 0xe8443a); // CYCLONE
    for (const [x, z] of [[-0.8, 0.26], [-0.2, 0.26], [0.4, 0.26], [1.0, 0.26]]) lamp(f, x, z, 0.16);
    line(f, [[-0.45, 0.04, 0.6], [-0.45, 0.04, 1.12]], 0.5);
    line(f, [[-1.1, 0.03, 0.12], [-0.4, 0.03, 0.12], [0.4, 0.03, 0.12], [1.1, 0.03, 0.12]], 2.4);
    loop(f, 0.5, 0.3, 1.4, 0.2, -0.3);
  }

  // ═════════ Gantry Plaza & the Pepsi sign (facing Manhattan) ═════════
  {
    // turned so the piers reach west over the river toward Manhattan, the sign facing the water
    const f = at("lic", -Math.PI / 2 + 0.15);
    pad(f, 1.6, 1.6, 0xc9bca9);
    // the sign on its steel frame
    for (const x of [-0.62, -0.2, 0.2, 0.62]) f.put("box", [x, 0.36, -0.1], [0.025, 0.72, 0.025], PAL.ink);
    f.put("box", [0, 0.72, -0.1], [1.3, 0.025, 0.025], PAL.ink);
    f.put("box", [0, 0.26, -0.1], [1.3, 0.03, 0.025], PAL.ink);
    for (const x of [-0.41, 0.41]) f.put("box", [x, 0.49, -0.1], [0.016, 0.46, 0.016], PAL.ink, 0, 0, 0.6); // cross-bracing
    // the sign itself: red neon script and the bottle, drawn once and hung on the frame
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.49), new THREE.MeshBasicMaterial({ map: pepsiSign(), transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
    sign.position.set(...f.at([0, 0.5, -0.09]));
    sign.rotation.y = f.rot;
    scene.add(sign);
    // the two black gantries reaching out over the water
    for (const x of [-0.55, 0.3]) {
      for (const dx of [-0.07, 0.07]) f.put("box", [x + dx, 0.22, 0.3], [0.03, 0.44, 0.03], 0x2f3437);
      f.put("box", [x, 0.42, 0.3], [0.2, 0.03, 0.03], 0x2f3437);
      f.put("box", [x, 0.3, 0.45], [0.16, 0.025, 0.35], 0x2f3437, 0, 0.5, 0);
      f.put("box", [x, 0.01, 0.6], [0.16, 0.02, 0.5], 0xc9a27c); // the pier
    }
    f.put("box", [-0.1, 0.01, 0.7], [0.3, 0.02, 0.36], 0xc9a27c);
    // the glass towers behind
    tower(f, -0.5, -0.55, 0.26, 1.3, 0.26, 0xc9d6d4, true);
    tower(f, 0.55, -0.55, 0.24, 1.0, 0.24, 0xe9dccb);
    tower(f, 0.1, -0.65, 0.2, 0.8, 0.2, 0xd9cbbb);
    for (const x of [-0.55, 0.3]) f.put("glow", [x, 0.46, 0.3], [0.16, 0.025, 0.006], 0xfbf4e8); // "LONG ISLAND" in white letters on the gantries
    // the ferry landing with its blue gangway, the lounge chairs on the pier, a rail to fish from
    f.put("box", [0.72, 0.02, 0.5], [0.12, 0.03, 0.26], 0x2a6fb5);
    f.put("box", [0.72, 0.09, 0.62], [0.1, 0.1, 0.012], 0x2a6fb5);
    for (let i = 0; i < 4; i++) f.put("box", [-0.62 + i * 0.05, 0.03, 0.72], [0.035, 0.012, 0.08], [PAL.coral, PAL.yellow][i % 2], 0, -0.3, 0);
    f.put("box", [0.3, 0.05, 0.84], [0.16, 0.006, 0.006], PAL.ink);
    f.put("rbox", [0.0, 0.012, 0.45], [0.5, 0.02, 0.3], LAWN); // the lawn by the water
    for (const [x, z] of [[-0.7, 0.2], [0.7, 0.2], [-0.2, 0.45]]) bench(f, x, z, Math.PI);
    for (const [x, z] of [[-0.72, 0.0], [0.72, 0.05], [0.0, 0.15]]) lamp(f, x, z);
    for (const [x, z] of [[-0.72, -0.3], [0.72, -0.25], [0.0, -0.1], [0.15, 0.55]]) tree(f, x, z, 0.14, 1);
    loop(f, 0.55, 0.3, 1.3, 0, 0.25);
    line(f, [[-0.55, 0.03, 0.3], [-0.55, 0.03, 0.82]], 0.5);
  }

  // ═════════ Citi Field ═════════
  {
    const f = at("citi", -0.3);
    pad(f, 1.8, 1.6, 0xcfc3b2);
    stadium(f, 0.58, 0.46, 0xb8634b, 0x4a6fa5, 0x3e6db0);
    f.put("cyl", [0, 0.2, 0.56], [0.3, 0.4, 0.3], 0xb8634b); // the Rotunda
    f.put("dome", [0, 0.4, 0.56], [0.3, 0.08, 0.3], 0xd9cbb4);
    for (const a of [-0.3, 0, 0.3]) f.put("dome", [Math.sin(a) * 0.15, 0.22, 0.56 + Math.cos(a) * 0.15], [0.09, 0.1, 0.012], 0xffffff, -a, Math.PI / 2, 0);
    f.put("glowsphere", [0.02, 0.26, -0.5], [0.14, 0.14, 0.14], 0xe8443a); // the Home Run Apple
    f.put("box", [0.02, 0.33, -0.5], [0.02, 0.05, 0.02], 0x3b7a3e);
    // the Mets–Willets Point platform on its stilts, with a canopy and stairs down to the gate
    f.put("box", [0.0, 0.2, 0.75], [1.1, 0.025, 0.14], 0xcfc3b2);
    for (let i = 0; i < 6; i++) f.put("cyl", [-0.5 + i * 0.2, 0.1, 0.75], [0.025, 0.2, 0.025], 0x8a8580);
    f.put("box", [0.0, 0.3, 0.75], [1.0, 0.012, 0.12], 0x5f6a74);
    for (const x of [-0.45, 0.45]) f.put("box", [x, 0.26, 0.75], [0.012, 0.12, 0.1], 0x5f6a74);
    f.put("box", [-0.2, 0.1, 0.66], [0.06, 0.012, 0.22], 0xcfc3b2, 0, 0.9, 0); // the stairs
    f.put("glow", [0.0, 0.33, 0.82], [0.18, 0.03, 0.008], 0xb933ad); // the 7's purple
    // the pennant flags along the top of the stands
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; if (i > 2 && i < 6) continue; f.put("cyl", [Math.cos(a) * 0.6, 0.38, Math.sin(a) * 0.48], [0.006, 0.12, 0.006], 0xfbf4e8); f.put("box", [Math.cos(a) * 0.6 + 0.02, 0.42, Math.sin(a) * 0.48], [0.04, 0.025, 0.004], [0x3e6db0, PAL.coral][i % 2]); }
    for (const [x, z] of [[-0.8, 0.6], [0.8, 0.6], [-0.8, -0.6], [0.8, -0.6]]) tree(f, x, z, 0.13, 3);
    for (const [x, z] of [[-0.5, 0.7], [0.5, 0.7]]) lamp(f, x, z);
    loop(f, 0.76, 0.64, 1.5);
  }

  // ═════════ Unisphere ═════════
  {
    const f = at("unisphere", 0.2);
    pad(f, 1.7, 1.7, LAWN);
    f.put("cyl", [0, 0.012, 0], [1.2, 0.024, 1.2], GRANITE);
    f.put("cyl", [0, 0.02, 0], [1.08, 0.02, 1.08], PAL.water);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      f.put("capsule", [Math.cos(a) * 0.48, 0.09, Math.sin(a) * 0.48], [0.016, 0.1, 0.016], 0xf6fbfa);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      f.put("cyl", [Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1], [0.025, 0.32, 0.025], PAL.steel, 0, Math.sin(a) * 0.35, -Math.cos(a) * 0.35);
    }
    spin(f, [0, 0.6, 0], "y", 0.12, (g) => {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 12), new THREE.MeshStandardMaterial({ color: PAL.steel, wireframe: true })));
      for (const [rx, rz, r] of [[0.4, 0, 0.42], [-0.3, 0.6, 0.46], [0.2, -0.9, 0.5]]) g.add(mesh(new THREE.TorusGeometry(r, 0.008, 6, 48), 0xdadedf, [0, 0, 0], [rx + Math.PI / 2, rz, 0]));
      // continents as a few clay patches
      for (const [a, b, s] of [[0.3, 0.6, 0.12], [-1.4, 0.4, 0.1], [2.2, -0.3, 0.14], [-2.6, -0.5, 0.09], [1.2, -0.9, 0.08]]) {
        const p = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(0.33);
        const m = mesh(new THREE.IcosahedronGeometry(s, 1), 0xc8ccd0, [p.x, p.y, p.z]);
        m.scale.set(1, 0.3, 1);
        m.lookAt(0, 0, 0);
        m.rotateX(Math.PI / 2);
        g.add(m);
      }
    });
    // the New York State Pavilion's saucer towers
    for (const [x, z, h] of [[0.6, -0.55, 0.75], [0.72, -0.4, 0.95], [0.5, -0.38, 0.6]]) {
      f.put("cyl", [x, h / 2, z], [0.04, h, 0.04], 0xcfc3b3);
      f.put("cyl", [x, h, z], [0.16, 0.035, 0.16], 0xd9cbb4);
      f.put("cyl", [x, h + 0.03, z], [0.12, 0.03, 0.12], 0xc7b9a6);
    }
    f.put("ring", [0.62, 0.3, -0.45], [0.36, 0.4, 0.36], 0xc9775a, 0, Math.PI / 2, 0);
    // the Hall of Science's two white rockets, the Queens Museum, the Rocket Thrower on his plinth
    for (const [x, z, h] of [[-0.62, -0.5, 0.7], [-0.5, -0.6, 0.5]]) {
      f.put("cyl", [x, h / 2, z], [0.05, h, 0.05], 0xfbfbf7);
      f.put("cone", [x, h + 0.06, z], [0.05, 0.12, 0.05], PAL.coral);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; f.put("box", [x + Math.cos(a) * 0.035, 0.05, z + Math.sin(a) * 0.035], [0.02, 0.1, 0.006], 0xfbfbf7, -a); }
    }
    f.put("rbox", [-0.6, 0.09, 0.4], [0.4, 0.18, 0.26], 0xf1ece4); // the Queens Museum
    f.put("win", [-0.6, 0.09, 0.532], [0.34, 0.1, 0.006], 0xffffff);
    f.put("box", [-0.6, 0.185, 0.4], [0.42, 0.012, 0.28], 0x8fb3ad);
    f.put("cyl", [0.0, 0.08, 0.7], [0.08, 0.16, 0.08], 0xd9cbb4); // the Rocket Thrower
    f.put("capsule", [0.0, 0.24, 0.7], [0.05, 0.07, 0.045], 0x8a6a4e, 0, 0, 0.3);
    f.put("sphere", [0.0, 0.32, 0.7], [0.04, 0.04, 0.04], 0x8a6a4e);
    f.put("cyl", [0.05, 0.34, 0.7], [0.012, 0.14, 0.012], 0x8a6a4e, 0, 0, -0.9);
    f.put("ring", [0.12, 0.4, 0.7], [0.06, 0.06, 0.06], 0xd9a441, 0, 0, 0.4);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const x = Math.cos(a) * 0.76, z = Math.sin(a) * 0.76;
      if (Math.hypot(x - 0.6, z + 0.45) < 0.35 || Math.hypot(x + 0.6, z + 0.5) < 0.3 || Math.hypot(x + 0.6, z - 0.4) < 0.3) continue;
      tree(f, x, z, 0.15, i % 5);
    }
    loop(f, 0.64, 0.64, 1.6);
  }

  // ═════════ Yankee Stadium ═════════
  {
    const f = at("yankee", 0.25);
    pad(f, 1.8, 1.6, 0xcfc3b2);
    stadium(f, 0.6, 0.48, 0xe8e2d8, 0xfbfbf7, 0x2b4c8c);
    for (let i = 0; i < 22; i++) {
      // the frieze: little white arches along the top
      const a = (i / 22) * Math.PI * 2;
      if (i > 3 && i < 8) continue;
      f.put("dome", [Math.cos(a) * 0.6, 0.33, Math.sin(a) * 0.48], [0.06, 0.05, 0.012], 0xfbfbf7, -a + Math.PI / 2, Math.PI / 2, 0);
    }
    f.put("cyl", [0.0, 0.3, 0.72], [0.035, 0.6, 0.035], 0xd9b78a); // the giant bat
    f.put("cyl", [0.0, 0.58, 0.72], [0.05, 0.06, 0.05], 0xd9b78a);
    f.put("glow", [0, 0.36, 0.56], [0.3, 0.06, 0.012], 0xfbfbf7);
    // the 161 St–Yankee Stadium elevated platform right outside, the Macombs Dam ball fields across the way
    f.put("box", [0.75, 0.22, 0.1], [0.14, 0.025, 1.0], 0xcfc3b2);
    for (let i = 0; i < 5; i++) f.put("cyl", [0.75, 0.11, -0.3 + i * 0.2], [0.025, 0.22, 0.025], 0x8a8580);
    f.put("box", [0.75, 0.32, 0.1], [0.12, 0.012, 0.9], 0x5f6a74);
    f.put("box", [0.66, 0.11, 0.55], [0.22, 0.012, 0.06], 0xcfc3b2, 0, 0, -0.9); // the stairs
    for (const [c, z] of [[0x00933c, -0.25], [0xff6319, 0.45]] as const) f.put("glow", [0.68, 0.35, z], [0.008, 0.03, 0.14], c); // the 4 and the B/D
    for (const [x, z] of [[-0.75, 0.55], [-0.75, -0.5]]) { f.put("cyl", [x, 0.012, z], [0.3, 0.02, 0.3], 0x9cc27a); f.put("box", [x, 0.024, z], [0.12, 0.004, 0.12], 0xd8b88a, Math.PI / 4); }
    f.put("box", [0, 0.01, 0.78], [1.8, 0.008, 0.08], 0xd4c6b2); // the Grand Concourse
    for (const [x, z] of [[-0.8, 0.0], [0.82, -0.55]]) tree(f, x, z, 0.14, 2);
    for (const [x, z] of [[-0.45, 0.7], [0.45, 0.7]]) lamp(f, x, z);
    loop(f, 0.78, 0.66, 1.5);
  }

  // ═════════ Bronx Zoo ═════════
  {
    const f = at("zoo", 0.1);
    pad(f, 1.6, 1.5, LAWN);
    // the gate
    for (const x of [-0.18, 0.18]) f.put("rbox", [x, 0.14, 0.6], [0.08, 0.28, 0.08], 0xd9cbb4);
    f.put("box", [0, 0.3, 0.6], [0.5, 0.06, 0.08], 0x2f5a46);
    f.put("glow", [0, 0.3, 0.645], [0.3, 0.035, 0.008], 0xf7c948);
    // an elephant: a round-backed body on four stout legs, a big domed head with ears that hang like flags,
    // a trunk that comes down in three bends and curls in at the tip, small tusks, a tail
    const E = 0x9a9aa0, EAR = 0xb0a8ae, ex = -0.4, ez = -0.1;
    f.put("rbox", [ex - 0.02, 0.15, ez], [0.3, 0.19, 0.18], E);
    f.put("sphere", [ex - 0.02, 0.21, ez], [0.27, 0.13, 0.17], E); // the rounded back
    for (const [dx, dz] of [[-0.1, -0.055], [0.08, -0.055], [-0.1, 0.055], [0.08, 0.055]]) f.put("cyl", [ex + dx, 0.05, ez + dz], [0.055, 0.1, 0.055], E);
    f.put("sphere", [ex + 0.17, 0.21, ez], [0.17, 0.16, 0.15], E); // the head
    for (const s of [-1, 1]) {
      f.put("cyl", [ex + 0.15, 0.19, ez + s * 0.085], [0.13, 0.012, 0.11], EAR, 0, Math.PI / 2, s * 0.2); // an ear
      f.put("sphere", [ex + 0.24, 0.24, ez + s * 0.05], [0.016, 0.016, 0.016], 0x2a2524); // an eye
      f.put("cone", [ex + 0.26, 0.15, ez + s * 0.035], [0.022, 0.08, 0.022], 0xfbf4e8, 0, 0, -1.3); // a tusk
    }
    // the trunk: three cylinders between four points, with a ball at each bend
    const TR: [number, number][] = [[ex + 0.25, 0.18], [ex + 0.31, 0.11], [ex + 0.32, 0.045], [ex + 0.28, 0.012]];
    for (let i = 0; i < 3; i++) {
      const [x0, y0] = TR[i], [x1, y1] = TR[i + 1], len = Math.hypot(x1 - x0, y1 - y0), r = 0.046 - i * 0.009;
      f.put("cyl", [(x0 + x1) / 2, (y0 + y1) / 2, ez], [r, len, r], E, 0, 0, Math.atan2(-(x1 - x0), y1 - y0));
      if (i) f.put("sphere", [x0, y0, ez], [r + 0.004, r + 0.004, r + 0.004], E);
    }
    f.put("cyl", [ex - 0.18, 0.13, ez], [0.012, 0.1, 0.012], E, 0, 0, 0.35); // the tail
    // the rest of the residents, each built to read at a glance from the gate side (+z) and from above
    /** a point `a` ahead and `b` to the side of (x, z) for an animal turned by `rot` */
    const fwd = (x: number, z: number, rot: number, a: number, b: number): [number, number] => [x + a * Math.cos(rot) + b * Math.sin(rot), z - a * Math.sin(rot) + b * Math.cos(rot)];
    // a giraffe: tall legs, a long neck leaning forward, ossicones, ears, a tail, spots down both sides and up the neck
    // it stands outside the monorail loop in the north-west corner, looking in at the rest of the zoo (inside, its neck ran
    // through the beam; the north-east corner is under the Botanical Garden's flower beds)
    const G = 0xe3b85c, SPOT = 0x9a6a32, gx = -0.62, gz = -0.62, gd = 1; // gd: which way along x it faces
    f.put("rbox", [gx, 0.2, gz], [0.18, 0.1, 0.1], G);
    for (const [dx, dz] of [[-0.06, -0.03], [0.06, -0.03], [-0.06, 0.03], [0.06, 0.03]]) f.put("cyl", [gx + gd * dx, 0.08, gz + dz], [0.022, 0.16, 0.022], G);
    f.put("cyl", [gx + gd * 0.1, 0.36, gz], [0.045, 0.3, 0.045], G, 0, 0, -0.35 * gd);
    f.put("rbox", [gx + gd * 0.18, 0.5, gz], [0.09, 0.05, 0.05], G);
    f.put("box", [gx + gd * 0.225, 0.49, gz], [0.02, 0.03, 0.04], 0x6b4a2a); // the muzzle
    for (const s of [-1, 1]) {
      f.put("cyl", [gx + gd * 0.16, 0.55, gz + s * 0.02], [0.008, 0.04, 0.008], 0x8a5a2b); // an ossicone
      f.put("sphere", [gx + gd * 0.15, 0.52, gz + s * 0.035], [0.025, 0.015, 0.012], G); // an ear
      for (const [dx, dy] of [[-0.06, 0.22], [-0.01, 0.18], [0.04, 0.23], [0.06, 0.18]]) f.put("box", [gx + gd * dx, dy, gz + s * 0.051], [0.03, 0.03, 0.006], SPOT, 0, 0, 0.3 * s);
    }
    for (const [dx, dy] of [[0.05, 0.27], [0.09, 0.34], [0.12, 0.42]]) for (const s of [-1, 1]) f.put("box", [gx + gd * dx, dy, gz + s * 0.023], [0.022, 0.025, 0.006], SPOT); // up the neck
    f.put("cyl", [gx - gd * 0.1, 0.17, gz], [0.008, 0.09, 0.008], G, 0, 0, 0.35 * gd); // the tail
    f.put("sphere", [gx - gd * 0.115, 0.125, gz], [0.018, 0.025, 0.018], 0x5a3a1e); // its tuft
    // flamingos: each on one leg, the neck in an S, a black-tipped beak turned down
    for (const [x, z, r] of [[0.45, 0.25, 0.2], [0.55, 0.32, -0.6], [0.38, 0.36, 1.1]]) {
      const c = Math.cos(r), sn = Math.sin(r);
      f.put("cyl", [x, 0.08, z], [0.006, 0.16, 0.006], 0xf2a1a1);
      f.put("sphere", [x, 0.17, z], [0.065, 0.04, 0.05], 0xf59ab0, r);
      f.put("cyl", [x + 0.03 * c, 0.21, z - 0.03 * sn], [0.012, 0.07, 0.012], 0xf59ab0, r, 0, -0.55); // neck, up and forward
      f.put("cyl", [x + 0.045 * c, 0.265, z - 0.045 * sn], [0.012, 0.06, 0.012], 0xf59ab0, r, 0, 0.25); // then back a little
      f.put("sphere", [x + 0.04 * c, 0.295, z - 0.04 * sn], [0.024, 0.02, 0.02], 0xf59ab0);
      f.put("cone", [x + 0.055 * c, 0.28, z - 0.055 * sn], [0.012, 0.03, 0.012], 0x2a2524, r, 0, 2.5); // the beak, hooked down
    }
    // the sea lion pool: a sea lion up on its rock balancing a ball, another in the water
    f.put("cyl", [-0.35, 0.012, 0.35], [0.4, 0.024, 0.32], PAL.water);
    f.put("cyl", [-0.45, 0.035, 0.42], [0.09, 0.05, 0.08], 0x8f8172); // the rock
    f.put("capsule", [-0.44, 0.08, 0.41], [0.045, 0.06, 0.045], 0x4a4a52, 0, -0.5, 0); // sitting up
    f.put("sphere", [-0.43, 0.135, 0.4], [0.035, 0.03, 0.035], 0x4a4a52);
    f.put("sphere", [-0.42, 0.165, 0.39], [0.03, 0.03, 0.03], PAL.coral); // the ball on its nose
    for (const s of [-1, 1]) f.put("box", [-0.44 + s * 0.03, 0.05, 0.43], [0.02, 0.006, 0.03], 0x4a4a52); // flippers
    f.put("capsule", [-0.28, 0.03, 0.33], [0.045, 0.05, 0.045], 0x4a4a52, 0.4, 0, Math.PI / 2); // one swimming
    f.put("sphere", [-0.22, 0.045, 0.31], [0.03, 0.03, 0.03], 0x4a4a52);
    /** a four-legged body with a head, two ears and a tail, turned by `rot` */
    const animal = (x: number, z: number, body: number, len: number, h: number, c: number, rot = 0, head = true) => {
      f.put("rbox", [x, h, z], [len, body, body * 0.8], c, rot);
      for (const [a, b] of [[-len * 0.35, -body * 0.25], [len * 0.35, -body * 0.25], [-len * 0.35, body * 0.25], [len * 0.35, body * 0.25]]) {
        const [lx, lz] = fwd(x, z, rot, a, b);
        f.put("cyl", [lx, h / 2, lz], [body * 0.18, h, body * 0.18], c);
      }
      if (head) {
        const [hx, hz] = fwd(x, z, rot, len * 0.55, 0);
        f.put("sphere", [hx, h + body * 0.35, hz], [body * 0.7, body * 0.65, body * 0.6], c);
        for (const s of [-1, 1]) {
          const [ex, ez] = fwd(x, z, rot, len * 0.5, s * body * 0.3);
          f.put("sphere", [ex, h + body * 0.68, ez], [body * 0.2, body * 0.24, body * 0.1], c, rot);
        }
      }
      const [tx, tz] = fwd(x, z, rot, -len * 0.55, 0);
      f.put("cyl", [tx, h - body * 0.15, tz], [body * 0.08, body * 0.6, body * 0.08], c, rot, 0, 0.6);
    };
    // the zebra: stripes that wrap the body, a stiff mane
    const Z = 0xf4f1ec, zr = 0.3, zx = -0.1, zz = -0.6;
    animal(zx, zz, 0.1, 0.2, 0.1, Z, zr);
    for (let i = 0; i < 4; i++) { const [sx, sz] = fwd(zx, zz, zr, -0.065 + i * 0.045, 0); f.put("box", [sx, 0.105, sz], [0.013, 0.095, 0.086], 0x2a2524, zr); }
    { const [mx, mz] = fwd(zx, zz, zr, 0.07, 0); f.put("box", [mx, 0.165, mz], [0.09, 0.025, 0.012], 0x2a2524, zr); }
    // the tiger: wrapping stripes, a white muzzle, a long tail
    const T = 0xe08a3c, tr = -0.4, tx = 0.55, tz = -0.1;
    animal(tx, tz, 0.11, 0.22, 0.1, T, tr);
    for (let i = 0; i < 5; i++) { const [sx, sz] = fwd(tx, tz, tr, -0.08 + i * 0.038, 0); f.put("box", [sx, 0.105, sz], [0.012, 0.1, 0.094], 0x2a2524, tr); }
    { const [mx, mz] = fwd(tx, tz, tr, 0.155, 0); f.put("sphere", [mx, 0.125, mz], [0.045, 0.035, 0.04], 0xfbf4e8); } // the muzzle
    // the gorilla, sitting back on its haunches, knuckles on the ground, a heavy brow over a lighter face
    const GO = 0x3b3a42;
    f.put("capsule", [-0.65, 0.09, -0.35], [0.14, 0.1, 0.12], GO);
    f.put("sphere", [-0.65, 0.2, -0.35], [0.1, 0.09, 0.09], GO);
    f.put("sphere", [-0.65, 0.19, -0.3], [0.06, 0.05, 0.04], 0x6b6b70); // the face
    f.put("box", [-0.65, 0.215, -0.295], [0.07, 0.014, 0.02], GO); // the brow
    for (const s of [-1, 1]) {
      f.put("cyl", [-0.65 + s * 0.075, 0.085, -0.3], [0.04, 0.17, 0.04], GO, 0, 0.35, 0); // an arm, planted ahead
      f.put("sphere", [-0.65 + s * 0.075, 0.015, -0.265], [0.045, 0.03, 0.04], GO); // its knuckles
    }
    // the camel stands side-on to the gate (end-on it read as a person), with a hump and a long neck leaning forward
    const C = 0xd9b36b, cr = 0.4, cx = 0.1, cz = 0.1, cc = Math.cos(cr), cs = Math.sin(cr);
    animal(cx, cz, 0.1, 0.22, 0.11, C, cr, false);
    f.put("sphere", [cx - 0.02 * cc, 0.19, cz + 0.02 * cs], [0.08, 0.07, 0.08], C); // the hump
    f.put("cyl", [cx + 0.125 * cc, 0.22, cz - 0.125 * cs], [0.035, 0.16, 0.035], C, cr, 0, -0.45); // the neck
    f.put("rbox", [cx + 0.17 * cc, 0.3, cz - 0.17 * cs], [0.075, 0.04, 0.04], C, cr); // the head
    // penguins by their pool: black backs, white fronts, orange beaks and feet
    for (let i = 0; i < 5; i++) {
      const x = -0.2 + i * 0.06, z = 0.45;
      f.put("capsule", [x, 0.04, z], [0.035, 0.05, 0.03], 0x2a2524);
      f.put("box", [x, 0.04, z + 0.014], [0.02, 0.04, 0.006], 0xffffff);
      f.put("cone", [x, 0.062, z + 0.02], [0.01, 0.016, 0.01], 0xf7a540, 0, Math.PI / 2, 0); // the beak
      for (const s of [-1, 1]) f.put("box", [x + s * 0.01, 0.003, z + 0.012], [0.01, 0.005, 0.02], 0xf7a540); // feet
    }
    // low fences round the habitats
    for (const [cx, cz, r] of [[-0.1, -0.6, 0.2], [0.55, -0.1, 0.2], [-0.65, -0.35, 0.16], [0.1, 0.1, 0.2]])
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; f.put("box", [cx + Math.cos(a) * r, 0.03, cz + Math.sin(a) * r], [0.008, 0.06, 0.008], 0xfbf4e8); }
    // the Bug Carousel, and the Wild Asia monorail on its stilts
    spin(f, [0.45, 0.0, 0.4], "y", 0.8, (g) => {
      g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 16), 0xefe3cf, [0, 0, 0]));
      g.add(mesh(new THREE.ConeGeometry(0.11, 0.05, 16), 0x8db86f, [0, 0.13, 0]));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), [0xf7c948, 0xdb6a41, 0x2f3437][i % 3], [Math.cos(a) * 0.07, 0.05, Math.sin(a) * 0.07])); }
    });
    // the Wild Asia Monorail: a concrete beam looping over the habitats on stilts, high enough to clear the
    // elephant, with a three-car train riding the back stretch (a bare hoop read as a mystery ring)
    const MR = 0xb9b2a6, mx = 0.0, mz = -0.25, ma = 0.45, mb = 0.3, MY = 0.34, N = 28;
    const onTrack = (a: number): [number, number] => [mx + Math.cos(a) * ma, mz + Math.sin(a) * mb];
    for (let i = 0; i < N; i++) {
      const [x0, z0] = onTrack((i / N) * Math.PI * 2), [x1, z1] = onTrack(((i + 1) / N) * Math.PI * 2);
      f.put("box", [(x0 + x1) / 2, MY, (z0 + z1) / 2], [Math.hypot(x1 - x0, z1 - z0) * 1.08, 0.03, 0.04], MR, Math.atan2(-(z1 - z0), x1 - x0));
    }
    for (let i = 0; i < 8; i++) {
      const [x, z] = onTrack((i / 8) * Math.PI * 2 + 0.2);
      f.put("cyl", [x, MY / 2, z], [0.02, MY, 0.02], MR);
      f.put("box", [x, MY - 0.025, z], [0.06, 0.012, 0.06], MR); // the cap the beam sits on
    }
    for (let k = -1; k <= 1; k++) {
      const a = -Math.PI / 2 + k * 0.19, [x, z] = onTrack(a), ry = Math.atan2(Math.cos(a) * mb, -Math.sin(a) * ma);
      f.put("rbox", [x, MY + 0.045, z], [0.11, 0.055, 0.06], 0xfbf4e8, ry); // a car
      f.put("box", [x, MY + 0.052, z], [0.09, 0.022, 0.064], 0x3e7c8c, ry); // its band of windows
      f.put("box", [x, MY + 0.075, z], [0.1, 0.008, 0.05], 0x3e7c8c, ry); // the roof stripe
    }
    for (const [x, z] of [[-0.3, -0.73], [0.45, -0.68], [-0.7, 0.6], [0.7, 0.6], [0.0, -0.65], [-0.7, 0.0], [0.3, -0.45], [-0.35, 0.25]]) tree(f, x, z, 0.16, Math.abs(Math.round(x * 3 + 7)));
    bench(f, 0.0, 0.42);
    lamp(f, -0.35, 0.62);
    lamp(f, 0.35, 0.62);
    loop(f, 0.58, 0.48, 1.5);
  }

  // ═════════ NY Botanical Garden ═════════
  {
    const f = at("garden", -0.15);
    pad(f, 1.6, 1.5, LAWN);
    // the Haupt Conservatory: a glass dome and two glass wings in white iron
    const GL = 0xc9e6e2;
    f.put("cyl", [0, 0.12, -0.3], [0.5, 0.24, 0.5], GL);
    f.put("dome", [0, 0.24, -0.3], [0.52, 0.36, 0.52], GL);
    f.put("cyl", [0, 0.6, -0.3], [0.08, 0.06, 0.08], 0xffffff);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      f.put("box", [Math.cos(a) * 0.25, 0.12, -0.3 + Math.sin(a) * 0.25], [0.012, 0.24, 0.012], 0xffffff);
    }
    f.put("ring", [0, 0.24, -0.3], [0.52, 0.52, 0.52], 0xffffff, 0, Math.PI / 2, 0);
    for (const s of [-1, 1]) {
      f.put("rbox", [s * 0.55, 0.1, -0.3], [0.56, 0.2, 0.26], GL);
      f.put("box", [s * 0.55, 0.21, -0.3], [0.58, 0.012, 0.28], 0xffffff);
      f.put("dome", [s * 0.55, 0.21, -0.3], [0.26, 0.1, 0.56], GL, Math.PI / 2);
      for (let i = 0; i < 5; i++) f.put("box", [s * (0.3 + i * 0.12), 0.1, -0.3 + 0.132], [0.01, 0.2, 0.008], 0xffffff);
    }
    // flower beds in rows, and the cherry allée
    const COL = [PAL.pink, PAL.yellow, PAL.coral, PAL.lilac, 0xffffff];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 7; i++) {
        const x = -0.45 + i * 0.15, z = 0.12 + r * 0.16;
        f.put("box", [x, 0.012, z], [0.12, 0.02, 0.1], 0x8a6a4e);
        f.put("leaf", [x, 0.04, z], [0.11, 0.05, 0.09], COL[(i + r) % 5]);
      }
    for (const x of [-0.72, 0.72]) for (let i = 0; i < 4; i++) tree(f, x, -0.55 + i * 0.35, 0.14, 0, "blossom");
    f.put("box", [0, 0.014, 0.35], [0.06, 0.006, 0.7], PAL.path);
    f.put("box", [0, 0.014, 0.35], [1.3, 0.006, 0.06], PAL.path);
    // the Bronx River cutting through, with its little waterfall; the old-growth forest beside it
    f.put("box", [0.55, 0.01, -0.1], [0.12, 0.012, 1.2], PAL.water, 0.15);
    f.put("box", [0.5, 0.03, -0.45], [0.12, 0.03, 0.03], 0xf6fbfa, 0.15);
    for (let i = 0; i < 7; i++) tree(f, 0.38 + (i % 2) * 0.28, -0.7 + i * 0.1, 0.17, i % 5, i % 3 ? "round" : "pine");
    // the rock garden, the lily pond, the stone library with its dome
    for (const [x, z, sz] of [[-0.5, 0.55, 0.08], [-0.42, 0.62, 0.06], [-0.56, 0.64, 0.05]]) f.put("ico", [x, sz / 2, z], [sz * 1.4, sz, sz * 1.2], 0x9a9088);
    f.put("cyl", [0.42, 0.012, 0.55], [0.26, 0.02, 0.2], PAL.water);
    for (let i = 0; i < 5; i++) f.put("cyl", [0.42 + Math.cos(i * 1.3) * 0.08, 0.025, 0.55 + Math.sin(i * 1.3) * 0.06], [0.03, 0.006, 0.03], i % 2 ? PAL.pink : 0x8db86f);
    f.put("rbox", [-0.45, 0.1, -0.68], [0.34, 0.2, 0.16], 0xd9cbb4);
    f.put("dome", [-0.45, 0.2, -0.68], [0.16, 0.12, 0.16], PAL.copper);
    for (const dx of [-0.1, 0, 0.1]) f.put("win", [-0.45 + dx, 0.1, -0.598], [0.05, 0.1, 0.006], 0xffffff);
    // the garden tram
    f.put("rbox", [-0.2, 0.04, 0.35], [0.16, 0.06, 0.06], 0x2f5a46);
    f.put("box", [-0.2, 0.08, 0.35], [0.17, 0.012, 0.07], 0xfbf4e8);
    for (const [x, z] of [[-0.4, 0.68], [0.4, 0.68]]) bench(f, x, z);
    lamp(f, 0.0, 0.7, 0.16);
    loop(f, 0.6, 0.5, 1.3, 0, 0.1);
  }

  // ═════════ Staten Island Ferry ═════════
  {
    // the slips point north-east across the harbor toward Manhattan
    const f = at("stgeorge", 2.6);
    pad(f, 1.6, 1.5, 0xcfc3b2);
    // the terminal on the water, with its slips
    f.put("rbox", [0, 0.15, -0.1], [1.0, 0.3, 0.5], 0xeef3f1);
    f.put("box", [0, 0.31, -0.1], [1.04, 0.03, 0.54], PAL.coral);
    f.put("rbox", [0, 0.38, -0.1], [0.6, 0.12, 0.3], 0xeef3f1);
    f.put("win", [0, 0.16, 0.152], [0.9, 0.16, 0.006], 0xffffff);
    f.put("glow", [0, 0.4, 0.062], [0.4, 0.05, 0.01], 0xf28a2e);
    for (const x of [-0.42, 0.0, 0.42]) {
      f.put("box", [x, 0.01, 0.45], [0.1, 0.02, 0.6], 0xc9a27c);
      for (const z of [0.3, 0.5, 0.7]) f.put("cyl", [x, 0.0, z], [0.03, 0.14, 0.03], 0x5a4a3c);
    }
    // a ferry at the slip
    f.put("rbox", [-0.21, 0.05, 0.5], [0.26, 0.1, 0.5], 0xf28a2e);
    f.put("rbox", [-0.21, 0.13, 0.5], [0.22, 0.08, 0.42], 0xfbf4e8);
    f.put("rbox", [-0.21, 0.2, 0.5], [0.18, 0.06, 0.3], 0xf28a2e);
    for (let i = 0; i < 6; i++) f.put("win", [-0.21 + 0.11, 0.13, 0.3 + i * 0.075], [0.006, 0.035, 0.05], 0xffffff);
    // St. George's hill: Victorian houses with coral roofs, trees
    for (let i = 0; i < 7; i++) {
      const x = -0.7 + (i % 4) * 0.42 + (i > 3 ? 0.2 : 0), z = -0.52 - Math.floor(i / 4) * 0.2;
      f.put("rbox", [x, 0.08, z], [0.14, 0.16, 0.14], [0xf4ebdd, 0xf2e2cc, 0xe8d8c4][i % 3]);
      f.put("hip", [x, 0.2, z], [0.16, 0.08, 0.16], [PAL.coral, 0xa34e34, 0x6f7fb5][i % 3]);
      f.put("win", [x, 0.08, z + 0.072], [0.05, 0.06, 0.006], 0xffffff);
    }
    // Postcards, the 9/11 memorial: two tall white wings on the waterfront
    for (const side of [-1, 1]) f.put("box", [0.62 + side * 0.07, 0.2, 0.32], [0.035, 0.4, 0.12], 0xfbfbf7, side * 0.5, 0, side * -0.25);
    // the ballpark by the water, the bus loop, the clock tower
    f.put("cyl", [-0.62, 0.06, 0.2], [0.42, 0.12, 0.34], 0xd9cbb4);
    f.put("cyl", [-0.62, 0.1, 0.2], [0.3, 0.1, 0.24], 0x8db86f);
    f.put("box", [-0.62, 0.11, 0.12], [0.1, 0.004, 0.08], 0xd8b88a, Math.PI / 4);
    for (const x of [-0.78, -0.46]) { f.put("cyl", [x, 0.22, 0.05], [0.014, 0.44, 0.014], PAL.steel); f.put("glow", [x, 0.45, 0.05], [0.1, 0.04, 0.02], 0xfff4cc); }
    f.put("ring", [0.1, 0.012, -0.05], [0.5, 0.012, 0.3], 0xcfc3b2, 0, Math.PI / 2, 0); // the bus loop
    for (let i = 0; i < 3; i++) f.put("rbox", [-0.15 + i * 0.16, 0.035, -0.2], [0.13, 0.06, 0.05], [0x2a6fb5, 0xfbf4e8, 0x2a6fb5][i]); // buses waiting
    f.put("box", [0.42, 0.25, -0.3], [0.06, 0.5, 0.06], 0xd9cbb4); // the clock tower
    f.put("cyl", [0.42, 0.44, -0.265], [0.05, 0.01, 0.05], 0xfff8f4, 0, Math.PI / 2, 0);
    f.put("hip", [0.42, 0.53, -0.3], [0.08, 0.06, 0.08], PAL.coral);
    for (let i = 0; i < 5; i++) {
      const x = -0.75 + i * 0.36, z = -0.68;
      f.put("rbox", [x, 0.08, z], [0.14, 0.16, 0.14], [0xf4ebdd, 0xf2e2cc, 0xe8d8c4][i % 3]);
      f.put("hip", [x, 0.2, z], [0.16, 0.08, 0.16], [0x6f7fb5, PAL.coral, 0xa34e34][i % 3]);
    }
    for (const [x, z] of [[-0.72, -0.2], [0.72, -0.25], [0.68, 0.1], [-0.35, 0.4], [0.25, -0.45]]) tree(f, x, z, 0.14, 1);
    for (const [x, z] of [[-0.6, 0.3], [0.6, 0.55], [0.0, -0.4]]) lamp(f, x, z);
    loop(f, 0.5, 0.3, 1.2, 0, 0.1);
    line(f, [[0, 0.03, 0.2], [0, 0.03, 0.72]], 0.6);
  }

  // ═════════ Verrazzano-Narrows Bridge ═════════
  {
    const st = isl("staten"), bk = isl("brooklyn");
    const anchor = islandAt(bk, -2.5, 1.5);
    const A = edgeToward(st, anchor, 0.1), B = edgeToward(bk, A, 0.1);
    suspension(kit, new THREE.Vector3(A[0], TOP + 0.12, A[1]), new THREE.Vector3(B[0], TOP + 0.12, B[1]), {
      towerH: 1.5, towerW: 0.3, towerD: 0.08, towerColor: 0x8f9aa6, arch: 0.12, deckW: 0.3, deckColor: 0xa9a39a, cable: 0x5f6a74, twoDeck: true,
    });
    // Fort Wadsworth under the Staten Island end
    const f = at("verrazzano", 0.3);
    f.put("oct", [-0.2, 0.05, 0.1], [0.48, 0.1, 0.48], 0xc7b9a6);
    f.put("oct", [-0.2, 0.13, 0.1], [0.36, 0.06, 0.36], 0xd9cbb4);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; f.put("box", [-0.2 + Math.cos(a) * 0.17, 0.19, 0.1 + Math.sin(a) * 0.17], [0.05, 0.05, 0.03], 0xc7b9a6, -a); } // the battlements
    f.put("cyl", [-0.2, 0.3, 0.1], [0.06, 0.28, 0.06], 0xfbf4e8); // the lighthouse
    f.put("glowsphere", [-0.2, 0.46, 0.1], [0.05, 0.05, 0.05], 0xfff0c2);
    f.put("cone", [-0.2, 0.52, 0.1], [0.08, 0.06, 0.08], PAL.coral);
    // South Beach and its boardwalk run along the shore east of the fort, turned to follow it: the shore cuts
    // diagonally through this corner of the island, and a straight strip ran out over the water
    const BR = 0.43, dx = Math.cos(BR), dz = -Math.sin(BR); // along the shore
    const bx = 0.115, bz = 0.43, wx = 0.065, wz = 0.32; // beach and boardwalk centres
    f.put("box", [bx, 0.004, bz], [0.9, 0.012, 0.16], PAL.sand, BR); // South Beach
    f.put("box", [wx, 0.012, wz], [0.9, 0.014, 0.08], 0xc9a27c, BR); // the boardwalk
    for (let i = 0; i < 4; i++) {
      const t = -0.33 + i * 0.22, x = bx + 0.013 + dx * t, z = bz + 0.027 + dz * t;
      f.put("cyl", [x, 0.05, z], [0.008, 0.1, 0.008], 0xffffff);
      f.put("cone", [x, 0.11, z], [0.11, 0.035, 0.11], [PAL.coral, PAL.sea, PAL.yellow, PAL.pink][i]);
    }
    for (const [x, z] of [[-0.55, 0.35], [-0.5, -0.3], [0.1, -0.3], [0.55, -0.15]]) tree(f, x, z, 0.14, 2);
    line(f, [[wx - dx * 0.4, 0.03, wz - dz * 0.4], [wx + dx * 0.4, 0.03, wz + dz * 0.4]], 0.6);
  }

  // ═════════ Chinatown ═════════
  {
    const f = at("chinatown", 0.15);
    pad(f, 0.9, 0.7, STREET);
    // narrow tenements with fire escapes, a pagoda-roofed bank, shop signs stacked up the fronts
    const SIGNS = [0xe8443a, 0xf7c948, 0x2ec27e, 0xffffff, 0x3aa3e8];
    for (let i = 0; i < 5; i++) {
      const x = -0.34 + i * 0.17, h = 0.3 + (i % 3) * 0.05;
      f.put("rbox", [x, h / 2, -0.18], [0.15, h, 0.16], [0xc9775a, 0xd9cbb4, 0xb86a50, 0xe7c8b4, 0xc9775a][i]);
      for (let k = 0; k < 3; k++) f.put("win", [x, 0.08 + k * 0.08, -0.098], [0.1, 0.03, 0.006], 0xffffff);
      for (let k = 0; k < 2; k++) f.put("box", [x, 0.13 + k * 0.09, -0.09], [0.12, 0.004, 0.025], 0x3b3a42); // fire escapes
      f.put("glow", [x + 0.06, 0.12 + (i % 2) * 0.06, -0.092], [0.025, 0.1, 0.008], SIGNS[i]); // a vertical sign
    }
    f.put("rbox", [0.3, 0.14, 0.12], [0.2, 0.28, 0.16], 0xd9cbb4); // the bank with the pagoda roofs
    for (let k = 0; k < 2; k++) f.put("hip", [0.3, 0.18 + k * 0.12, 0.12], [0.24 - k * 0.04, 0.05, 0.2 - k * 0.04], 0x2f8f6a);
    // red lanterns strung across Mott Street
    for (let r = 0; r < 3; r++) {
      f.put("box", [-0.05, 0.22 + r * 0.01, 0.0 + r * 0.1], [0.7, 0.004, 0.004], 0x3b3a42);
      for (let i = 0; i < 7; i++) f.put("glowsphere", [-0.35 + i * 0.1, 0.2 + r * 0.01, 0.0 + r * 0.1], [0.025, 0.03, 0.025], 0xe8443a);
    }
    // a fruit stand and a dim sum cart, Columbus Park's pavilion
    f.put("box", [-0.3, 0.04, 0.2], [0.14, 0.03, 0.08], PAL.wood);
    for (let i = 0; i < 6; i++) f.put("sphere", [-0.35 + (i % 3) * 0.05, 0.065, 0.18 + Math.floor(i / 3) * 0.04], [0.025, 0.025, 0.025], [0xf7c948, 0xe8443a, 0x8db86f][i % 3]);
    f.put("rbox", [0.05, 0.04, 0.22], [0.08, 0.06, 0.06], 0xd9d9d9);
    for (let i = 0; i < 3; i++) f.put("cyl", [0.05, 0.08 + i * 0.015, 0.22], [0.05, 0.012, 0.05], 0xd9c7b3); // bamboo steamers
    f.put("cyl", [-0.1, 0.012, 0.25], [0.3, 0.02, 0.18], LAWN);
    for (const x of [-0.16, -0.04]) f.put("cyl", [x, 0.06, 0.25], [0.012, 0.12, 0.012], 0x8a5a2b);
    f.put("hip", [-0.1, 0.14, 0.25], [0.2, 0.05, 0.14], 0x2f8f6a);
    // the Kimlau arch at Chatham Square, its lions, Doyers Street's bend, the tea parlor's sign
    for (const dx of [-0.1, 0.1]) f.put("box", [0.22 + dx, 0.09, 0.3], [0.025, 0.18, 0.025], 0xd9443a);
    f.put("box", [0.22, 0.18, 0.3], [0.28, 0.03, 0.04], 0xd9443a);
    f.put("hip", [0.22, 0.22, 0.3], [0.32, 0.05, 0.08], 0x2f8f6a);
    for (const dx of [-0.16, 0.16]) { f.put("box", [0.22 + dx, 0.02, 0.3], [0.035, 0.03, 0.035], 0xd9cbb4); f.put("sphere", [0.22 + dx, 0.055, 0.3], [0.03, 0.03, 0.03], 0xd9a441); } // the lions
    f.put("box", [-0.2, 0.014, 0.02], [0.04, 0.006, 0.14], 0xd9d4cc, 0.3); // Doyers Street, bending
    f.put("box", [-0.26, 0.014, -0.06], [0.04, 0.006, 0.1], 0xd9d4cc, -0.6);
    f.put("glow", [-0.34, 0.16, -0.092], [0.08, 0.025, 0.008], 0x2ec27e); // Nom Wah's green sign
    for (const [x, z] of [[-0.42, 0.3], [0.42, 0.3]]) lamp(f, x, z, 0.14);
    loop(f, 0.36, 0.24, 2.0, 0, 0.1);
  }

  // ═════════ Harlem & the Apollo ═════════
  {
    const f = at("harlem", 0.05);
    pad(f, 0.95, 0.7, STREET);
    // the Apollo: a brick theater with the vertical marquee, under a lit canopy
    f.put("rbox", [-0.2, 0.17, -0.15], [0.3, 0.34, 0.28], 0xb86a50);
    f.put("box", [-0.2, 0.1, 0.0], [0.3, 0.025, 0.1], 0xfbf4e8); // the canopy
    f.put("glow", [-0.2, 0.09, 0.05], [0.28, 0.02, 0.008], 0xfff0c2);
    f.put("glow", [-0.2, 0.25, 0.0], [0.06, 0.2, 0.012], 0xe8443a); // the APOLLO sign, stacked letters
    for (let i = 0; i < 5; i++) f.put("box", [-0.2, 0.17 + i * 0.04, 0.007], [0.045, 0.006, 0.004], 0xffffff);
    for (let k = 0; k < 2; k++) for (const dx of [-0.1, 0.1]) f.put("win", [-0.2 + dx, 0.2 + k * 0.08, -0.009], [0.05, 0.04, 0.006], 0xffffff);
    // the brownstone row with its stoops, a church with a steeple, the boulevard's trees
    for (let i = 0; i < 4; i++) {
      const x = 0.08 + i * 0.12;
      f.put("rbox", [x, 0.13, -0.2], [0.11, 0.26, 0.16], [0x8a5a3c, 0x9a6648, 0x7d5236, 0x8a5a3c][i]);
      for (let k = 0; k < 3; k++) f.put("win", [x, 0.08 + k * 0.07, -0.119], [0.07, 0.035, 0.006], 0xffffff);
      f.put("box", [x + 0.02, 0.03, -0.09], [0.04, 0.05, 0.06], 0x6b4a33, 0, 0.5, 0); // the stoop
      f.put("box", [x, 0.265, -0.2], [0.12, 0.012, 0.17], 0x5a3d2b);
    }
    f.put("rbox", [0.3, 0.12, 0.2], [0.18, 0.24, 0.14], 0xd9cbb4); // the church
    f.put("hip", [0.3, 0.27, 0.2], [0.2, 0.08, 0.16], 0x6b5a4a);
    f.put("box", [0.24, 0.32, 0.17], [0.05, 0.3, 0.05], 0xd9cbb4);
    f.put("cone", [0.24, 0.52, 0.17], [0.06, 0.12, 0.06], 0x6b5a4a);
    f.put("glow", [-0.42, 0.14, 0.1], [0.008, 0.08, 0.1], 0x3aa3e8); // a jazz club's blue sign
    // the Hotel Theresa's white tower, Sylvia's with its red awning, the 125th St subway entrance, vendors, the statue
    f.put("rbox", [-0.42, 0.3, -0.2], [0.14, 0.6, 0.14], 0xf1ece4);
    bands(f, -0.42, 0, -0.2, 0.14, 0.6, 0.14, 0.08, 0.7);
    waterTower(f, -0.4, 0.6, -0.22, 0.8);
    f.put("rbox", [0.1, 0.09, 0.2], [0.18, 0.18, 0.12], 0xc9775a); // Sylvia's
    f.put("box", [0.1, 0.1, 0.27], [0.18, 0.006, 0.05], 0xd9443a, 0, 0.4, 0);
    f.put("glow", [0.1, 0.14, 0.262], [0.14, 0.03, 0.008], 0xfff0c2);
    f.put("box", [-0.15, 0.03, 0.22], [0.06, 0.06, 0.012], 0x2f5a46); // the subway stair rail
    f.put("box", [-0.15, 0.0, 0.25], [0.06, 0.012, 0.08], 0x3b3a42);
    for (const dx of [-0.03, 0.03]) { f.put("cyl", [-0.15 + dx, 0.08, 0.2], [0.008, 0.12, 0.008], 0x2f5a46); f.put("glowsphere", [-0.15 + dx, 0.15, 0.2], [0.025, 0.025, 0.025], 0x2ec27e); }
    for (const x of [-0.3, 0.32]) { f.put("box", [x, 0.04, 0.3], [0.08, 0.03, 0.05], PAL.wood); f.put("cyl", [x, 0.09, 0.3], [0.006, 0.1, 0.006], 0xffffff); f.put("cone", [x, 0.15, 0.3], [0.1, 0.03, 0.1], [PAL.coral, PAL.yellow][x > 0 ? 1 : 0]); }
    f.put("cyl", [0.42, 0.03, 0.1], [0.05, 0.06, 0.05], 0xd9cbb4); // Adam Clayton Powell on his plinth
    f.put("capsule", [0.42, 0.09, 0.1], [0.03, 0.04, 0.025], 0x3b3a42);
    f.put("sphere", [0.42, 0.13, 0.1], [0.025, 0.025, 0.025], 0x3b3a42);
    for (const [x, z] of [[-0.42, 0.3], [-0.05, 0.3], [0.2, 0.3], [0.45, 0.3]]) tree(f, x, z, 0.12, 2);
    for (const [x, z] of [[-0.3, 0.32], [0.42, 0.32], [0.0, -0.02]]) lamp(f, x, z, 0.14);
    loop(f, 0.4, 0.22, 1.6, 0, 0.1);
  }

  // ═════════ Williamsburg ═════════
  {
    const f = at("williamsburg", -0.35);
    pad(f, 1.2, 0.8, 0xcfc3b2);
    // Domino: the brick refinery with its tall stack, the park's syrup tanks and elevated catwalk, the lawn
    f.put("rbox", [-0.35, 0.2, -0.1], [0.3, 0.4, 0.22], 0xb86a50);
    bands(f, -0.35, 0, -0.1, 0.3, 0.4, 0.22, 0.09, 0.7);
    f.put("box", [-0.35, 0.41, -0.1], [0.32, 0.02, 0.24], 0x7d5236);
    f.put("cyl", [-0.24, 0.42, -0.18], [0.04, 0.5, 0.04], 0xb86a50);
    for (const x of [-0.12, -0.02, 0.08]) f.put("cyl", [x, 0.08, 0.1], [0.07, 0.16, 0.07], 0x8a8580); // the syrup tanks
    f.put("box", [-0.02, 0.17, 0.1], [0.3, 0.012, 0.05], 0xcfc3b2); // the catwalk over them
    for (const x of [-0.14, 0.1]) f.put("box", [x, 0.09, 0.1], [0.012, 0.16, 0.012], 0xcfc3b2);
    f.put("rbox", [0.05, 0.012, 0.26], [0.6, 0.02, 0.18], LAWN);
    // Smorgasburg's tents on the lawn, Bedford Avenue's shops with awnings, a rooftop bar
    for (let i = 0; i < 5; i++) {
      const x = -0.2 + i * 0.12;
      f.put("box", [x, 0.05, 0.26], [0.06, 0.04, 0.05], 0xffffff);
      f.put("hip", [x, 0.08, 0.26], [0.08, 0.03, 0.07], [PAL.coral, PAL.sea, PAL.yellow, PAL.pink, PAL.lilac][i]);
    }
    for (let i = 0; i < 4; i++) {
      const x = 0.18 + i * 0.1;
      f.put("rbox", [x, 0.1, -0.15], [0.09, 0.2, 0.14], [0xe7c8b4, 0xd9cbb4, 0xc9775a, 0xf4ebdd][i]);
      f.put("box", [x, 0.08, -0.07], [0.09, 0.006, 0.03], [PAL.coral, 0x2f3437, PAL.sea, PAL.yellow][i], 0, 0.4, 0); // the awning
      f.put("win", [x, 0.14, -0.079], [0.06, 0.04, 0.006], 0xffffff);
    }
    f.put("rbox", [0.45, 0.17, -0.2], [0.14, 0.34, 0.12], 0xd4c6b6); // the hotel with the rooftop bar
    f.put("box", [0.45, 0.35, -0.2], [0.15, 0.012, 0.13], 0x3b3a42);
    for (let i = 0; i < 4; i++) f.put("glowsphere", [0.4 + (i % 2) * 0.1, 0.37, -0.25 + Math.floor(i / 2) * 0.1], [0.012, 0.012, 0.012], 0xffe2a8);
    f.put("box", [0.3, 0.01, 0.4], [0.12, 0.02, 0.2], 0x2a6fb5); // the ferry landing
    // water towers on the roofs, a mural wall, bikes locked up along Bedford
    waterTower(f, -0.42, 0.42, -0.14, 0.9);
    waterTower(f, 0.47, 0.35, -0.22, 0.7);
    waterTower(f, 0.22, 0.2, -0.17, 0.6);
    f.put("box", [-0.35, 0.12, 0.03], [0.3, 0.2, 0.012], 0xf4ebdd); // the mural wall
    for (let i = 0; i < 12; i++) f.put("box", [-0.47 + (i % 6) * 0.05, 0.08 + Math.floor(i / 6) * 0.08, 0.037], [0.04, 0.06, 0.004], [PAL.coral, PAL.sea, PAL.yellow, PAL.pink, PAL.lilac, 0x2ec27e][i % 6]);
    for (let i = 0; i < 5; i++) f.put("ring", [0.16 + i * 0.1, 0.02, -0.03], [0.03, 0.03, 0.03], 0x3b3a42, 0.3);
    f.put("glow", [0.28, 0.17, -0.08], [0.06, 0.02, 0.008], 0xff7eb6); // a vintage shop's neon
    for (const [x, z] of [[-0.5, 0.3], [0.5, 0.25], [0.05, -0.02]]) tree(f, x, z, 0.13, 1);
    for (const [x, z] of [[-0.45, 0.0], [0.0, 0.38], [0.55, 0.0]]) lamp(f, x, z, 0.14);
    loop(f, 0.5, 0.3, 1.5, 0, 0.05);
  }

  // ═════════ Flushing ═════════
  {
    const f = at("flushing", 0.2);
    pad(f, 1.0, 0.8, STREET);
    // Main Street: mid-rises stacked with signs, the mall, the 7's terminal
    const SIGNS = [0xe8443a, 0xf7c948, 0x2ec27e, 0x3aa3e8, 0xffffff, 0xff7eb6];
    for (let i = 0; i < 5; i++) {
      const x = -0.4 + i * 0.2, h = 0.3 + (i % 2) * 0.12;
      f.put("rbox", [x, h / 2, -0.2], [0.17, h, 0.18], [0xd9cbb4, 0xe7c8b4, 0xc9d6d4, 0xd4c6b6, 0xe9dccb][i]);
      bands(f, x, 0, -0.2, 0.17, h, 0.18, 0.09, 0.7);
      for (let k = 0; k < 3; k++) f.put("glow", [x - 0.06 + k * 0.06, 0.06 + (k % 2) * 0.1, -0.107], [0.05, 0.035, 0.008], SIGNS[(i + k) % 6]);
      f.put("glow", [x + 0.09, 0.2, -0.2], [0.008, 0.14, 0.05], SIGNS[(i * 2) % 6]); // a vertical sign on the side
    }
    f.put("rbox", [0.0, 0.1, 0.18], [0.5, 0.2, 0.2], 0xe9e4dc); // the mall
    f.put("glow", [0.0, 0.16, 0.282], [0.3, 0.05, 0.008], 0xe8443a);
    f.put("box", [-0.35, 0.16, 0.2], [0.24, 0.02, 0.14], 0xcfc3b2); // the elevated terminal
    for (const dx of [-0.08, 0.08]) f.put("cyl", [-0.35 + dx, 0.08, 0.2], [0.025, 0.16, 0.025], 0x8a8580);
    f.put("box", [-0.35, 0.24, 0.2], [0.22, 0.012, 0.12], 0x5f6a74);
    f.put("glow", [-0.35, 0.27, 0.26], [0.12, 0.03, 0.008], 0xb933ad);
    // Arthur Ashe Stadium up the road: the big blue bowl with its light rings
    f.put("cyl", [0.38, 0.1, 0.2], [0.26, 0.2, 0.26], 0x3e6db0);
    f.put("cyl", [0.38, 0.2, 0.2], [0.2, 0.02, 0.2], 0x8db86f);
    f.put("ring", [0.38, 0.21, 0.2], [0.27, 0.27, 0.27], 0xfbfbf7, 0, Math.PI / 2, 0);
    f.put("box", [0.38, 0.205, 0.2], [0.06, 0.004, 0.11], 0x5a9bd4);
    // the LIRR viaduct crossing Main St with a train on it, a dumpling stall steaming, a bubble tea shop, the library's glass front
    f.put("box", [0, 0.12, 0.02], [1.0, 0.02, 0.06], 0x8a8580);
    for (const x of [-0.42, -0.14, 0.14, 0.42]) f.put("box", [x, 0.06, 0.02], [0.03, 0.12, 0.05], 0x8a8580);
    f.put("rbox", [0.1, 0.16, 0.02], [0.4, 0.05, 0.045], 0xd9d9d9); // the LIRR car
    f.put("box", [0.1, 0.16, 0.02], [0.41, 0.012, 0.047], 0x2a6fb5);
    for (let i = 0; i < 6; i++) f.put("win", [-0.05 + i * 0.06, 0.165, 0.044], [0.04, 0.02, 0.006], 0xffffff);
    f.put("rbox", [-0.45, 0.04, 0.05], [0.1, 0.06, 0.06], 0xd9443a); // the dumpling stall
    for (let i = 0; i < 3; i++) f.put("cyl", [-0.45, 0.08 + i * 0.012, 0.05], [0.05, 0.01, 0.05], 0xd9c7b3);
    f.put("ico", [-0.45, 0.15, 0.05], [0.06, 0.05, 0.06], 0xffffff); // the steam
    f.put("rbox", [0.4, 0.06, 0.05], [0.12, 0.12, 0.08], 0xf4ebdd); // bubble tea
    f.put("glow", [0.4, 0.1, 0.092], [0.09, 0.03, 0.008], 0xff7eb6);
    f.put("rbox", [-0.45, 0.1, 0.22], [0.3, 0.2, 0.14], 0xd9cbb4); // the library
    f.put("win", [-0.45, 0.1, 0.292], [0.26, 0.14, 0.006], 0xffffff);
    for (const [x, z] of [[-0.6, 0.35], [0.55, -0.35], [0.6, 0.35]]) tree(f, x, z, 0.12, 3);
    for (const [x, z] of [[-0.2, 0.0], [0.2, 0.0]]) lamp(f, x, z, 0.14);
    loop(f, 0.42, 0.14, 1.8, 0, 0.0);
  }

  // ═════════ Rockaway Beach ═════════
  {
    const f = at("rockaway", 0);
    // sand to the ocean, the concrete boardwalk, dunes with grass, surfers in the water
    f.put("rbox", [0, 0.004, 0.12], [1.7, 0.025, 0.4], SAND);
    f.put("rbox", [0, 0.012, -0.14], [1.7, 0.028, 0.12], 0xd9d4cc);
    for (let x = -0.8; x < 0.85; x += 0.08) f.put("box", [x, 0.028, -0.14], [0.006, 0.004, 0.12], 0xbfb9b0);
    for (let i = 0; i < 9; i++) {
      const x = -0.75 + i * 0.19;
      f.put("ico", [x, 0.02, -0.03], [0.08, 0.04, 0.06], 0xe0cf9c); // a dune
      for (let k = 0; k < 3; k++) f.put("box", [x - 0.02 + k * 0.02, 0.05, -0.03], [0.004, 0.05, 0.004], 0xa9b878); // beach grass
    }
    const rnd = mulberry(33);
    for (let i = 0; i < 8; i++) {
      const x = -0.7 + i * 0.2 + rnd() * 0.05, z = 0.08 + rnd() * 0.16;
      f.put("cyl", [x, 0.06, z], [0.008, 0.12, 0.008], 0xffffff);
      f.put("cone", [x, 0.13, z], [0.12, 0.04, 0.12], [PAL.coral, PAL.sea, PAL.yellow, 0xffffff][i % 4]);
      f.put("box", [x + 0.06, 0.018, z + 0.07], [0.05, 0.004, 0.08], [PAL.lilac, PAL.pink, PAL.coral][i % 3], rnd() * 0.5);
    }
    // surfboards stuck in the sand, a lifeguard chair, the taco shack and the surf club on the boardwalk
    for (let i = 0; i < 4; i++) f.put("box", [0.3 + i * 0.07, 0.08, 0.28], [0.03, 0.16, 0.008], [PAL.coral, PAL.sea, PAL.yellow, 0xffffff][i], 0, 0, 0.15);
    f.put("box", [-0.25, 0.09, 0.3], [0.05, 0.18, 0.05], 0xffffff);
    f.put("box", [-0.25, 0.2, 0.3], [0.09, 0.04, 0.08], 0xffffff);
    f.put("rbox", [-0.5, 0.06, -0.3], [0.2, 0.12, 0.12], PAL.yellow);
    f.put("box", [-0.5, 0.13, -0.3], [0.22, 0.012, 0.14], PAL.coral);
    f.put("glow", [-0.5, 0.1, -0.237], [0.14, 0.03, 0.008], 0xe8443a);
    f.put("rbox", [0.45, 0.07, -0.3], [0.24, 0.14, 0.12], 0xf4ebdd);
    f.put("box", [0.45, 0.15, -0.3], [0.26, 0.012, 0.14], PAL.sea);
    // the water's edge: foam lines along the seaward edge of the sand (the island ends there — nothing hangs over the cliff), surfers waxing boards
    for (let i = 0; i < 3; i++) f.put("box", [0, 0.018, 0.22 + i * 0.04], [1.5, 0.004, 0.01], 0xf6fbfa);
    for (const x of [-0.3, 0.1]) { f.put("box", [x, 0.022, 0.27], [0.05, 0.008, 0.016], 0xffffff, 0.3); f.put("sphere", [x, 0.04, 0.27], [0.02, 0.02, 0.02], 0x2a2524); }
    for (const [x, z] of [[-0.75, -0.2], [-0.25, -0.2], [0.25, -0.2], [0.75, -0.2]]) lamp(f, x, z, 0.14);
    line(f, [[-0.8, 0.03, -0.14], [0.8, 0.03, -0.14]], 1.6);
  }

  // ═════════ Roosevelt Island Tram ═════════
  {
    const man = isl("manhattan"), ri = isl("roosevelt");
    const f = kit.frame(ri.x, TOP, ri.z, ri.rot);
    // the island: apartment slabs down the middle, Four Freedoms Park's white point at the south tip, the lighthouse north
    for (let i = 0; i < 3; i++) {
      f.put("rbox", [0, 0.2, -0.45 + i * 0.35], [0.16, 0.4, 0.22], [0xd9cbb4, 0xc9d6d4, 0xe7c8b4][i]);
      bands(f, 0, 0, -0.45 + i * 0.35, 0.16, 0.4, 0.22, 0.09, 0.7);
    }
    f.put("tri", [0, 0.012, 0.72], [0.4, 0.024, 0.4], 0xf6f3ee, Math.PI / 2); // the park's granite point
    for (let i = 0; i < 6; i++) tree(f, i % 2 ? -0.07 : 0.07, 0.42 + i * 0.05, 0.08, i % 5);
    f.put("cyl", [0, 0.1, -0.78], [0.05, 0.2, 0.05], 0xcfc3b3); // the lighthouse
    f.put("glowsphere", [0, 0.22, -0.78], [0.035, 0.035, 0.035], 0xfff0c2);
    f.put("cone", [0, 0.26, -0.78], [0.06, 0.04, 0.06], PAL.coral);
    // the Octagon's tower, the smallpox hospital ruin, red island buses, cherry trees along the promenade
    f.put("oct", [0.0, 0.14, -0.62], [0.1, 0.28, 0.1], 0xb9ad9c);
    f.put("dome", [0.0, 0.28, -0.62], [0.11, 0.06, 0.11], 0x6b5a4a);
    f.put("rbox", [0.0, 0.07, 0.55], [0.14, 0.14, 0.1], 0x8f8172); // the ruin
    for (const dx of [-0.04, 0.04]) f.put("box", [dx, 0.07, 0.602], [0.03, 0.08, 0.006], 0x3b3a42);
    f.put("box", [-0.05, 0.16, 0.55], [0.04, 0.05, 0.1], 0x8f8172);
    for (const z of [-0.2, 0.15]) f.put("rbox", [0.1, 0.03, z], [0.05, 0.05, 0.1], 0xd9443a); // the buses
    for (let i = 0; i < 8; i++) tree(f, -0.14, -0.6 + i * 0.16, 0.07, 0, i % 2 ? "blossom" : "round");
    f.put("box", [-0.17, 0.008, 0.0], [0.03, 0.006, 1.4], PAL.path); // the west promenade
    // the tram: two red steel towers, the cables, and the cabins sliding between Manhattan and the island
    const Aw = edgeToward(man, [ri.x, ri.z], 0.25), Bw: [number, number] = [ri.x, ri.z + 0.05];
    const A = new THREE.Vector3(Aw[0], TOP + 0.5, Aw[1]), B = new THREE.Vector3(Bw[0], TOP + 0.5, Bw[1]);
    const ang = Math.atan2(B.z - A.z, B.x - A.x);
    for (const P of [A, B]) {
      kit.add("box", [P.x, TOP + 0.26, P.z], [0.05, 0.52, 0.05], 0xd9443a);
      kit.add("box", [P.x, TOP + 0.52, P.z], [0.16, 0.03, 0.08], 0xd9443a, -ang);
      kit.add("box", [P.x, TOP + 0.4, P.z], [0.14, 0.02, 0.12], 0xcfc3b2, -ang); // the station platform
      kit.add("box", [P.x, TOP + 0.47, P.z], [0.14, 0.008, 0.12], 0x5f6a74, -ang);
      for (const u of [-0.06, 0.06]) kit.add("box", [P.x + Math.cos(ang) * u, TOP + 0.2, P.z + Math.sin(ang) * u], [0.014, 0.4, 0.014], 0x8a8580);
    }
    const len = A.distanceTo(B), mid = A.clone().lerp(B, 0.5);
    for (const side of [-1, 1]) {
      const nx = -Math.sin(ang) * 0.06 * side, nz = Math.cos(ang) * 0.06 * side;
      kit.add("box", [mid.x + nx, TOP + 0.5, mid.z + nz], [len, 0.008, 0.008], 0x3b3a42, -ang);
    }
    for (const [k, phase] of [[0, 0], [1, 0.5]] as const) {
      const cab = new THREE.Group();
      const body = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), 0xd9443a, [0, -0.06, 0]);
      cab.add(body);
      cab.add(mesh(new THREE.BoxGeometry(0.08, 0.03, 0.072), 0xbfe0e2, [0, -0.05, 0]));
      cab.add(mesh(new THREE.BoxGeometry(0.012, 0.05, 0.012), 0x3b3a42, [0, -0.015, 0]));
      mergeGroup(cab);
      cab.rotation.y = -ang;
      cab.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      scene.add(cab);
      movers.push({ obj: cab, a: A.clone().setY(TOP + 0.49), b: B.clone().setY(TOP + 0.49), speed: 0.12, phase: phase + k * 0 });
    }
    loop(f, 0.12, 0.6, 0.8, 0, 0.0);
  }

  // ═════════ High Line, Little Island & the Vessel ═════════
  {
    const f = at("westside", 0);
    pad(f, 1.1, 1.9, STREET);
    // the details: the old rails left in the planting, the Standard Hotel straddling the park, the 10th Avenue window,
    // kayaks on the river, the rest of Hudson Yards' towers, the Vessel's stair lattice, Chelsea Market's stalls
    for (const dx of [-0.02, 0.02]) f.put("box", [-0.14 + dx, 0.12, 0.08], [0.004, 0.004, 1.3], 0x6b5a4a);
    f.put("box", [-0.14, 0.3, 0.42], [0.3, 0.22, 0.14], 0xc9c2b8);
    for (const dx of [-0.11, 0.11]) f.put("box", [-0.14 + dx, 0.15, 0.42], [0.03, 0.1, 0.1], 0x8a8580);
    bands(f, -0.14, 0.19, 0.42, 0.3, 0.22, 0.14, 0.08, 0.8);
    f.put("win", [-0.14, 0.11, -0.12], [0.1, 0.03, 0.006], 0xffffff);
    for (const [x, z] of [[-0.52, 0.3], [-0.55, 1.0]]) f.put("capsule", [x, 0.012, z], [0.03, 0.02, 0.02], PAL.yellow, 0, 0, Math.PI / 2);
    tower(f, 0.42, -0.5, 0.16, 0.95, 0.16, 0xb9d4dd, true); // 35 Hudson Yards
    f.put("rbox", [-0.42, 0.3, -0.45], [0.12, 0.6, 0.12], 0xd9cbbb); // 15 Hudson Yards
    for (let i = 0; i < 5; i++) f.put("box", [0.2 + i * 0.03, 0.03, 0.25], [0.02, 0.06, 0.08], [PAL.coral, PAL.sea, PAL.yellow, 0x2ec27e, PAL.pink][i]);
    for (const z of [-0.2, 0.1, 0.5]) bench(f, -0.03, z);
    // the Hudson along the west edge, and Little Island standing in it on its tulip columns
    f.put("box", [-0.45, 0.004, 0.2], [0.24, 0.012, 1.8], PAL.water);
    for (const [x, z] of [[-0.5, 0.6], [-0.36, 0.56], [-0.43, 0.72], [-0.3, 0.7], [-0.47, 0.84], [-0.35, 0.86]]) {
      f.put("cyl", [x, 0.04, z], [0.012, 0.08, 0.012], 0xd9d4cc);
      f.put("cone", [x, 0.085, z], [0.09, 0.03, 0.09], 0xd9d4cc, 0, Math.PI, 0); // the tulip cup, point down
    }
    f.put("ico", [-0.41, 0.12, 0.72], [0.3, 0.07, 0.36], 0x9cc27a); // the island's rolling lawn
    f.put("ico", [-0.47, 0.15, 0.62], [0.12, 0.08, 0.12], 0x86a56c); // the hill
    f.put("cyl", [-0.33, 0.12, 0.84], [0.1, 0.03, 0.1], 0xd9d4cc); // the amphitheater bowl
    for (const [x, z] of [[-0.5, 0.78], [-0.35, 0.62], [-0.46, 0.9]]) tree(f, x, z, 0.08, 2);
    f.put("box", [-0.3, 0.1, 0.52], [0.1, 0.01, 0.03], 0xd9d4cc); // the footbridge to shore
    // the High Line: a green ribbon on its steel legs, running north the length of the scene
    for (let i = 0; i < 9; i++) f.put("box", [-0.14, 0.05, -0.55 + i * 0.16], [0.012, 0.1, 0.012], 0x3b3a42);
    f.put("box", [-0.14, 0.105, 0.08], [0.11, 0.012, 1.4], 0x8a8580);
    f.put("box", [-0.14, 0.115, 0.08], [0.07, 0.008, 1.36], LAWN);
    for (let i = 0; i < 8; i++) tree(f, -0.14 + (i % 2 ? 0.03 : -0.03), -0.5 + i * 0.18, 0.05, i % 5);
    for (let i = 0; i < 4; i++) f.put("box", [-0.1, 0.125, -0.3 + i * 0.3], [0.03, 0.01, 0.06], PAL.wood); // the lounger decks
    // Chelsea Market's brick block and the Whitney's stepped grey box, both tucked under the line
    block(f, 0.2, 0.25, 0.3, 0.26, 0.3, 0xc9775a, 0x7d5236);
    f.put("rbox", [0.22, 0.1, 0.78], [0.3, 0.2, 0.26], 0xd4d4d0); // the Whitney
    f.put("rbox", [0.17, 0.26, 0.74], [0.2, 0.12, 0.2], 0xd4d4d0);
    f.put("box", [0.22, 0.2, 0.92], [0.2, 0.01, 0.1], 0xd4d4d0); // its terrace
    // Hudson Yards at the north end: the Vessel's copper honeycomb, the Edge's triangle hanging off its tower, the glass towers
    // the Vessel: no walls at all, just a copper lattice that flares as it climbs — a ring of landings at each level,
    // with stairs zigzagging between the levels, so you see through it from any side
    {
      const vx = 0.05, vz = -0.62, COPPER = 0xb87333, BRIGHT = 0xd58f55;
      f.put("oct", [vx, 0.012, vz], [0.2, 0.024, 0.2], 0x8a8580); // the plinth
      for (let k = 0; k < 7; k++) {
        const y = 0.03 + k * 0.05, r = 0.06 + k * 0.018;
        f.put("ring", [vx, y, vz], [r * 2, 0.5, r * 2], BRIGHT, 0, Math.PI / 2, 0); // a thin landing ring
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + (k % 2) * (Math.PI / 16);
          if (i % 2 === 0) f.put("box", [vx + Math.cos(a) * r, y, vz + Math.sin(a) * r], [0.03, 0.012, 0.03], BRIGHT, -a); // a landing
          if (k < 6) {
            // the flights: each leans along the ring, its neighbour the other way, so they cross into the honeycomb
            const rm = r + 0.01;
            f.put("box", [vx + Math.cos(a) * rm, y + 0.025, vz + Math.sin(a) * rm], [0.014, 0.068, 0.014], COPPER, a + Math.PI / 2, 0, (i % 2 ? 1 : -1) * 0.6);
          }
        }
      }
      f.put("ring", [vx, 0.34, vz], [0.35, 0.6, 0.35], BRIGHT, 0, Math.PI / 2, 0); // the rim
    }
    // Hudson Yards' towers stand around a plaza, each at least 0.2 of ground away from the Vessel's rim (radius 0.175 at
    // (0.05, -0.62)), so the lattice reads on its own from any angle
    tower(f, 0.5, -0.42, 0.2, 1.3, 0.2, 0x9fc6d8, true); // 30 Hudson Yards, south-east
    f.put("tri", [0.37, 0.9, -0.35], [0.12, 0.012, 0.14], 0x5f6a74, Math.PI / 2); // the Edge deck, jutting out of it
    f.put("glow", [0.36, 0.91, -0.33], [0.06, 0.004, 0.06], 0xeaf6ff);
    tower(f, -0.4, -0.82, 0.18, 0.9, 0.18, 0xc6dfe8, true); // north-west
    tower(f, 0.45, -0.85, 0.14, 0.7, 0.14, 0xd9cbbb); // north-east
    f.put("rbox", [0.3, 0.08, -0.18], [0.24, 0.16, 0.14], 0xe8dcc6); // the Shed, with its shell
    f.put("box", [0.38, 0.2, -0.25], [0.26, 0.1, 0.16], 0xe8e8e3);
    for (const [x, z] of [[0.45, 0.05], [0.45, 0.55], [-0.02, 0.4]]) lamp(f, x, z, 0.14);
    for (const [x, z] of [[0.38, 0.48], [0.4, -0.15]]) tree(f, x, z, 0.1, 3);
    line(f, [[-0.14, 0.13, 0.8], [-0.14, 0.13, -0.5]], 1.4); // walkers on the High Line
    loop(f, 0.42, 0.7, 1.2, 0.15, 0.2);
  }

  // ═════════ Brooklyn Heights Promenade ═════════
  {
    const f = at("heights", 0);
    pad(f, 1.1, 1.3, STREET);
    // the details: the coin binoculars at the lookout, a hot dog cart, the pergola, the lawn at the bluff's lip,
    // stoop railings, and a Montague Street cafe with its green awning
    f.put("cyl", [-0.46, 0.05, -0.3], [0.012, 0.1, 0.012], 0x5f6a74);
    f.put("box", [-0.46, 0.11, -0.3], [0.04, 0.02, 0.03], 0x5f6a74);
    f.put("rbox", [-0.38, 0.04, 0.3], [0.06, 0.06, 0.05], 0xfbf4e8);
    f.put("box", [-0.38, 0.085, 0.3], [0.08, 0.006, 0.06], 0x2a6fb5);
    for (const z of [-0.08, 0.08]) for (const x of [-0.46, -0.34]) f.put("cyl", [x, 0.06, z], [0.012, 0.12, 0.012], 0xffffff);
    f.put("box", [-0.4, 0.125, 0.0], [0.16, 0.01, 0.2], 0xffffff);
    f.put("box", [-0.52, 0.008, 0], [0.1, 0.012, 1.2], 0x9cc27a);
    for (let i = 0; i < 5; i++) f.put("box", [-0.14, 0.015, -0.44 + i * 0.25], [0.02, 0.03, 0.03], 0x3b3a42);
    f.put("rbox", [0.4, 0.08, -0.12], [0.26, 0.16, 0.12], 0xe8dcc6);
    f.put("box", [0.4, 0.08, -0.055], [0.26, 0.006, 0.03], 0x2ec27e, 0, 0.4, 0);
    f.put("win", [0.4, 0.1, -0.059], [0.18, 0.05, 0.006], 0xffffff);
    // the promenade along the west edge: railing, benches, lamps; the skyline is across the water
    f.put("box", [-0.42, 0.012, 0], [0.2, 0.016, 1.2], 0xd9cbb4);
    for (let i = 0; i < 13; i++) f.put("box", [-0.52, 0.045, -0.58 + i * 0.097], [0.008, 0.05, 0.008], 0x3b3a42);
    f.put("box", [-0.52, 0.07, 0], [0.008, 0.008, 1.2], 0x3b3a42);
    for (const z of [-0.45, -0.15, 0.15, 0.45]) bench(f, -0.36, z, Math.PI / 2);
    for (const z of [-0.5, 0, 0.5]) lamp(f, -0.47, z, 0.16);
    for (let i = 0; i < 6; i++) tree(f, -0.27, -0.55 + i * 0.22, 0.11, i % 5);
    // the brownstone row: stoops, bay windows, cornices
    for (let i = 0; i < 5; i++) {
      const z = -0.5 + i * 0.25, c = [0x8a5a44, 0x9b6a4e, 0x7d5236, 0xa0705a, 0x8a5a44][i];
      f.put("rbox", [0.05, 0.17, z], [0.22, 0.34, 0.2], c);
      f.put("box", [0.05, 0.35, z], [0.24, 0.02, 0.22], 0x5a3e2e); // the cornice
      f.put("box", [-0.07, 0.12, z], [0.02, 0.24, 0.1], c); // the bay
      for (const y of [0.09, 0.19, 0.29]) f.put("win", [-0.082, y, z], [0.006, 0.05, 0.08], 0xffffff);
      f.put("box", [-0.1, 0.03, z + 0.06], [0.06, 0.06, 0.04], 0x6b5a4a, 0, 0, 0.5); // the stoop
    }
    // Plymouth Church's tower, the Clark St hotel, and a garden square
    f.put("rbox", [0.4, 0.2, -0.45], [0.18, 0.4, 0.18], 0xc9775a);
    f.put("hip", [0.4, 0.46, -0.45], [0.18, 0.12, 0.18], 0x3b3a42);
    f.put("rbox", [0.4, 0.3, 0.3], [0.26, 0.6, 0.26], 0xd9cbb4);
    bands(f, 0.4, 0, 0.3, 0.26, 0.6, 0.26, 0.1, 0.7);
    f.put("cyl", [0.3, 0.012, 0.55], [0.3, 0.02, 0.2], LAWN);
    for (const [x, z] of [[0.22, 0.55], [0.38, 0.58]]) tree(f, x, z, 0.1, 2, "blossom");
    f.put("cyl", [0.0, 0.2, 0.62], [0.008, 0.4, 0.008], 0xffffff); // the flagpole
    f.put("box", [0.04, 0.37, 0.62], [0.06, 0.04, 0.004], 0x2a6fb5);
    line(f, [[-0.42, 0.02, 0.6], [-0.42, 0.02, -0.6]], 1.6);
  }

  // ═════════ Red Hook ═════════
  {
    const f = at("redhook", -0.2);
    pad(f, 1.3, 1.1, 0xc7b08f); // cobblestones
    // the details: the grain terminal's silos on the water, the old trolley car, Sunny's Bar, the ball field
    // with its backstop, the lobster trucks, and Van Brunt's cobbled street
    for (let i = 0; i < 5; i++) f.put("cyl", [-0.62 + i * 0.05, 0.14, 0.42], [0.045, 0.28, 0.045], 0xb9ad9c);
    f.put("box", [-0.52, 0.29, 0.42], [0.26, 0.02, 0.06], 0xa9a096);
    f.put("rbox", [0.45, 0.04, 0.05], [0.06, 0.07, 0.16], 0xa34e34);
    f.put("box", [0.45, 0.085, 0.05], [0.07, 0.01, 0.17], 0xd9c7b3);
    f.put("rbox", [0.55, 0.06, 0.28], [0.12, 0.12, 0.1], 0xf7c948);
    f.put("glow", [0.55, 0.1, 0.332], [0.08, 0.02, 0.006], 0xe8443a);
    f.put("box", [0.17, 0.006, -0.02], [0.3, 0.012, 0.22], 0x9cc27a);
    f.put("box", [0.05, 0.03, -0.1], [0.08, 0.06, 0.006], 0x5f6a74);
    for (const x of [0.12, 0.2]) {
      f.put("rbox", [x, 0.035, 0.36], [0.06, 0.05, 0.04], 0xe8443a);
      f.put("box", [x, 0.065, 0.36], [0.05, 0.01, 0.03], 0xfbf4e8);
    }
    f.put("box", [-0.2, 0.004, -0.08], [1.0, 0.008, 0.06], 0x8a8580);
    // the water along the south edge, Valentino Pier reaching toward the Statue, the ferry landing
    f.put("box", [-0.3, 0.004, 0.5], [1.3, 0.012, 0.3], PAL.water);
    f.put("box", [-0.45, 0.02, 0.5], [0.08, 0.02, 0.28], 0xb8ad9c); // Valentino Pier
    for (const [x, z] of [[-0.48, 0.42], [-0.42, 0.55]]) f.put("box", [x, 0.03, z], [0.03, 0.02, 0.03], 0xd9443a);
    f.put("box", [0.2, 0.01, 0.46], [0.16, 0.02, 0.18], 0x2a6fb5); // the ferry landing
    // the brick warehouses on the water: Fairway's long one, the winery's pier, the Lobster Pound in red
    block(f, -0.25, 0.22, 0.6, 0.18, 0.2, 0xb86a50, 0x7d5236);
    for (let i = 0; i < 6; i++) f.put("win", [-0.5 + i * 0.1, 0.1, 0.32], [0.05, 0.06, 0.006], 0xffffff);
    waterTower(f, -0.4, 0.18, 0.2, 0.7);
    f.put("rbox", [0.25, 0.08, 0.2], [0.26, 0.16, 0.2], 0xd9443a); // the Lobster Pound
    f.put("glow", [0.25, 0.14, 0.305], [0.16, 0.04, 0.008], 0xffffff);
    f.put("sphere", [0.25, 0.22, 0.2], [0.05, 0.03, 0.08], 0xe8443a); // a lobster on the roof
    // IKEA: the blue box with the yellow band, its parking field, and the water taxi it brought
    f.put("rbox", [0.4, 0.14, -0.35], [0.5, 0.28, 0.34], 0x0051ba);
    f.put("box", [0.4, 0.2, -0.17], [0.5, 0.06, 0.012], 0xfcea8b);
    f.put("glow", [0.4, 0.2, -0.163], [0.2, 0.04, 0.006], 0x0051ba);
    f.put("box", [0.0, 0.006, -0.35], [0.28, 0.012, 0.34], 0xb3a796);
    for (let i = 0; i < 6; i++) f.put("rbox", [-0.1 + (i % 3) * 0.1, 0.02, -0.45 + Math.floor(i / 3) * 0.2], [0.06, 0.03, 0.04], [0xfbf4e8, 0x3b3a42, PAL.coral, 0x58a6a6, 0xfbf4e8, 0x6f7fb5][i]);
    // Van Brunt Street: low brick shops, a key lime pie shack, the bus
    for (let i = 0; i < 3; i++) block(f, -0.45 + i * 0.16, -0.3, 0.14, 0.16 + (i % 2) * 0.04, 0.16, [0xc9775a, 0xd9cbb4, 0xa0705a][i]);
    f.put("box", [-0.3, 0.04, -0.05], [0.1, 0.08, 0.08], 0x9cc27a); // Steve's key lime pies
    f.put("rbox", [-0.05, 0.04, -0.08], [0.16, 0.07, 0.06], 0x2a6fb5); // the B61
    f.put("box", [-0.05, 0.06, -0.08], [0.17, 0.02, 0.07], 0xfbf4e8);
    for (const [x, z] of [[-0.55, 0.0], [0.6, 0.0], [0.05, 0.3]]) lamp(f, x, z, 0.14);
    for (const [x, z] of [[-0.58, -0.45], [0.62, 0.3]]) tree(f, x, z, 0.1, 1);
    loop(f, 0.55, 0.35, 1.2, 0, -0.05);
  }

  // ═════════ Bushwick Collective ═════════
  {
    const f = at("bushwick", 0.3); // turned with the shoreline so the block row stays on the island
    pad(f, 1.2, 1.0, STREET);
    const MURAL = [0xe8443a, 0x3aa3e8, 0xf7c948, 0x9b5de5, 0x2ec27e, 0xff7eb6, 0xff6b00, 0x00c2cb];
    // the details: murals on the end walls too, a taco truck, roll-down gates tagged shut, a fire escape,
    // the L's green globes at the stair, bikes locked to the fence
    for (const x of [-0.59, 0.59]) for (const side of [-1, 1]) f.put("box", [x, 0.09, side * 0.3], [0.006, 0.14, 0.2], MURAL[(x > 0 ? 2 : 5) + (side + 1)]);
    f.put("rbox", [-0.15, 0.05, 0.08], [0.14, 0.08, 0.06], 0xf7c948);
    f.put("box", [-0.15, 0.1, 0.08], [0.15, 0.01, 0.07], 0xe8443a);
    for (let i = 0; i < 3; i++) f.put("box", [-0.5 + i * 0.3, 0.05, 0.166], [0.12, 0.1, 0.004], [0x9b5de5, 0x2ec27e, 0xff6b00][i]);
    for (let i = 0; i < 4; i++) f.put("box", [0.15, 0.06 + i * 0.03, -0.165], [0.1, 0.004, 0.02], 0x3b3a42);
    for (const dx of [-0.05, 0.05]) f.put("glowsphere", [-0.55 + dx, 0.07, -0.05], [0.02, 0.02, 0.02], 0x2ec27e);
    for (let i = 0; i < 3; i++) f.put("ring", [0.3 + i * 0.05, 0.02, 0.12], [0.03, 0.03, 0.03], 0x3b3a42, 0.2);
    // low warehouses on both sides of Troutman Street, every street face a mural
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = -0.45 + i * 0.3, z = side * 0.3, w = 0.28, h = 0.16 + ((i + side + 1) % 3) * 0.04;
        f.put("box", [x, h / 2, z], [w, h, 0.26], [0xcfc3b2, 0xd9cbb4, 0xc9c2b8, 0xb3a796][i]);
        f.put("box", [x, h + 0.01, z], [w + 0.02, 0.02, 0.28], 0x5f6a74);
        const zf = z - side * 0.133, base = MURAL[(i * 3 + side + 1) % 8];
        f.put("box", [x, h / 2, zf], [w - 0.02, h - 0.02, 0.006], base);
        f.put("sphere", [x - 0.06, h * 0.55, zf - side * 0.004], [0.07, 0.07, 0.006], MURAL[(i * 3 + side + 4) % 8]);
        f.put("box", [x + 0.07, h * 0.45, zf - side * 0.004], [0.06, h * 0.5, 0.006], MURAL[(i * 3 + side + 6) % 8], 0, 0, 0.3);
        f.put("box", [x + 0.02, h * 0.3, zf - side * 0.006], [0.12, 0.02, 0.004], 0xffffff, 0, 0, -0.2);
      }
    // Roberta's: the oven chimney and a garden of picnic tables; the L at Jefferson St
    f.put("rbox", [0.48, 0.08, -0.05], [0.18, 0.16, 0.14], 0xc9775a);
    f.put("cyl", [0.52, 0.22, -0.08], [0.03, 0.14, 0.03], 0x3b3a42);
    f.put("glow", [0.48, 0.1, 0.022], [0.1, 0.03, 0.006], 0xe8443a);
    for (const z of [0.08, 0.15]) bench(f, 0.44, z);
    f.put("box", [-0.55, 0.01, 0.0], [0.12, 0.02, 0.1], 0x8a8580); // the subway stair
    f.put("glow", [-0.55, 0.06, 0.0], [0.03, 0.03, 0.03], 0xa7a9ac);
    for (const [x, z] of [[-0.3, 0.0], [0.15, 0.0]]) lamp(f, x, z, 0.14);
    for (const [x, z] of [[-0.05, 0.5], [0.3, -0.5]]) tree(f, x, z, 0.09, 4);
    line(f, [[-0.5, 0.015, 0.0], [0.5, 0.015, 0.0]], 1.8);
    loop(f, 0.5, 0.12, 1.0, 0, 0.0);
  }

  // ═════════ Brooklyn Museum & Botanic Garden ═════════
  {
    const f = at("bkmuseum", 0.3);
    pad(f, 1.5, 1.1, PLAZA);
    // the details: the plaza fountain, bronze figures flanking the door, the lily pool terrace, the rose garden,
    // Eastern Parkway's rows of trees and the subway entrance at the steps
    f.put("cyl", [-0.4, 0.012, 0.45], [0.16, 0.02, 0.16], PAL.water);
    f.put("cyl", [-0.4, 0.04, 0.45], [0.02, 0.06, 0.02], 0xd9cbb4);
    for (const dx of [-0.2, 0.2]) f.put("capsule", [-0.4 + dx, 0.12, 0.25], [0.025, 0.04, 0.025], 0x6b5a4a);
    f.put("box", [0.42, 0.012, 0.44], [0.28, 0.012, 0.16], 0xd9cbb4);
    f.put("box", [0.42, 0.016, 0.44], [0.26, 0.012, 0.14], PAL.water);
    for (let i = 0; i < 8; i++) f.put("sphere", [0.46 + (i % 4) * 0.04, 0.03, 0.0 + Math.floor(i / 4) * 0.06], [0.03, 0.025, 0.03], [0xe8443a, 0xff7eb6, 0xf7c948, 0xffffff][i % 4]);
    for (let i = 0; i < 6; i++) tree(f, -0.7 + i * 0.28, 0.52, 0.08, i % 5);
    f.put("box", [-0.1, 0.012, 0.5], [0.1, 0.02, 0.1], 0x8a8580);
    f.put("glowsphere", [-0.1, 0.06, 0.5], [0.02, 0.02, 0.02], 0x2ec27e);
    // the museum: a Beaux-Arts limestone block with columns, and the glass entrance pavilion out front
    f.put("rbox", [-0.4, 0.2, -0.2], [0.6, 0.4, 0.4], PAL.limestone);
    bands(f, -0.4, 0, -0.2, 0.6, 0.4, 0.4, 0.12, 0.7);
    for (let i = 0; i < 6; i++) f.put("cyl", [-0.62 + i * 0.09, 0.22, 0.012], [0.03, 0.3, 0.03], 0xf1e7d6);
    f.put("box", [-0.4, 0.4, 0.0], [0.6, 0.04, 0.1], PAL.limestone);
    f.put("tri", [-0.4, 0.44, 0.0], [0.62, 0.012, 0.3], PAL.limestone, 0, Math.PI / 2, 0); // the pediment
    f.put("dome", [-0.4, 0.42, -0.2], [0.2, 0.08, 0.2], 0xdfd2ba);
    f.put("box", [-0.4, 0.07, 0.16], [0.5, 0.14, 0.14], 0xb9d4dd); // the glass pavilion
    f.put("box", [-0.4, 0.15, 0.16], [0.52, 0.01, 0.16], 0xd4d4d0);
    for (let i = 0; i < 4; i++) f.put("box", [-0.4, 0.006 + i * 0.012, 0.3 + i * 0.03], [0.5 - i * 0.04, 0.012, 0.03], PAL.limestone); // the steps
    // the garden: the cherry esplanade in two rows, the Japanese pond with its red torii, the conservatory
    f.put("rbox", [0.4, 0.008, 0.0], [0.6, 0.016, 0.9], LAWN);
    for (let i = 0; i < 6; i++) for (const x of [0.22, 0.36]) tree(f, x, -0.38 + i * 0.15, 0.09, 0, "blossom");
    f.put("cyl", [0.55, 0.012, -0.2], [0.26, 0.02, 0.22], PAL.water);
    f.put("box", [0.55, 0.04, -0.12], [0.06, 0.07, 0.012], 0xd9443a); // the torii
    for (const dx of [-0.03, 0.03]) f.put("box", [0.55 + dx, 0.04, -0.12], [0.008, 0.08, 0.008], 0xd9443a);
    f.put("box", [0.55, 0.085, -0.12], [0.09, 0.012, 0.01], 0xd9443a);
    f.put("rbox", [0.58, 0.05, 0.3], [0.2, 0.1, 0.14], 0xb9d4dd); // the conservatory
    f.put("dome", [0.58, 0.1, 0.3], [0.14, 0.06, 0.14], 0xcde6ee);
    for (const [x, z] of [[0.15, 0.4], [0.5, 0.02]]) bench(f, x, z);
    for (const [x, z] of [[-0.7, 0.4], [0.0, 0.45], [0.7, -0.45]]) lamp(f, x, z, 0.14);
    loop(f, 0.3, 0.42, 1.2, 0.35, 0.02);
    line(f, [[-0.4, 0.02, 0.5], [-0.4, 0.02, 0.3]], 0.8);
  }

  // ═════════ Astoria ═════════
  {
    const f = at("astoria", 0);
    pad(f, 1.2, 1.1, STREET);
    // the details: the N/W el on 31st Street with a yellow train, St. Demetrios' blue dome, Kaufman Astoria Studios,
    // the park's running track
    for (let i = 0; i < 5; i++) f.put("box", [0.55, 0.08, -0.45 + i * 0.22], [0.014, 0.16, 0.014], 0x5f6a74);
    f.put("box", [0.55, 0.165, 0.0], [0.12, 0.012, 1.0], 0x7a8290);
    f.put("rbox", [0.55, 0.2, -0.1], [0.07, 0.05, 0.4], 0xf7c948);
    f.put("rbox", [-0.05, 0.1, -0.3], [0.18, 0.2, 0.18], 0xf4ebdd);
    f.put("dome", [-0.05, 0.2, -0.3], [0.16, 0.08, 0.16], 0x2a6fb5);
    f.put("box", [-0.05, 0.3, -0.3], [0.01, 0.05, 0.01], 0xf7c948);
    f.put("rbox", [0.3, 0.1, 0.42], [0.3, 0.2, 0.14], 0xd9cbb4);
    f.put("glow", [0.3, 0.17, 0.492], [0.2, 0.025, 0.006], 0xe8443a);
    f.put("ring", [-0.35, 0.014, -0.15], [0.3, 0.014, 0.16], 0xc9775a, 0, Math.PI / 2, 0);
    // the Hell Gate Bridge's steel arch over Astoria Park and its pool
    f.put("rbox", [-0.35, 0.008, -0.3], [0.5, 0.016, 0.45], LAWN);
    f.put("box", [-0.5, 0.012, -0.38], [0.18, 0.014, 0.1], 0x7fd0e8); // the pool
    f.put("torus", [-0.35, 0.0, -0.45], [0.5, 0.36, 0.5], 0x8a3b2b); // the arch, its lower half under the pad
    for (const x of [-0.6, -0.1]) f.put("box", [x, 0.12, -0.45], [0.05, 0.24, 0.05], 0xb3a796); // the stone towers
    f.put("box", [-0.35, 0.18, -0.45], [0.56, 0.012, 0.04], 0x3b3a42); // the deck
    for (let i = 0; i < 4; i++) tree(f, -0.55 + i * 0.13, -0.12, 0.08, i % 5);
    // Bohemian Hall: the beer garden's long tables under string lights and trees
    f.put("rbox", [0.3, 0.12, -0.3], [0.3, 0.24, 0.2], 0xe8dcc6);
    f.put("hip", [0.3, 0.3, -0.3], [0.32, 0.1, 0.22], 0xa34e34);
    f.put("rbox", [0.3, 0.008, 0.05], [0.5, 0.016, 0.4], 0xc7b08f);
    for (let i = 0; i < 4; i++) f.put("box", [0.12 + i * 0.12, 0.035, 0.05], [0.05, 0.012, 0.32], PAL.wood);
    for (const [x, z] of [[0.1, 0.22], [0.5, 0.22], [0.3, -0.12]]) tree(f, x, z, 0.1, 2);
    for (let i = 0; i < 6; i++) f.put("glowsphere", [0.08 + i * 0.09, 0.14, 0.05], [0.012, 0.012, 0.012], 0xffe2a8);
    // the Museum of the Moving Image's white box with its blue blade; a taverna with the blue awning
    f.put("rbox", [-0.3, 0.1, 0.3], [0.3, 0.2, 0.24], 0xf6f6f3);
    f.put("box", [-0.3, 0.1, 0.42], [0.2, 0.16, 0.012], 0x3aa3e8);
    f.put("glow", [-0.3, 0.17, 0.427], [0.14, 0.02, 0.006], 0xffffff);
    f.put("rbox", [0.05, 0.08, 0.4], [0.16, 0.16, 0.14], 0xfbf4e8);
    f.put("box", [0.05, 0.1, 0.48], [0.16, 0.006, 0.04], 0x2a6fb5, 0, 0.4, 0);
    f.put("box", [0.05, 0.03, 0.5], [0.1, 0.012, 0.03], PAL.wood);
    for (const [x, z] of [[-0.55, 0.45], [0.55, 0.45]]) lamp(f, x, z, 0.14);
    loop(f, 0.45, 0.3, 1.2, 0.05, 0.15);
  }

  // ═════════ Jackson Heights ═════════
  {
    const f = at("jackson", 0);
    pad(f, 1.2, 1.0, STREET);
    // the details: the station's canopy, a sari shop's rack of colour, more carts, 37th Avenue's trees
    f.put("box", [0.3, 0.26, 0.3], [0.3, 0.012, 0.2], 0x3b3a42);
    for (const dx of [-0.13, 0.13]) f.put("box", [0.3 + dx, 0.21, 0.3], [0.01, 0.1, 0.01], 0x3b3a42);
    for (let i = 0; i < 5; i++) f.put("box", [-0.57 + i * 0.03, 0.06, -0.17], [0.02, 0.08, 0.006], [0xe8443a, 0xf7c948, 0x2ec27e, 0x9b5de5, 0xff7eb6][i], 0, 0, 0.1);
    for (const [x, z] of [[-0.3, 0.08], [-0.15, 0.12]]) {
      f.put("rbox", [x, 0.04, z], [0.08, 0.07, 0.06], 0xfbf4e8);
      f.put("box", [x, 0.085, z], [0.09, 0.006, 0.07], x < -0.2 ? 0x2ec27e : PAL.yellow);
    }
    for (let i = 0; i < 4; i++) tree(f, -0.5 + i * 0.3, -0.45, 0.07, i % 5);
    // the 7 train's elevated structure down Roosevelt Avenue, a purple train on it
    for (let i = 0; i < 7; i++) f.put("box", [-0.54 + i * 0.18, 0.08, 0.3], [0.014, 0.16, 0.014], 0x5f6a74);
    f.put("box", [0, 0.165, 0.3], [1.2, 0.012, 0.14], 0x7a8290);
    f.put("rbox", [-0.15, 0.2, 0.3], [0.44, 0.05, 0.08], 0xb933ad); // the 7
    for (let i = 0; i < 5; i++) f.put("win", [-0.33 + i * 0.09, 0.21, 0.341], [0.05, 0.02, 0.006], 0xffffff);
    f.put("box", [0.3, 0.1, 0.3], [0.08, 0.02, 0.12], 0x8a8580); // the station stair
    // Diversity Plaza: tables, umbrellas, the momo carts
    f.put("rbox", [0.3, 0.006, 0.0], [0.5, 0.012, 0.4], 0xd9cbb4);
    for (const [x, z] of [[0.15, -0.08], [0.32, 0.06], [0.45, -0.1]]) {
      f.put("cyl", [x, 0.06, z], [0.008, 0.12, 0.008], 0xffffff);
      f.put("cone", [x, 0.13, z], [0.1, 0.03, 0.1], [PAL.coral, PAL.yellow, PAL.sea][Math.round(x * 10) % 3]);
    }
    for (const [x, z] of [[0.1, 0.12], [0.48, 0.1]]) {
      f.put("rbox", [x, 0.04, z], [0.08, 0.07, 0.06], 0xfbf4e8);
      f.put("box", [x, 0.085, z], [0.09, 0.006, 0.07], PAL.coral);
    }
    // 74th Street's shopfronts: momos, arepas, samosas, saris — awnings in every colour
    for (let i = 0; i < 4; i++) {
      const x = -0.5 + i * 0.2;
      f.put("rbox", [x, 0.11, -0.3], [0.18, 0.22, 0.2], [0xc9775a, 0xe7c8b4, 0xd9cbb4, 0xf4ebdd][i]);
      f.put("box", [x, 0.09, -0.19], [0.18, 0.006, 0.05], [PAL.coral, 0x2ec27e, PAL.yellow, 0x9b5de5][i], 0, 0.4, 0);
      f.put("win", [x, 0.16, -0.199], [0.12, 0.04, 0.006], 0xffffff);
      f.put("glow", [x, 0.05, -0.199], [0.1, 0.02, 0.006], [0xff7eb6, 0xffffff, 0xf7c948, 0x2ec27e][i]);
    }
    // the garden apartments: a brick block with its courtyard trees out front
    f.put("rbox", [0.4, 0.14, -0.3], [0.3, 0.28, 0.26], 0xb86a50);
    bands(f, 0.4, 0, -0.3, 0.3, 0.28, 0.26, 0.09, 0.7);
    for (const [x, z] of [[0.33, -0.1], [0.47, -0.1]]) tree(f, x, z, 0.08, 1);
    for (const [x, z] of [[-0.55, 0.05], [0.0, 0.05]]) lamp(f, x, z, 0.14);
    line(f, [[-0.55, 0.015, 0.1], [0.55, 0.015, 0.1]], 1.8);
    loop(f, 0.25, 0.2, 1.0, 0.3, 0.0);
  }

  // ═════════ Arthur Avenue ═════════
  {
    const f = at("arthur", 0);
    pad(f, 1.2, 1.0, STREET);
    // the details: bunting in the tricolore, a bakery's sign, Fordham's Keating Hall tower up the hill, a bocce court
    for (let i = 0; i < 12; i++) f.put("box", [-0.38 + i * 0.07, 0.24, 0.02], [0.03, 0.025, 0.004], [0x2ec27e, 0xffffff, 0xe8443a][i % 3], 0, 0, 0.3);
    f.put("glow", [-0.33, 0.12, 0.21], [0.12, 0.03, 0.006], 0xf7c948);
    f.put("rbox", [0.5, 0.32, -0.4], [0.16, 0.64, 0.16], 0x9a9088);
    for (const dx of [-0.07, 0.07]) f.put("box", [0.5 + dx, 0.68, -0.4], [0.02, 0.06, 0.02], 0x9a9088);
    f.put("box", [0.5, 0.65, -0.4], [0.17, 0.02, 0.17], 0x6f6a62);
    f.put("box", [0.1, 0.012, 0.47], [0.3, 0.012, 0.06], 0xd8b88a);
    for (const dx of [-0.14, 0.14]) f.put("box", [0.1 + dx, 0.02, 0.47], [0.02, 0.03, 0.06], PAL.wood);
    // the avenue: tenements with shops under striped awnings, cafe tables on the sidewalk, lights strung across
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = -0.33 + i * 0.27, z = side * 0.32, h = 0.3 + (i % 2) * 0.06;
        f.put("rbox", [x, h / 2, z], [0.24, h, 0.22], [0xc9775a, 0xd9cbb4, 0xa0705a, 0xe7c8b4][(i + side + 1) % 4]);
        bands(f, x, 0, z, 0.24, h, 0.22, 0.09, 0.7);
        f.put("box", [x, 0.085, z - side * 0.13], [0.22, 0.006, 0.06], [0x2ec27e, 0xffffff, 0xe8443a][(i + side + 1) % 3], 0, side * 0.4, 0); // the awning
        f.put("box", [x, 0.035, z - side * 0.165], [0.08, 0.012, 0.05], PAL.wood); // a table out front
      }
    for (let i = 0; i < 6; i++) f.put("glowsphere", [-0.38 + i * 0.15, 0.26, 0.0], [0.012, 0.012, 0.012], 0xffe2a8); // the lights across
    f.put("box", [0.0, 0.26, 0], [0.9, 0.004, 0.004], 0x3b3a42);
    // the retail market: the long hall with the green sign; Our Lady of Mount Carmel's tower at the west end
    f.put("rbox", [0.5, 0.1, 0.0], [0.2, 0.2, 0.5], 0xd9cbb4);
    f.put("box", [0.5, 0.21, 0.0], [0.22, 0.02, 0.52], 0xa34e34);
    f.put("glow", [0.395, 0.14, 0.0], [0.006, 0.04, 0.3], 0x2ec27e);
    f.put("rbox", [-0.55, 0.25, -0.05], [0.14, 0.5, 0.14], 0xe8dcc6);
    f.put("cone", [-0.55, 0.56, -0.05], [0.14, 0.12, 0.14], 0x6b5a4a);
    f.put("box", [-0.55, 0.64, -0.05], [0.006, 0.05, 0.006], 0xf7c948); // the cross
    f.put("box", [-0.55, 0.65, -0.05], [0.03, 0.006, 0.006], 0xf7c948);
    for (const [x, z] of [[-0.2, 0.14], [0.2, -0.14]]) lamp(f, x, z, 0.14);
    line(f, [[-0.4, 0.015, 0.0], [0.38, 0.015, 0.0]], 1.6);
    loop(f, 0.3, 0.1, 0.8, 0, 0);
  }

  // ═════════ City Island ═════════
  {
    const f = at("cityisland", 0.2);
    pad(f, 0.7, 1.1, 0xc7b08f);
    // the details: the marina's finger docks, the fishing pier with rods out, the Lobster Box's sign, the museum's cupola
    for (let i = 0; i < 3; i++) f.put("box", [-0.42, 0.01, -0.35 + i * 0.12], [0.1, 0.012, 0.02], 0xb8ad9c);
    f.put("box", [0.4, 0.01, -0.45], [0.14, 0.012, 0.03], 0xb8ad9c);
    for (const x of [0.36, 0.44]) f.put("cyl", [x, 0.04, -0.45], [0.006, 0.08, 0.006], 0x3b3a42, 0, 0, 0.4);
    f.put("glow", [-0.2, 0.1, 0.126], [0.1, 0.03, 0.006], 0x2a6fb5);
    f.put("box", [-0.2, 0.22, -0.18], [0.04, 0.04, 0.04], 0xfbf4e8);
    f.put("hip", [-0.2, 0.26, -0.18], [0.05, 0.03, 0.05], 0x5f6a74);
    // one avenue down the middle, clapboard houses and clam bars, the water on both sides
    f.put("box", [0, 0.004, 0], [0.12, 0.012, 1.0], STREET);
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const z = -0.4 + i * 0.22, x = side * 0.2;
        f.put("rbox", [x, 0.07, z], [0.14, 0.14, 0.14], [0xfbf4e8, 0xbfe0e2, 0xf2b5c6, 0xd9cbb4][(i + side + 1) % 4]);
        f.put("hip", [x, 0.17, z], [0.16, 0.07, 0.16], [0x5f6a74, 0xa34e34][(i + side + 1) % 2]);
      }
    f.put("glow", [0.2, 0.1, -0.325], [0.1, 0.03, 0.006], 0xe8443a); // a clam bar's neon
    // Johnny's Reef at the tip: the deck over the water, picnic tables, umbrellas, gulls
    f.put("box", [0, 0.02, 0.5], [0.5, 0.02, 0.2], 0xb8ad9c);
    for (let i = 0; i < 4; i++) {
      const x = -0.18 + i * 0.12;
      f.put("box", [x, 0.04, 0.5], [0.06, 0.012, 0.1], PAL.wood);
      f.put("cyl", [x, 0.08, 0.5], [0.006, 0.1, 0.006], 0xffffff);
      f.put("cone", [x, 0.14, 0.5], [0.09, 0.03, 0.09], [PAL.coral, PAL.yellow, PAL.sea, 0xffffff][i]);
    }
    for (const [x, z] of [[-0.3, 0.62], [0.28, 0.6]]) f.put("sphere", [x, 0.2, z], [0.02, 0.012, 0.02], 0xffffff); // gulls
    // boats at the docks on both sides, and the little bridge back to the mainland
    for (const [x, z, c] of [[-0.36, -0.1, 0xfbf4e8], [-0.36, 0.15, PAL.coral], [0.36, 0.0, 0x58a6a6], [0.36, 0.28, 0xfbf4e8]] as [number, number, number][]) {
      f.put("rbox", [x, 0.015, z], [0.06, 0.03, 0.14], c);
      f.put("cyl", [x, 0.1, z], [0.006, 0.16, 0.006], 0xffffff);
    }
    f.put("box", [0, 0.03, -0.58], [0.1, 0.02, 0.16], 0x8a8580); // the bridge
    f.put("ring", [0, 0.0, -0.58], [0.2, 0.12, 0.2], 0x8a8580, Math.PI / 2);
    for (const [x, z] of [[-0.1, -0.5], [0.1, 0.2]]) lamp(f, x, z, 0.12);
    for (const [x, z] of [[-0.08, -0.05], [0.09, 0.32], [-0.1, -0.3]]) tree(f, x, z, 0.07, 2);
    line(f, [[0, 0.015, -0.5], [0, 0.015, 0.4]], 1.2);
  }

  // ═════════ Snug Harbor ═════════
  {
    const f = at("snug", 0);
    pad(f, 1.3, 1.1, LAWN);
    // the details: the red-brick music hall behind the row, the fountain on the lawn, the gazebo, a duck pond, the glass house
    f.put("rbox", [0.3, 0.14, -0.48], [0.2, 0.28, 0.14], 0xb86a50);
    f.put("hip", [0.3, 0.32, -0.48], [0.22, 0.08, 0.16], 0x3b3a42);
    f.put("cyl", [0.0, 0.02, 0.1], [0.14, 0.02, 0.14], PAL.water);
    f.put("cyl", [0.0, 0.07, 0.1], [0.02, 0.08, 0.02], 0xd9cbb4);
    f.put("cyl", [0.0, 0.11, 0.1], [0.06, 0.01, 0.06], 0xd9cbb4);
    for (let i = 0; i < 6; i++) f.put("cyl", [Math.cos((i / 6) * Math.PI * 2) * 0.05, 0.05, 0.5 + Math.sin((i / 6) * Math.PI * 2) * 0.05], [0.008, 0.1, 0.008], 0xffffff);
    f.put("cone6", [0.0, 0.12, 0.5], [0.14, 0.05, 0.14], 0x5f6a74);
    f.put("cyl", [0.6, 0.012, -0.05], [0.16, 0.02, 0.12], PAL.water);
    for (const dx of [-0.03, 0.03]) f.put("sphere", [0.6 + dx, 0.02, -0.05], [0.015, 0.012, 0.02], 0xfbf4e8);
    f.put("rbox", [-0.58, 0.05, -0.5], [0.12, 0.1, 0.1], 0xb9d4dd);
    // the Greek Revival row: five white temple fronts with columns, the chapel's green dome behind
    for (let i = 0; i < 5; i++) {
      const x = -0.5 + i * 0.25, h = i === 2 ? 0.3 : 0.24;
      f.put("rbox", [x, h / 2, -0.3], [0.2, h, 0.22], 0xfbfbf7);
      for (let c = 0; c < 4; c++) f.put("cyl", [x - 0.075 + c * 0.05, h / 2, -0.18], [0.016, h, 0.016], 0xffffff);
      f.put("tri", [x, h + 0.03, -0.3], [0.24, 0.012, 0.26], 0xfbfbf7, 0, Math.PI / 2, 0);
      f.put("win", [x, h * 0.45, -0.19], [0.08, 0.06, 0.006], 0xffffff);
    }
    f.put("dome", [0.0, 0.36, -0.3], [0.12, 0.06, 0.12], 0x9fb8a0);
    f.put("box", [0, 0.006, -0.05], [1.2, 0.012, 0.08], PAL.path); // the allee
    for (let i = 0; i < 7; i++) tree(f, -0.54 + i * 0.18, -0.08 + (i % 2) * 0.06, 0.07, i % 5);
    // the Chinese Scholar's Garden: a pond, a red pavilion with the upturned roof, a rockery and a moon gate
    f.put("rbox", [0.35, 0.008, 0.32], [0.55, 0.016, 0.45], 0xd9cbb4);
    f.put("cyl", [0.3, 0.012, 0.32], [0.3, 0.02, 0.22], PAL.water);
    f.put("box", [0.48, 0.06, 0.2], [0.12, 0.1, 0.1], 0xd9443a);
    f.put("hip", [0.48, 0.14, 0.2], [0.18, 0.06, 0.16], 0x3b3a42);
    for (const dx of [-0.08, 0.08]) for (const dz of [-0.07, 0.07]) f.put("box", [0.48 + dx, 0.1, 0.2 + dz], [0.02, 0.012, 0.02], 0x3b3a42, 0, 0, dx * 3);
    f.put("ico", [0.18, 0.04, 0.46], [0.1, 0.07, 0.08], 0x9a9088); // the rockery
    f.put("ring", [0.58, 0.04, 0.45], [0.12, 0.12, 0.12], 0xf4ebdd); // the moon gate
    f.put("box", [0.58, 0.03, 0.45], [0.16, 0.06, 0.02], 0xf4ebdd);
    tree(f, 0.1, 0.25, 0.08, 2, "blossom");
    // the Tuscan Garden's terraces and the hedge maze
    f.put("box", [-0.4, 0.012, 0.3], [0.4, 0.02, 0.4], 0xd8b88a);
    for (let i = 0; i < 3; i++) f.put("box", [-0.4, 0.03 + i * 0.012, 0.3], [0.36 - i * 0.1, 0.012, 0.36 - i * 0.1], LAWN);
    for (let i = 0; i < 4; i++) f.put("box", [-0.4, 0.045, 0.14 + i * 0.1], [0.3, 0.04, 0.02], 0x6f8a62); // hedges
    for (const [x, z] of [[-0.62, 0.1], [0.62, 0.05]]) lamp(f, x, z, 0.14);
    loop(f, 0.55, 0.35, 1.2, 0, 0.05);
  }

  // ═════════ the els: each comes up a ramp out of a tunnel portal onto a steel deck on bents, with stations along it and a
  // bumper block at the terminal; trains run them (city3d-life) ═════════
  const rails = EL_LINES.map(elLine);
  const railNear = (x: number, z: number, r: number) => rails.some((rail) => rail.some((p, i) => i > 0 && segDist(x, z, rail[i - 1], p) < r));
  const railRects: PadRect[] = []; // the corridors under them, kept clear of the infill's lots (streets still run beneath)
  for (const [li, def] of EL_LINES.entries()) {
    const rail = rails[li];
    const DECK = 0x7a8290, STEEL = 0x5f6a74, STONE = 0xc5b5a7;
    const cum = [0];
    for (let i = 1; i < rail.length; i++) cum.push(cum[i - 1] + rail[i].distanceTo(rail[i - 1]));
    const len = cum[cum.length - 1];
    const along = (d: number) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const a = rail[i - 1], b = rail[i], t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, th: Math.atan2(b.z - a.z, b.x - a.x) };
    };
    // shorter deck segments round the curves off; phones keep them longer and skip the walkway railing
    const SEG = mobile ? 0.1 : 0.07, n = Math.ceil(len / SEG), BENT = Math.round(0.3 / SEG);
    let portal = -1;
    for (let i = 0; i < n; i++) {
      const a = along((i * len) / n), b = along(((i + 1) * len) / n);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2, th = Math.atan2(b.z - a.z, b.x - a.x);
      const run = Math.hypot(b.x - a.x, b.z - a.z), l = Math.hypot(run, b.y - a.y), pitch = Math.atan2(b.y - a.y, run);
      const nx = -Math.sin(th), nz = Math.cos(th), ry = -th;
      if (portal < 0 && b.y >= TOP - 0.015) portal = (i * len) / n + ((TOP - 0.015 - a.y) / ((b.y - a.y) || 1)) * (len / n); // where the deck surfaces
      if (my < TOP - 0.005 && !insideIsland(isl(def.island), mx, mz, 0.14)) continue; // the tunnel stays well inside the island: nothing of it pokes out of the cliff into the river
      kit.add("box", [mx, my, mz], [l * 1.06, 0.03, 0.16], DECK, ry, 0, pitch); // the deck
      for (const o of [-0.045, 0.045]) kit.add("box", [mx + nx * o, my + 0.019, mz + nz * o], [l * 1.06, 0.008, 0.014], STEEL, ry, 0, pitch); // the rails
      if (!mobile) kit.add("box", [mx + nx * 0.085, my + 0.035, mz + nz * 0.085], [l * 1.06, 0.04, 0.006], STEEL, ry, 0, pitch); // the walkway railing
      const h = a.y - 0.015 - TOP; // how far the deck's underside is above the ground here
      if (i % BENT === 0 && h > 0.05) {
        // a bent: two columns and the cross beam the deck sits on
        for (const o of [-0.065, 0.065]) kit.add("cyl", [a.x + nx * o, TOP + h / 2, a.z + nz * o], [0.022, h, 0.022], STEEL);
        kit.add("box", [a.x, a.y - 0.028, a.z], [0.03, 0.026, 0.2], STEEL, ry);
      }
      if (my > TOP) railRects.push({ x: mx, z: mz, rot: -th, w: l * 1.1, d: 0.26 });
    }
    // the tunnel portal: a stone arch where the ramp comes out of the ground, wing walls either side, dark inside
    if (portal > 0) {
      const p = along(portal), tx = Math.cos(p.th), tz = Math.sin(p.th), nx = -Math.sin(p.th), nz = Math.cos(p.th), ry = -p.th;
      const at = (u: number, v: number, y: number): V3 => [p.x + tx * u + nx * v, y, p.z + tz * u + nz * v];
      kit.add("box", at(-0.03, 0, TOP + 0.1), [0.012, 0.2, 0.2], 0x2a2524, ry); // the dark of the tunnel
      for (const v of [-0.13, 0.13]) kit.add("box", at(0, v, TOP + 0.12), [0.06, 0.24, 0.06], STONE, ry); // the piers
      kit.add("box", at(0, 0, TOP + 0.25), [0.07, 0.05, 0.32], STONE, ry); // the lintel
      kit.add("box", at(0, 0, TOP + 0.285), [0.09, 0.02, 0.36], 0xd9cbb4, ry); // its coping
      for (const v of [-0.115, 0.115]) kit.add("box", at(0.2, v, TOP + 0.06), [0.4, 0.12, 0.022], STONE, ry); // wing walls along the cut
    }
    // the terminal: a bumper block on the deck at the end of the line
    {
      const e = rail[rail.length - 1], pr = rail[rail.length - 2], th = Math.atan2(e.z - pr.z, e.x - pr.x), tx = Math.cos(th), tz = Math.sin(th);
      kit.add("box", [e.x - tx * 0.03, e.y + 0.035, e.z - tz * 0.03], [0.04, 0.04, 0.11], 0x3b3a42, -th);
      kit.add("box", [e.x - tx * 0.03, e.y + 0.06, e.z - tz * 0.03], [0.05, 0.012, 0.12], PAL.coral, -th); // its red top
    }
    // the stations: a platform under a canopy on one side of the track, a lit sign, a stair tower down to the street
    const q = isl(def.island);
    for (const [lx, lz, side, dir] of def.stops) {
      const [sx, sz] = islandAt(q, lx, lz);
      let best = 0, bd = 1e9;
      for (let d = 0; d <= len; d += 0.02) { const p = along(d); const dd = Math.hypot(p.x - sx, p.z - sz); if (dd < bd) { bd = dd; best = d; } }
      const p = along(best), Y = p.y, th = p.th, tx = Math.cos(th), tz = Math.sin(th), nx = -Math.sin(th) * side, nz = Math.cos(th) * side, ry = -th;
      const at = (u: number, v: number, y: number): V3 => [p.x + tx * u + nx * v, y, p.z + tz * u + nz * v];
      kit.add("box", at(0, 0.1, Y + 0.012), [0.34, 0.014, 0.07], 0xd9cbb4, ry); // the platform
      kit.add("box", at(0, 0.1, Y + 0.115), [0.32, 0.008, 0.09], 0x3b3a42, ry); // the canopy
      for (const u of [-0.14, 0, 0.14]) kit.add("cyl", at(u, 0.125, Y + 0.065), [0.008, 0.1, 0.008], STEEL);
      kit.add("glow", at(0, 0.146, Y + 0.095), [0.12, 0.028, 0.006], def.color, ry); // the line's sign, in its colour
      kit.add("box", at(dir * 0.205, 0.1, TOP + (Y - TOP + 0.01) / 2), [0.07, Y - TOP + 0.01, 0.07], 0xfbf4e8, ry); // the stair tower
      kit.add("box", at(dir * 0.205, 0.1, Y + 0.018), [0.08, 0.008, 0.08], 0x3b3a42, ry);
      kit.add("glow", at(dir * 0.205, 0.136, TOP + 0.03), [0.03, 0.05, 0.004], 0xffe2a8, ry); // the lit doorway
    }
  }

  // ═════════ island furniture: a paved walk around every borough, lamps and trees between the scenes ═════════
  const rnd = mulberry(77);
  for (const island of ISLANDS) {
    // where a borough shares its landmass (Brooklyn with Queens, the Bronx with Westchester) part of its old outline
    // is now an inland seam: the walk, the lamps and the shore trees keep to the stretches that are still shore
    const land = LANDMASSES.find((l) => l.members?.includes(island));
    const interior = (x: number, z: number) => !!land && land.members!.some((m) => m !== island && insideIsland(m, x, z, -0.06));
    const n = 40;
    const ring: (THREE.Vector3 | null)[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const [x, z] = outlineAt(island, a, -0.22);
      ring.push(interior(x, z) ? null : new THREE.Vector3(x, TOP + 0.015, z));
    }
    for (let k = 0; k < n; k++) {
      const p = ring[k], q = ring[(k + 1) % n];
      if (!p || !q) continue;
      const len = Math.hypot(q.x - p.x, q.z - p.z) * 1.05, ang = -Math.atan2(q.z - p.z, q.x - p.x);
      kit.add("box", [(p.x + q.x) / 2, TOP + 0.006, (p.z + q.z) / 2], [len, 0.012, 0.11], 0xf1e7da, ang);
      if (k % 4 === 0 && !nearLandmark(p.x, p.z, 0.75)) {
        const [lx, lz] = outlineAt(island, (k / n) * Math.PI * 2, -0.12);
        kit.add("cyl", [lx, TOP + 0.1, lz], [0.014, 0.2, 0.014], PAL.ink);
        kit.add("glowsphere", [lx, TOP + 0.22, lz], [0.04, 0.04, 0.04], 0xffe2a8);
      }
    }
    if (ring.every(Boolean)) walkPaths.push({ closed: true, weight: 1.6, pts: ring as THREE.Vector3[] });
    else {
      // the shore in arcs, each begun after a gap so none wraps across the seam
      const start = ring.findIndex((p) => !p);
      let run: THREE.Vector3[] = [];
      for (let i = 1; i <= n; i++) {
        const p = ring[(start + i) % n];
        if (p) run.push(p);
        else { if (run.length > 2) walkPaths.push({ closed: false, weight: 1.2, pts: run }); run = []; }
      }
      if (run.length > 2) walkPaths.push({ closed: false, weight: 1.2, pts: run });
    }
    // trees along the shore band; the streets and blocks fill the middle (city3d-infill)
    for (let k = 0; k < 90; k++) {
      const a = rnd() * Math.PI * 2, r = 0.25 + rnd() * 0.04;
      const [x, z] = outlineAt(island, a, -r);
      if (interior(x, z) || nearLandmark(x, z, 0.95) || railNear(x, z, 0.24) || rnd() < 0.45) continue;
      tree(kit.frame(x, TOP, z), 0, 0, 0.13 + rnd() * 0.1, k % 5, rnd() < 0.08 ? "blossom" : "round");
    }
  }
  for (const islet of ISLETS.filter((i) => i.id !== "liberty")) {
    const f = kit.frame(islet.x, TOP, islet.z, islet.rot);
    if (islet.id === "ellis") {
      f.put("rbox", [0, 0.1, 0], [0.5, 0.2, 0.26], PAL.brick);
      f.put("box", [0, 0.21, 0], [0.52, 0.02, 0.28], 0xd9cbb4);
      for (const x of [-0.18, 0.18]) f.put("dome", [x, 0.22, 0], [0.12, 0.1, 0.12], PAL.copper);
      for (const x of [-0.1, 0, 0.1]) f.put("win", [x, 0.1, 0.132], [0.05, 0.1, 0.006], 0xffffff);
    }
    for (let k = 0; k < 7; k++) tree(f, (rnd() - 0.5) * islet.rx * 1.3, (rnd() - 0.5) * islet.rz * 1.3, 0.12 + rnd() * 0.08, k % 5);
  }
  buildInfill(kit, PADS, LANDMARKS.map((l) => ({ x: l.x, z: l.z, radius: l.radius, padded: PADS.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < 0.6) })), mobile, railRects, CLEAR);
  return { walkPaths, spinners, movers, lights };
}

export function nearLandmark(x: number, z: number, extra = 0) {
  return LANDMARKS.some((l) => Math.hypot(l.x - x, l.z - z) < l.radius + extra);
}
/** The point on an island's edge in the direction of a world point, inset a little. */
export function edgeToward(island: Island, p: [number, number], inset = 0): [number, number] {
  const dx = p[0] - island.x, dz = p[1] - island.z;
  const c = Math.cos(-island.rot), s = Math.sin(-island.rot);
  const a = Math.atan2(-dx * s + dz * c, dx * c + dz * s);
  return outlineAt(island, a, -inset);
}
function mulberry(a: number): Rnd {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Water routes between the islands: the orange Staten Island Ferry, the Liberty boat, NYC Ferry up the East River. */
export function ferryRoutes(): { pts: THREE.Vector3[]; color: number; size: number; speed: number }[] {
  const man = isl("manhattan"), st = isl("staten"), lib = isl("liberty");
  const tip = islandAt(man, 0, 5.0); // the Battery, just inside Manhattan's south tip
  const stg = landmarkById.get("stgeorge")!;
  const bb = landmarkById.get("brooklynbridge")!;
  const Y = 0.02;
  const V = (p: [number, number]) => new THREE.Vector3(p[0], Y, p[1]);
  const slipS = edgeToward(st, tip, -0.55), slipM = edgeToward(man, [stg.x, stg.z], -0.3);
  const libDock = edgeToward(lib, tip, -0.35);
  // the East River boat runs from the Brooklyn Bridge up to Roosevelt Island's east shore: the channel past it to LIC is too tight for a ferry
  const eastA = edgeToward(man, [bb.x, bb.z], -0.4), eastB = edgeToward(isl("roosevelt"), [3.9, -0.3], -0.3);
  const mid = (a: [number, number], b: [number, number], k: number, push: [number, number]): [number, number] => [a[0] + (b[0] - a[0]) * k + push[0], a[1] + (b[1] - a[1]) * k + push[1]];
  // the routes sweep rather than run straight: a few bends, then two rounds of corner-cutting
  const smooth = (pts: THREE.Vector3[]) => {
    for (let r = 0; r < 2; r++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        if (i) out.push(pts[i].clone().lerp(pts[i + 1], 0.25));
        if (i < pts.length - 2) out.push(pts[i].clone().lerp(pts[i + 1], 0.75));
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  };
  const libA = edgeToward(man, libDock, -0.35);
  return [
    { pts: smooth([V(slipM), V(mid(slipM, slipS, 0.3, [0.6, -0.1])), V(mid(slipM, slipS, 0.7, [0.3, 0.2])), V(slipS)]), color: 0xf28a2e, size: 1.2, speed: 0.35 },
    { pts: smooth([V(slipS), V(mid(slipS, slipM, 0.3, [-0.4, 0.3])), V(mid(slipS, slipM, 0.7, [-0.2, 0.1])), V(slipM)]), color: 0xf28a2e, size: 1.2, speed: 0.35 },
    // the Liberty boat: a short hop across the channel with a bow out toward the harbor
    { pts: smooth([V(libA), V(mid(libA, libDock, 0.5, [0.25, 0.25])), V(libDock)]), color: 0xfbf4e8, size: 1.1, speed: 0.28 },
    { pts: smooth([V(eastA), V([2.05, 2.75]), V([2.6, 1.6]), V([3.2, 0.6]), V(eastB)]), color: 0x2a6fb5, size: 1.0, speed: 0.4 }, // up the East River between Manhattan and Brooklyn's tip, then Queens
  ];
}
