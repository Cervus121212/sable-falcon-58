// Velmora — Roads of the Glass Coast. An open-world errand across six
// districts: walk or ride the sail-trike, follow the golden route, finish
// the festival quest chain. Keyboard + mouse, no network, no library.

import { Renderer, palette, shade } from "./engine.js";
import {
  buildWorld, districtAt, routePoints, DISTRICTS, LANDMARKS, NPC_DEFS,
  QUESTS, ROAD_EDGES, ROAD_NODES, WORLD,
} from "./world.js";
import {
  drawPerson, drawTrike, drawCart, drawTree, drawStall, drawLamp, drawBoat,
  drawLighthouse, drawCrane, drawWindmill, drawArch, drawWatchtower,
  drawSpire, drawBridge,
} from "./actors.js";
import {
  drawCompass, drawMapCanvas, updateQuestPanel, setPrompt, toast,
  tickToast, updateStatus,
} from "./hud.js";

const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const canvas = document.getElementById("view");
const r = new Renderer(canvas);
const world = buildWorld();

const state = {
  clock: 0,
  hour: 9.2,
  started: !!shotMode,
  player: { x: -196, z: 158, yaw: -0.7, walk: 0, moving: false },
  camYaw: -0.7, camPitch: 0.40, camDist: 17,
  trike: { x: -188, z: 166, yaw: 0.9, speed: 0 },
  riding: false, speed: 0,
  questIndex: 0, questProgress: 0, coins: 0, shardCount: 0,
  kiteFlying: false, finished: false,
  route: [], districtName: "Port Sable",
  npcs: NPC_DEFS.map((d, i) => ({
    ...d, x: d.home[0], z: d.home[1], yaw: i * 0.9, walk: 0,
    tx: d.home[0], tz: d.home[1], wait: i * 1.7,
  })),
  carts: [
    { edge: ["port", "flats"], t: 0.25, dir: 1, color: "#b5542c" },
    { edge: ["kite", "ochre"], t: 0.6, dir: -1, color: "#2e7fa8" },
    { edge: ["cross", "bridge"], t: 0.4, dir: 1, color: "#7a5fa8" },
    { edge: ["shore", "pine"], t: 0.75, dir: -1, color: "#2f6b46" },
  ],
  boats: [
    { x: -262, z: 128, yaw: 0.6, color: "#b5542c" },
    { x: -248, z: 186, yaw: -0.4, color: "#2e7fa8" },
    { x: -282, z: 96, yaw: 1.2, color: "#e0a83c" },
  ],
};
const quest = () => QUESTS[Math.min(state.questIndex, QUESTS.length - 1)];

