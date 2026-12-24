// Velmora world data: districts, roads, buildings, landmarks, quests.
// Everything is generated from one fixed seed so every visit (and every
// screenshot) shows the same coast. Coordinates: x east, z south, metres.

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const WORLD = { minX: -330, maxX: 330, minZ: -300, maxZ: 300 };

export const DISTRICTS = [
  { id: "port",    name: "Port Sable",    x: -210, z: 150,  r: 95,  ground: "#b99a68", accent: "#2e7fa8" },
  { id: "flats",   name: "Mirror Flats",  x: -60,  z: 215,  r: 85,  ground: "#9fc6ba", accent: "#57b8a6" },
  { id: "kite",    name: "Kite Fields",   x: 60,   z: 60,   r: 100, ground: "#7cab52", accent: "#e0a83c" },
  { id: "ochre",   name: "Ochre Steps",   x: 215,  z: 140,  r: 85,  ground: "#c98a4a", accent: "#b5542c" },
  { id: "pine",    name: "Pinewatch",     x: -150, z: -130, r: 105, ground: "#5d8a4e", accent: "#2f6b46" },
  { id: "spire",   name: "Crown Spire",   x: 170,  z: -165, r: 95,  ground: "#98928a", accent: "#7a5fa8" },
];

// Road graph: nodes are junctions / district hearts, edges are drivable roads.
export const ROAD_NODES = {
  port: [-210, 150], flats: [-60, 215], kite: [60, 60], ochre: [215, 140],
  pine: [-150, -130], spire: [170, -165], cross: [-40, 40], bridge: [95, -55],
  shore: [-215, 20], steps: [150, 30],
};
export const ROAD_EDGES = [
  ["port", "flats"], ["flats", "kite"], ["kite", "ochre"], ["port", "shore"],
  ["shore", "pine"], ["pine", "cross"], ["cross", "kite"], ["cross", "bridge"],
  ["bridge", "spire"], ["bridge", "steps"], ["steps", "ochre"], ["kite", "steps"],
  ["port", "cross"], ["pine", "spire"],
];

const WALLS = ["#f2e3c2", "#e8cf9f", "#dfe9e4", "#f0d7b8", "#e4e0f2", "#f6e8d8"];
const ROOFS = ["#b5542c", "#2e7fa8", "#7a5fa8", "#2f6b46", "#c9862e", "#94502e"];

function ringBuildings(rng, district, count, list, colliders) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.5;
    const rad = 36 + rng() * (district.r - 52);
    const x = district.x + Math.cos(a) * rad;
    const z = district.z + Math.sin(a) * rad * 0.82;
    const w = 8 + rng() * 7, d = 8 + rng() * 6;
    const h = 6 + rng() * 9 + (district.id === "spire" ? 6 : 0);
    const b = {
      x, z, w, d, h, yaw: Math.round(rng() * 3) * Math.PI / 2 + (rng() - 0.5) * 0.3,
      wall: WALLS[Math.floor(rng() * WALLS.length)],
      roof: ROOFS[Math.floor(rng() * ROOFS.length)],
      district: district.id,
    };
    list.push(b);
    colliders.push({ x, z, r: Math.max(w, d) * 0.52 });
  }
}

export function buildWorld() {
  const rng = makeRng(20261224);
  const buildings = [], colliders = [], trees = [], lamps = [], stalls = [], rocks = [];
  for (const d of DISTRICTS) {
    ringBuildings(rng, d, d.id === "port" ? 13 : 10, buildings, colliders);
  }
  // Pine forest + scattered trees everywhere green.
  for (let i = 0; i < 240; i++) {
    const pine = i < 130;
    const cx = pine ? -150 : (rng() * 560 - 280);
    const cz = pine ? -130 : (rng() * 480 - 240);
    const x = cx + (rng() - 0.5) * (pine ? 190 : 60);
    const z = cz + (rng() - 0.5) * (pine ? 170 : 60);
    if (Math.abs(x) > 320 || Math.abs(z) > 290) continue;
    trees.push({ x, z, s: 0.8 + rng() * 0.9, pine, hue: rng() });
  }
  for (let i = 0; i < 60; i++) {
    rocks.push({ x: rng() * 620 - 310, z: rng() * 560 - 280, s: 0.7 + rng() * 2.2, a: rng() * 6.28 });
  }
  // Market stalls around Port Sable and Kite Fields hearts.
  for (const c of [DISTRICTS[0], DISTRICTS[2]]) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      stalls.push({
        x: c.x + Math.cos(a) * 17, z: c.z + Math.sin(a) * 14,
        yaw: -a, color: ROOFS[i % ROOFS.length],
      });
    }
  }
  // Road lamps along every edge.
  for (const [a, b] of ROAD_EDGES) {
    const [ax, az] = ROAD_NODES[a], [bx, bz] = ROAD_NODES[b];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / 34);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      lamps.push({ x: ax + (bx - ax) * t + 5, z: az + (bz - az) * t + 3 });
    }
  }
  // Tide-glass shards to collect (12, spread over the whole coast).
  const shardSpots = [
    [-95, 235], [-30, 195], [-75, 175], [30, 110], [95, 25], [180, 95],
    [245, 170], [-185, -70], [-110, -185], [60, -95], [150, -120], [205, -205],
  ];
  const shards = shardSpots.map(([x, z], i) => ({ id: i, x, z, taken: false }));
  return { buildings, colliders, trees, lamps, stalls, rocks, shards };
}

