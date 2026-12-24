// HUD drawing for Velmora: compass strip, minimap, full map and quest panel.
// Maps draw the same road graph the route-finder uses, so map = world.

import { DISTRICTS, LANDMARKS, ROAD_EDGES, ROAD_NODES, WORLD } from "./world.js";

const $ = (id) => document.getElementById(id);

export function drawCompass(yaw, questBearing) {
  const cv = $("compassCv"), ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(10,24,38,0.0)";
  ctx.fillRect(0, 0, W, H);
  const points = [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]];
  // yaw 0 = facing north (-z); compass degrees clockwise from north.
  const heading = ((Math.atan2(Math.sin(yaw), -Math.cos(yaw)) * 180 / Math.PI) + 360) % 360;
  ctx.textAlign = "center";
  for (const [name, deg] of points) {
    let rel = ((deg - heading + 540) % 360) - 180;
    if (Math.abs(rel) > 95) continue;
    const x = W / 2 + rel * 1.9;
    ctx.font = name.length === 1 ? "bold 17px Trebuchet MS" : "12px Trebuchet MS";
    ctx.fillStyle = name === "N" ? "#ff9d7a" : "#fff3d6";
    ctx.fillText(name, x, 22);
  }
  for (let d = 0; d < 360; d += 15) {
    let rel = ((d - heading + 540) % 360) - 180;
    if (Math.abs(rel) > 95) continue;
    const x = W / 2 + rel * 1.9;
    ctx.fillStyle = "rgba(191,227,255,0.8)";
    ctx.fillRect(x - 1, 26, 2, 6);
  }
  if (questBearing !== null) {
    let rel = ((questBearing - heading + 540) % 360) - 180;
    const x = W / 2 + Math.max(-92, Math.min(92, rel)) * 1.9;
    ctx.fillStyle = "#ffd98c";
    ctx.beginPath();
    ctx.moveTo(x, 4); ctx.lineTo(x + 7, 14); ctx.lineTo(x, 24); ctx.lineTo(x - 7, 14);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#8ef0c8";
  ctx.beginPath();
  ctx.moveTo(W / 2, 30); ctx.lineTo(W / 2 - 6, H); ctx.lineTo(W / 2 + 6, H);
  ctx.closePath(); ctx.fill();
}

function mapTransform(cv, pad) {
  const sx = (cv.width - pad * 2) / (WORLD.maxX - WORLD.minX);
  const sz = (cv.height - pad * 2) / (WORLD.maxZ - WORLD.minZ);
  const s = Math.min(sx, sz);
  const ox = (cv.width - (WORLD.maxX - WORLD.minX) * s) / 2;
  const oz = (cv.height - (WORLD.maxZ - WORLD.minZ) * s) / 2;
  return {
    s,
    px: (x) => ox + (x - WORLD.minX) * s,
    pz: (z) => oz + (z - WORLD.minZ) * s,
  };
}