// ---- Input -----------------------------------------------------------------
const keys = new Set();
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyM") toggleMap();
  if (e.code === "KeyT") { state.hour = state.hour < 12 ? 17.6 : state.hour < 19 ? 20.4 : 8.6; }
  if (e.code === "KeyF") toggleRide();
  if (e.code === "KeyE") interact();
  if (["ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));

let dragging = false, lastMX = 0, lastMY = 0;
canvas.addEventListener("mousedown", (e) => { dragging = true; lastMX = e.clientX; lastMY = e.clientY; });
addEventListener("mouseup", () => { dragging = false; });
addEventListener("mousemove", (e) => {
  if (!dragging) return;
  state.camYaw -= (e.clientX - lastMX) * 0.0052;
  state.camPitch = Math.max(0.12, Math.min(1.05, state.camPitch + (e.clientY - lastMY) * 0.004));
  lastMX = e.clientX; lastMY = e.clientY;
});
canvas.addEventListener("wheel", (e) => {
  state.camDist = Math.max(9, Math.min(34, state.camDist + Math.sign(e.deltaY) * 2.2));
}, { passive: true });

document.getElementById("startBtn").addEventListener("click", startGame);
function startGame() {
  state.started = true;
  document.getElementById("start").style.display = "none";
  toast("☀ Welcome to Velmora — follow the golden route ◆", state.clock);
}
if (shotMode) document.getElementById("start").style.display = "none";

let mapOpen = false;
function toggleMap() {
  mapOpen = !mapOpen;
  document.getElementById("bigmap").style.display = mapOpen ? "block" : "none";
}

// ---- Game logic ------------------------------------------------------------
function toggleRide() {
  if (!state.started) return;
  if (state.riding) {
    state.riding = false;
    state.player.x = state.trike.x + Math.cos(state.trike.yaw) * 2.4;
    state.player.z = state.trike.z + Math.sin(state.trike.yaw) * 2.4;
    state.speed = 0;
    toast("You hop off the sail-trike.", state.clock);
  } else if (Math.hypot(state.player.x - state.trike.x, state.player.z - state.trike.z) < 6) {
    state.riding = true;
    state.camDist = Math.max(state.camDist, 20);
    toast("⛵ Riding the sail-trike — W/S throttle, A/D steer, F hop off.", state.clock);
  }
}

function advanceQuest(message) {
  state.coins += 12;
  state.questIndex++;
  state.questProgress = 0;
  if (state.questIndex >= QUESTS.length) {
    state.finished = true;
    toast("🎉 FESTIVAL! The signal-kite flies and Port Sable celebrates. You win Velmora!", state.clock);
  } else {
    toast(`✓ ${message}  (+12 shells)`, state.clock);
  }
  refreshRoute();
}

function interact() {
  if (!state.started || state.finished) return;
  const q = quest();
  const d = Math.hypot(state.player.x - q.x, state.player.z - q.z);
  if (q.kind === "talk" && d < 7) {
    const lines = {
      Mira: "Mira: “The tide-chart is ready — but the kite needs tide-glass. Mirror Flats, south-east!”",
      Tobin: "Tobin: “Fine glass! The signal-kite is mended. Ride it east, through Ochre Arch!”",
      Rune: "Rune: “A true kite. Take it to the spire platform and let the coast see it.”",
    };
    advanceQuest(lines[q.npc] || "Done!");
  } else if (q.kind === "use" && d < 12) {
    state.kiteFlying = true;
    advanceQuest("The signal-kite climbs over Crown Spire!");
  } else {
    // Friendly chatter from whoever is near.
    const npc = state.npcs.find((n) => Math.hypot(n.x - state.player.x, n.z - state.player.z) < 6);
    if (npc) toast(`${npc.name} the ${npc.role}: “Lovely day on the Glass Coast, traveller.”`, state.clock);
  }
}

function refreshRoute() {
  const q = quest();
  state.route = routePoints(state.player.x, state.player.z, q.x, q.z);
}
refreshRoute();
let routeTimer = 0;

function collide(x, z, radius) {
  for (const c of world.colliders) {
    const dx = x - c.x, dz = z - c.z;
    const d = Math.hypot(dx, dz), min = c.r + radius;
    if (d > 0.001 && d < min) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
  }
  x = Math.max(WORLD.minX + 6, Math.min(WORLD.maxX - 6, x));
  z = Math.max(WORLD.minZ + 6, Math.min(WORLD.maxZ - 6, z));
  return [x, z];
}

function update(dt) {
  state.clock += dt;
  if (!shotMode) state.hour = (state.hour + dt * 0.012) % 24;
  const p = state.player;

  if (state.started && !mapOpen) {
    if (state.riding) {
      const t = state.trike;
      const throttle = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0)
        - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
      const steer = (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0)
        - (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0);
      t.speed += throttle * 15 * dt;
      t.speed -= t.speed * 0.55 * dt;
      t.speed = Math.max(-8, Math.min(27, t.speed));
      t.yaw += steer * dt * (0.55 + Math.min(1, Math.abs(t.speed) / 18)) * Math.sign(t.speed || 1);
      t.x += Math.sin(t.yaw) * t.speed * dt;
      t.z += -Math.cos(t.yaw) * t.speed * dt;
      [t.x, t.z] = collide(t.x, t.z, 1.6);
      p.x = t.x; p.z = t.z; p.yaw = t.yaw;
      state.speed = t.speed;
      state.camYaw += shortestAngle(t.yaw - state.camYaw) * Math.min(1, dt * 1.6);
    } else {
      const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0)
        - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
      const side = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0)
        - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
      const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const speed = sprint ? 12.5 : 7.2;
      p.moving = fwd !== 0 || side !== 0;
      if (p.moving) {
        const moveYaw = state.camYaw + Math.atan2(side, fwd);
        p.yaw += shortestAngle(moveYaw - p.yaw) * Math.min(1, dt * 11);
        p.x += Math.sin(moveYaw) * speed * dt;
        p.z += -Math.cos(moveYaw) * speed * dt;
        [p.x, p.z] = collide(p.x, p.z, 0.8);
        p.walk += dt * (sprint ? 13 : 9.5);
        state.speed = speed;
      } else state.speed = 0;
    }
  }

  // NPCs stroll around their home corners.
  for (const n of state.npcs) {
    const dx = n.tx - n.x, dz = n.tz - n.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.2) {
      n.wait -= dt;
      if (n.wait <= 0) {
        const a = Math.sin(state.clock * 0.37 + n.home[0]) * 6.28;
        n.tx = n.home[0] + Math.cos(a) * 13;
        n.tz = n.home[1] + Math.sin(a) * 11;
        n.wait = 2 + (Math.abs(Math.sin(n.home[1] * 3)) * 4);
      }
    } else {
      n.yaw = Math.atan2(dx, -dz);
      n.x += (dx / d) * 2.1 * dt;
      n.z += (dz / d) * 2.1 * dt;
      n.walk += dt * 7;
    }
  }
  // Traffic carts loop their road edges.
  for (const cart of state.carts) {
    const [ax, az] = ROAD_NODES[cart.edge[0]], [bx, bz] = ROAD_NODES[cart.edge[1]];
    const len = Math.hypot(bx - ax, bz - az);
    cart.t += (cart.dir * 6.5 * dt) / len;
    if (cart.t > 0.96) { cart.t = 0.96; cart.dir = -1; }
    if (cart.t < 0.04) { cart.t = 0.04; cart.dir = 1; }
    cart.x = ax + (bx - ax) * cart.t + 3.2;
    cart.z = az + (bz - az) * cart.t + 1.5;
    cart.yaw = Math.atan2((bx - ax) * cart.dir, -(bz - az) * cart.dir);
  }

  // Shards: walk or ride over them.
  for (const s of world.shards) {
    if (!s.taken && Math.hypot(p.x - s.x, p.z - s.z) < 3.2) {
      s.taken = true;
      state.shardCount++;
      state.coins += 4;
      const q = quest();
      if (q.kind === "collect") {
        state.questProgress = Math.min(1, state.shardCount / q.need);
        if (state.shardCount >= q.need) advanceQuest("Three tide-glass shards gathered!");
        else toast(`✦ Tide-glass ${state.shardCount}/${q.need} for the kite.`, state.clock);
      } else toast(`✦ Tide-glass shard! (${state.shardCount}/12)`, state.clock);
    }
  }
  // Checkpoint quests complete by entering the golden ring.
  const q = quest();
  if (!state.finished && q.kind === "checkpoint"
      && Math.hypot(p.x - q.x, p.z - q.z) < 11) {
    advanceQuest(q.title + " — checkpoint reached!");
  }
  routeTimer -= dt;
  if (routeTimer <= 0) { refreshRoute(); routeTimer = 1.2; }
  state.districtName = districtAt(p.x, p.z).name;
  tickToast(state.clock);
}

function shortestAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ---- World drawing ---------------------------------------------------------
function drawGround() {
  const sun = r.pal.sun;
  // Sea and land as tiles: one giant quad would be dropped whole when the
  // camera stands inside it, so tile both planes and let tiles clip singly.
  const tilePlane = (x0, z0, x1, z1, n, y, color, bias) => {
    const dx = (x1 - x0) / n, dz = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const tx = x0 + i * dx, tz = z0 + j * dz;
        if (Math.hypot(tx + dx / 2 - state.player.x, tz + dz / 2 - state.player.z) > 780) continue;
        r.quad(tx, tz, tx + dx, tz, tx + dx, tz + dz, tx, tz + dz, y, color,
          { maxDist: 1500, bias, noFog: true });
      }
    }
  };
  tilePlane(-950, -950, 950, 950, 10, -0.55, shade("#2e7fa8", sun), 6000);
  tilePlane(-335, -305, 335, 305, 10, 0, shade("#6d9c52", sun), 5000);
  // Sandy coast rim.
  r.quad(-335, 268, 335, 268, 335, 305, -335, 305, 0.04, shade("#e3cf9e", sun), { maxDist: 900, bias: 4500, noFog: true });
  r.quad(-335, -305, -298, -305, -298, 305, -335, 305, 0.04, shade("#e3cf9e", sun), { maxDist: 900, bias: 4500, noFog: true });
  // District ground tints.
  for (const d of DISTRICTS) {
    r.disc(d.x, d.z, d.r * 0.92, 0.07, shade(d.ground, sun), { maxDist: 760, bias: 4000, noFog: true });
    r.disc(d.x, d.z, 15, 0.12, shade("#e8d9ae", sun), { maxDist: 500, bias: 3800, noFog: true });
  }
  // Mirror Lake + river.
  const lakePts = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    lakePts.push([-58 + Math.cos(a) * 54, 0.16, 228 + Math.sin(a) * 31]);
  }
  r.face(lakePts, shade("#8fd0e4", sun), { alpha: 0.92, maxDist: 700 });
  const river = [[30, -210], [70, -120], [95, -55], [120, 40], [150, 150], [215, 250]];
  for (let i = 0; i < river.length - 1; i++) {
    const [ax, az] = river[i], [bx, bz] = river[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const nx = (-dz / len) * 8, nz = (dx / len) * 8;
    r.quad(ax + nx, az + nz, ax - nx, az - nz, bx - nx, bz - nz, bx + nx, bz + nz,
      0.14, shade("#7fc4de", sun), { alpha: 0.9, maxDist: 700, bias: 3600, noFog: true });
  }
  // Roads with pale centres.
  for (const [a, b] of ROAD_EDGES) {
    const [ax, az] = ROAD_NODES[a], [bx, bz] = ROAD_NODES[b];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const nx = (-dz / len) * 5.2, nz = (dx / len) * 5.2;
    r.quad(ax + nx, az + nz, ax - nx, az - nz, bx - nx, bz - nz, bx + nx, bz + nz,
      0.2, shade("#cbb489", sun), { maxDist: 760, bias: 3400, noFog: true });
    const mx = (-dz / len) * 0.55, mz = (dx / len) * 0.55;
    r.quad(ax + mx, az + mz, ax - mx, az - mz, bx - mx, bz - mz, bx + mx, bz + mz,
      0.24, shade("#f4e8c4", sun), { maxDist: 560, bias: 3300, noFog: true });
  }
  // Distant mountain ring.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const mx = Math.cos(a) * 560, mz = Math.sin(a) * 520;
    const h = 70 + ((i * 37) % 55);
    r.cone(mx, mz, 105, h, i % 2 ? "#6d84a0" : "#7d94ae", -2, 6);
    r.cone(mx, mz, 34, h * 0.34, "#eef4fa", h * 0.66, 6);
  }
}