export const LANDMARKS = [
  { id: "lighthouse", name: "Sable Lighthouse", x: -292, z: 196 },
  { id: "crane",      name: "Harbor Crane",     x: -238, z: 118 },
  { id: "windmill",   name: "Kite Windmill",    x: 88,   z: 18 },
  { id: "arch",       name: "Ochre Arch",       x: 238,  z: 108 },
  { id: "watchtower", name: "Pinewatch Tower",  x: -178, z: -168 },
  { id: "spire",      name: "Crown Spire",      x: 178,  z: -178 },
  { id: "bridge",     name: "Glass Bridge",     x: 95,   z: -55 },
  { id: "mirror",     name: "Mirror Lake",      x: -58,  z: 228 },
];

export const NPC_DEFS = [
  { name: "Mira",  role: "chart-keeper", home: [-226, 132], color: "#2e7fa8", quest: 0 },
  { name: "Tobin", role: "kite-mender",  home: [74, 34],    color: "#e0a83c", quest: 2 },
  { name: "Sella", role: "ferrywoman",   home: [-196, 168], color: "#57b8a6" },
  { name: "Bram", role: "baker",       home: [-192, 138], color: "#b5542c" },
  { name: "Ivo",   role: "glass-diver",  home: [-70, 205],  color: "#3c8fb8" },
  { name: "Nadia", role: "step-runner",  home: [202, 128],  color: "#c95f8a" },
  { name: "Old Fen", role: "forester",   home: [-140, -118], color: "#2f6b46" },
  { name: "Rune",  role: "spire-keeper", home: [164, -152], color: "#7a5fa8", quest: 5 },
  { name: "Pia",   role: "busker",       home: [48, 74],    color: "#d97b3c" },
  { name: "Garr",  role: "trike-smith",  home: [228, 156],  color: "#8a6a4a" },
];

// The festival quest chain. kind: talk | collect | checkpoint | use
export const QUESTS = [
  { title: "The Tide-Chart", kind: "talk", npc: "Mira", x: -226, z: 132,
    text: "Talk to Mira the chart-keeper by the harbor crane in Port Sable." },
  { title: "Glass for the Kite", kind: "collect", need: 3, x: -60, z: 215,
    text: "Gather 3 shards of tide-glass from the Mirror Flats shallows." },
  { title: "The Kite-Mender", kind: "talk", npc: "Tobin", x: 74, z: 34,
    text: "Carry the tide-glass to Tobin at the Kite Windmill." },
  { title: "Ride the Ochre Road", kind: "checkpoint", x: 215, z: 140,
    text: "Ride the sail-trike (F) through the golden ring at Ochre Steps." },
  { title: "The Glass Bridge", kind: "checkpoint", x: 95, z: -55,
    text: "Cross the Glass Bridge checkpoint on the road to Crown Spire." },
  { title: "Keeper of the Spire", kind: "talk", npc: "Rune", x: 164, z: -152,
    text: "Give the mended signal-kite to Rune, keeper of Crown Spire." },
  { title: "Fly the Signal-Kite", kind: "use", x: 178, z: -178,
    text: "Climb to the spire platform and press E to fly the signal-kite." },
  { title: "Festival at Port Sable", kind: "checkpoint", x: -210, z: 150,
    text: "The kite is flying! Ride home to the festival ring in Port Sable." },
];

export function districtAt(x, z) {
  let best = null, bestD = 1e9;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return bestD < best.r + 30 ? best : { name: "the Salt Roads" };
}

// Shortest road route (Dijkstra over ROAD_NODES) for the golden route line.
export function routeTo(x, z) {
  const names = Object.keys(ROAD_NODES);
  const dist = {}, prev = {};
  for (const n of names) dist[n] = Infinity;
  let start = names[0], sd = 1e18;
  for (const n of names) {
    const [nx, nz] = ROAD_NODES[n];
    const d = (nx - x) ** 2 + (nz - z) ** 2;
    if (d < sd) { sd = d; start = n; }
  }
  dist[start] = 0;
  const done = new Set();
  while (done.size < names.length) {
    let u = null, ud = Infinity;
    for (const n of names) if (!done.has(n) && dist[n] < ud) { ud = dist[n]; u = n; }
    if (u === null) break;
    done.add(u);
    for (const [a, b] of ROAD_EDGES) {
      const v = a === u ? b : b === u ? a : null;
      if (!v) continue;
      const w = Math.hypot(ROAD_NODES[a][0] - ROAD_NODES[b][0], ROAD_NODES[a][1] - ROAD_NODES[b][1]);
      if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
    }
  }
  return { dist, prev, start };
}

export function routePoints(fromX, fromZ, toX, toZ) {
  const names = Object.keys(ROAD_NODES);
  let end = names[0], ed = 1e18;
  for (const n of names) {
    const [nx, nz] = ROAD_NODES[n];
    const d = (nx - toX) ** 2 + (nz - toZ) ** 2;
    if (d < ed) { ed = d; end = n; }
  }
  const { prev, start } = routeTo(fromX, fromZ);
  const chain = [end];
  let cur = end;
  while (cur !== start && prev[cur]) { cur = prev[cur]; chain.push(cur); }
  chain.reverse();
  const pts = [[fromX, fromZ]];
  for (const n of chain) pts.push(ROAD_NODES[n]);
  pts.push([toX, toZ]);
  return pts;
}