export function drawMapCanvas(cv, state, big) {
  const ctx = cv.getContext("2d");
  const { s, px, pz } = mapTransform(cv, big ? 26 : 8);
  // Sea + landmass.
  const sea = ctx.createLinearGradient(0, 0, cv.width, cv.height);
  sea.addColorStop(0, "#2e7fa8"); sea.addColorStop(1, "#1d5a80");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = "#79a85e";
  ctx.beginPath();
  const coast = [[-320, -250], [-180, -285], [40, -270], [250, -255], [325, -140],
    [310, 60], [330, 210], [210, 285], [-30, 275], [-260, 290], [-325, 190], [-300, -40]];
  coast.forEach(([x, z], i) => i === 0 ? ctx.moveTo(px(x), pz(z)) : ctx.lineTo(px(x), pz(z)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#e8d9ae"; ctx.lineWidth = big ? 5 : 3; ctx.stroke();
  // District tints + names.
  ctx.textAlign = "center";
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.ground + "cc";
    ctx.beginPath(); ctx.arc(px(d.x), pz(d.z), d.r * s * 0.82, 0, 6.29); ctx.fill();
    if (big) {
      ctx.font = "bold 16px Trebuchet MS";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,24,38,0.7)";
      ctx.strokeText(d.name, px(d.x), pz(d.z) - d.r * s * 0.55);
      ctx.fillStyle = "#fff8ea";
      ctx.fillText(d.name, px(d.x), pz(d.z) - d.r * s * 0.55);
    }
  }
  // Mirror lake + river to the bridge.
  ctx.fillStyle = "#9fd8e8";
  ctx.beginPath(); ctx.ellipse(px(-58), pz(228), 52 * s, 30 * s, 0.3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#7fc4de"; ctx.lineWidth = big ? 9 : 5;
  ctx.beginPath();
  ctx.moveTo(px(30), pz(-190)); ctx.quadraticCurveTo(px(95), pz(-80), px(120), pz(30));
  ctx.quadraticCurveTo(px(140), pz(150), px(215), pz(235)); ctx.stroke();
  // Roads.
  ctx.strokeStyle = "#f0e2bc"; ctx.lineWidth = big ? 6 : 3.4; ctx.lineCap = "round";
  for (const [a, b] of ROAD_EDGES) {
    ctx.beginPath();
    ctx.moveTo(px(ROAD_NODES[a][0]), pz(ROAD_NODES[a][1]));
    ctx.lineTo(px(ROAD_NODES[b][0]), pz(ROAD_NODES[b][1]));
    ctx.stroke();
  }
  // Golden route to the quest.
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = big ? 5 : 3;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    state.route.forEach(([x, z], i) => i === 0 ? ctx.moveTo(px(x), pz(z)) : ctx.lineTo(px(x), pz(z)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmarks.
  for (const lm of LANDMARKS) {
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath(); ctx.arc(px(lm.x), pz(lm.z), big ? 4.5 : 2.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#7a4b12"; ctx.lineWidth = 1.4; ctx.stroke();
    if (big) {
      ctx.font = "12px Trebuchet MS";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,24,38,0.75)";
      ctx.strokeText(lm.name, px(lm.x), pz(lm.z) + 17);
      ctx.fillStyle = "#ffeec9";
      ctx.fillText(lm.name, px(lm.x), pz(lm.z) + 17);
    }
  }
  // Trike marker when parked away from the player.
  if (!state.riding) {
    ctx.fillStyle = "#e0a83c";
    ctx.beginPath(); ctx.arc(px(state.trike.x), pz(state.trike.z), big ? 5 : 3.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#2a1602"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Quest diamond (pulsing).
  const pulse = 1 + Math.sin(state.clock * 4) * 0.22;
  const qx = px(state.quest.x), qz = pz(state.quest.z);
  const qr = (big ? 11 : 7.5) * pulse;
  ctx.fillStyle = "#ffd98c";
  ctx.strokeStyle = "#7a4b12"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(qx, qz - qr); ctx.lineTo(qx + qr, qz); ctx.lineTo(qx, qz + qr); ctx.lineTo(qx - qr, qz);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Player arrow.
  const ax = px(state.player.x), az = pz(state.player.z);
  const ang = Math.atan2(Math.sin(state.player.yaw), -Math.cos(state.player.yaw));
  ctx.save();
  ctx.translate(ax, az); ctx.rotate(ang);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#12324a"; ctx.lineWidth = 2;
  const ar = big ? 12 : 8.5;
  ctx.beginPath();
  ctx.moveTo(0, -ar); ctx.lineTo(ar * 0.62, ar * 0.8); ctx.lineTo(0, ar * 0.35); ctx.lineTo(-ar * 0.62, ar * 0.8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (big) {
    ctx.font = "bold 24px Trebuchet MS";
    ctx.textAlign = "left";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(10,24,38,0.8)";
    ctx.strokeText("VELMORA — the Glass Coast", 22, 36);
    ctx.fillStyle = "#ffd98c";
    ctx.fillText("VELMORA — the Glass Coast", 22, 36);
    ctx.font = "14px Trebuchet MS";
    ctx.fillStyle = "#fff8ea";
    ctx.fillText("◆ quest route · ○ landmark · ▲ you · ● parked trike · M to close", 22, cv.height - 16);
  }
}

export function updateQuestPanel(quest, index, total, dist, progress) {
  $("questTag").textContent = index >= total ? "Festival complete" : `Main quest ${index + 1} of ${total}`;
  $("questTitle").textContent = quest.title;
  $("questText").textContent = quest.text;
  $("questDist").textContent = `◆ ${Math.round(dist)} m · follow the golden route`;
  $("questBar").style.width = `${Math.round(progress * 100)}%`;
}

export function setPrompt(text) {
  const el = $("prompt");
  if (text) { el.textContent = text; el.style.display = "block"; }
  else el.style.display = "none";
}

let toastTimer = 0;
export function toast(text, clock) {
  const el = $("toast");
  el.textContent = text;
  el.style.display = "block";
  toastTimer = clock + 3.4;
}
export function tickToast(clock) {
  if (toastTimer && clock > toastTimer) { $("toast").style.display = "none"; toastTimer = 0; }
}

export function updateStatus(state) {
  $("coins").textContent = state.coins;
  $("shards").textContent = state.shardCount;
  $("speed").textContent = Math.round(Math.abs(state.speed) * 3.6);
  $("district").textContent = state.districtName;
  const hh = Math.floor(state.hour), mm = Math.floor((state.hour - hh) * 60);
  $("clock").textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  $("weather").textContent = state.hour < 8 ? "dawn mist" : state.hour < 16 ? "sea breeze"
    : state.hour < 19.5 ? "golden hour" : "lamp-lit dusk";
}