function drawRoute() {
  const q = quest();
  // Golden chevrons along the route, bobbing.
  const pts = state.route;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.floor(len / 13);
    const yaw = Math.atan2(bx - ax, -(bz - az));
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const camD = Math.hypot(x - r.cam.x, z - r.cam.z);
      if (Math.hypot(x - state.player.x, z - state.player.z) > 150 || camD < 9) continue;
      const bob = 1.1 + Math.sin(state.clock * 3 + k) * 0.35;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const tip = [x + s * 2.2, bob, z - c * 2.2];
      const l = [x - c * 1.5 - s * 1.1, bob, z - s * 1.5 + c * 1.1];
      const rr = [x + c * 1.5 - s * 1.1, bob, z + s * 1.5 + c * 1.1];
      r.face([tip, l, [x, bob, z]], "#ffd98c", { glow: true, alpha: 0.92 });
      r.face([tip, [x, bob, z], rr], "#ffb84d", { glow: true, alpha: 0.92 });
    }
  }
  // Waypoint beam + floating diamond at the quest target.
  const bob = 7.5 + Math.sin(state.clock * 2.4) * 1.1;
  r.cylinder(q.x, q.z, 1.5, 46, "#ffd98c", 0, 8);
  r.face([[q.x, bob + 3.4, q.z], [q.x + 2.1, bob, q.z], [q.x, bob - 3.4, q.z], [q.x - 2.1, bob, q.z]],
    "#ffd98c", { glow: true, maxDist: 900 });
  r.disc(q.x, q.z, 10.5, 0.3, "#ffd98c", { alpha: 0.3, glow: true });
  r.label(q.x, bob + 6.4, q.z, "◆ " + q.title, "#ffd98c", 16);
}

function drawWorld() {
  const p = state.player;
  const near = (x, z, d) => Math.hypot(x - p.x, z - p.z) < d;
  drawGround();
  const camClear = (x, z, d = 10) => Math.hypot(x - r.cam.x, z - r.cam.z) > d;
  for (const b of world.buildings) if (near(b.x, b.z, 430) && camClear(b.x, b.z)) r.box(b.x, b.z, b.w, b.d, b.h, b.wall, b.roof, b.yaw, 0);
  for (const t of world.trees) if (near(t.x, t.z, 330) && camClear(t.x, t.z, 14)) drawTree(r, t);
  for (const rock of world.rocks) if (near(rock.x, rock.z, 260)) r.cone(rock.x, rock.z, rock.s * 1.6, rock.s * 1.7, "#8f8a82", 0, 6);
  for (const s of world.stalls) if (near(s.x, s.z, 300)) drawStall(r, s);
  for (const l of world.lamps) if (near(l.x, l.z, 280)) drawLamp(r, l);
  for (const boat of state.boats) drawBoat(r, boat.x, boat.z, boat.yaw, boat.color, state.clock);
  drawLighthouse(r, -292, 196, state.clock);
  drawCrane(r, -238, 118);
  drawWindmill(r, 88, 18, state.clock);
  drawArch(r, 238, 108);
  drawWatchtower(r, -178, -168);
  drawSpire(r, 178, -178, state.kiteFlying, state.clock);
  drawBridge(r, 95, -55);
  // District name signs floating over each heart.
  for (const d of DISTRICTS) r.label(d.x, 26, d.z, d.name, "#ffffff", 17);
  // Shards sparkle.
  for (const s of world.shards) {
    if (s.taken || !near(s.x, s.z, 240)) continue;
    const bob = 1.7 + Math.sin(state.clock * 3.2 + s.id * 1.7) * 0.45;
    r.face([[s.x, bob + 1.5, s.z], [s.x + 0.95, bob, s.z], [s.x, bob - 1.5, s.z], [s.x - 0.95, bob, s.z]],
      "#7fe8d8", { glow: true });
    r.disc(s.x, s.z, 1.7, 0.28, "#7fe8d8", { alpha: 0.35, glow: true });
  }
  for (const cart of state.carts) if (cart.x !== undefined) drawCart(r, cart.x, cart.z, cart.yaw, cart.color);
  for (const n of state.npcs) {
    if (!near(n.x, n.z, 320)) continue;
    drawPerson(r, n.x, n.z, n.yaw, n.color, n.walk, 1.02);
    r.label(n.x, 4.1, n.z, `${n.name} · ${n.role}`, "#fff3d6", 13);
  }
  drawTrike(r, state.trike.x, state.trike.z, state.trike.yaw, state.trike.speed);
  if (state.riding) {
    drawPerson(r, p.x, p.z, p.yaw, "#c93c3c", 0, 1.05, "#ffd98c");
  } else {
    drawPerson(r, p.x, p.z, p.yaw, "#c93c3c", p.moving ? p.walk : 0, 1.05, "#ffd98c");
    r.label(p.x, 4.3, p.z, "YOU · kite-runner", "#ffe2ae", 13);
  }
  drawRoute();
}

// ---- Frame -----------------------------------------------------------------
function frame() {
  r.resize();
  const p = state.player;
  const hourT = state.hour < 6 ? 1.12 : state.hour < 8 ? (state.hour - 6) / 8
    : state.hour < 17 ? 0.25 + (state.hour - 8) / 18
    : state.hour < 20 ? 0.75 + (state.hour - 17) / 13 : 1.12;
  r.pal = palette(Math.min(1.15, hourT));
  const back = state.camDist;
  r.cam.x = p.x - Math.sin(state.camYaw) * Math.cos(state.camPitch) * back;
  r.cam.z = p.z + Math.cos(state.camYaw) * Math.cos(state.camPitch) * back;
  r.cam.y = 3.2 + Math.sin(state.camPitch) * back;
  r.cam.yaw = state.camYaw;
  r.cam.pitch = state.camPitch * 0.82;
  r.drawSky(Math.min(1.15, hourT));
  drawWorld();
  r.flush();

  // HUD
  const q = quest();
  const qDist = Math.hypot(p.x - q.x, p.z - q.z);
  const bearing = ((Math.atan2(q.x - p.x, -(q.z - p.z)) * 180 / Math.PI) + 360) % 360;
  drawCompass(state.camYaw, bearing);
  const mapState = { ...state, quest: q };
  drawMapCanvas(document.getElementById("minimap"), mapState, false);
  if (mapOpen) drawMapCanvas(document.getElementById("bigmapCv"), mapState, true);
  updateQuestPanel(state.finished
    ? { title: "🎉 Festival Day", text: "The signal-kite flies over Crown Spire. Velmora celebrates — free-roam the Glass Coast!" }
    : q, state.questIndex, QUESTS.length, qDist,
    state.finished ? 1 : Math.max(state.questProgress, state.questIndex / QUESTS.length));
  updateStatus(state);

  // Context prompt
  let prompt = "";
  if (state.started && !state.finished) {
    if (!state.riding && Math.hypot(p.x - state.trike.x, p.z - state.trike.z) < 6) {
      prompt = "⛵ Press F to ride the sail-trike";
    } else if (q.kind === "talk" && qDist < 7) prompt = `💬 Press E to talk to ${q.npc}`;
    else if (q.kind === "use" && qDist < 12) prompt = "🪁 Press E to fly the signal-kite";
    else if (state.riding) prompt = "⛵ W/S throttle · A/D steer · F hop off";
  }
  setPrompt(prompt);
}

// Screenshot staging: deterministic poses that show the whole loop at once.
function stageShot(n) {
  const p = state.player;
  if (n === "1") { // Port Sable morning, quest 1, trike + market + crane
    state.hour = 9.4; state.questIndex = 0;
    p.x = -184; p.z = 168; p.yaw = -0.95; state.camYaw = -0.95; state.camPitch = 0.30; state.camDist = 24;
    state.trike.x = -176; state.trike.z = 174; state.trike.yaw = 0.8;
  } else if (n === "2") { // Riding the coast road to Ochre Steps at golden hour
    state.hour = 17.9; state.questIndex = 3; state.coins = 36; state.shardCount = 3;
    world.shards.slice(0, 3).forEach((s) => { s.taken = true; });
    state.riding = true;
    state.trike.x = 98; state.trike.z = 76; state.trike.yaw = 2.0; state.trike.speed = 19;
    p.x = 98; p.z = 76; p.yaw = 2.0;
    state.camYaw = 1.82; state.camPitch = 0.29; state.camDist = 23;
  } else if (n === "3") { // Kite Fields + windmill with the full map open
    state.hour = 11.2; state.questIndex = 2; state.coins = 24; state.shardCount = 3;
    world.shards.slice(0, 3).forEach((s) => { s.taken = true; });
    p.x = 52; p.z = 66; p.yaw = 0.5; state.camYaw = 0.5; state.camPitch = 0.42; state.camDist = 22;
    state.trike.x = 58; state.trike.z = 74; state.trike.yaw = -0.6;
    toggleMap();
  } else if (n === "4") { // Crown Spire at dusk, kite flying, lamps lit
    state.hour = 19.3; state.questIndex = 6; state.coins = 72; state.shardCount = 7;
    state.kiteFlying = true;
    p.x = 128; p.z = -106; p.yaw = 0.62; state.camYaw = 0.62; state.camPitch = 0.28; state.camDist = 27;
    state.trike.x = 120; state.trike.z = -98; state.trike.yaw = 1.9;
  }
  state.clock = 12.5;
  // Settle NPCs/carts deterministically.
  for (let i = 0; i < 90; i++) update(1 / 30);
  refreshRoute();
  frame();
}

if (shotMode) {
  stageShot(shotMode);
  window.__velmoraReady = true;
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Test hooks (also handy for curious players in the console).
window.__velmora = { state, quest, toggleRide, interact, startGame, world };
