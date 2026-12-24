// People, the sail-trike, traffic carts and landmark builders for Velmora.
// All drawn with the engine's polygon primitives; walk cycles are simple
// limb swings so motion reads at screenshot size.

import { shade } from "./engine.js";

const SKIN = ["#e8b48c", "#c98a5e", "#8a5a3c", "#f0c8a0"];

// A low-poly person: legs, torso, arms, head, cap. yaw = facing direction.
export function drawPerson(r, x, z, yaw, color, walkPhase, scale = 1, capColor = "#31435c") {
  const s = scale;
  const swing = Math.sin(walkPhase) * 0.55;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const local = (lx, y, lz) => [x + (lx * c + lz * sn) * s, y * s, z + (lx * sn - lz * c) * s];
  const limb = (lx, lz, y0, y1, w, col) => {
    r.face([local(lx - w, y0, lz), local(lx + w, y0, lz), local(lx + w, y1, lz), local(lx - w, y1, lz)], col);
    r.face([local(lx - w, y0, lz), local(lx - w, y1, lz), local(lx - w, y1, lz + w * 2), local(lx - w, y0, lz + w * 2)], shade(col, 0.75));
  };
  const sun = r.pal.sun;
  // Shadow blob first (drawn in world, sorted with everything else).
  r.disc(x, z, 0.85 * s, 0.06, "#1c2b1e", { alpha: 0.35 });
  // Legs + boots, swinging opposite each other.
  limb(-0.22, swing * 0.5, 0, 1.05, 0.17, shade("#3c4a63", sun));
  limb(0.22, -swing * 0.5, 0, 1.05, 0.17, shade("#46587a", sun));
  // Torso tunic with a belt stripe.
  r.box(x, z, 0.95 * s, 0.55 * s, 1.05 * s, color, null, -yaw, 1.0 * s);
  r.box(x, z, 1.0 * s, 0.6 * s, 0.18 * s, "#5a3d22", null, -yaw, 1.28 * s);
  // Arms.
  limb(-0.62, -swing * 0.45, 1.05, 1.95, 0.14, shade(color, 0.85 * sun));
  limb(0.62, swing * 0.45, 1.05, 1.95, 0.14, shade(color, 0.95 * sun));
  // Head + cap + scarf tail.
  const skin = SKIN[Math.abs(Math.round(x + z)) % SKIN.length];
  r.box(x, z, 0.52 * s, 0.5 * s, 0.55 * s, skin, null, -yaw, 2.08 * s);
  r.box(x, z, 0.62 * s, 0.6 * s, 0.2 * s, capColor, null, -yaw, 2.58 * s);
  const scarf = local(0, 2.0, -0.55);
  r.face([local(-0.2, 2.05, -0.3), local(0.2, 2.05, -0.3),
          [scarf[0], 1.35 * s, scarf[2]]], shade("#e0a83c", sun));
}

// The player's sail-trike: hull, three wheels, mast and a striped sail.
export function drawTrike(r, x, z, yaw, speed, sailUp = true) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const local = (lx, y, lz) => [x + lx * c + lz * sn, y, z + lx * sn - lz * c];
  const sun = r.pal.sun;
  r.disc(x, z, 2.3, 0.06, "#1c2b1e", { alpha: 0.32 });
  // Hull.
  r.box(x, z, 1.7, 4.4, 0.85, "#8a5a34", null, -yaw, 0.55);
  r.box(x, z, 1.45, 3.9, 0.4, "#a8743f", null, -yaw, 1.35);
  const nose = local(0, 1.15, 2.9);
  r.face([local(-0.8, 0.6, 2.15), local(0.8, 0.6, 2.15), nose], shade("#8a5a34", 0.9 * sun));
  r.face([local(-0.8, 1.45, 2.0), local(0.8, 1.45, 2.0), nose], shade("#c98d4e", sun));
  // Wheels: dark discs with pale hubs.
  for (const [lx, lz] of [[-1.05, -1.5], [1.05, -1.5], [0, 2.35]]) {
    const w = local(lx, 0, lz);
    r.cylinder(w[0], w[2], 0.62, 0.3, "#2c2c34", 0.12, 10);
    r.cylinder(w[0], w[2], 0.24, 0.36, "#e8d9b0", 0.1, 8);
  }
  // Seat + cargo crate + rolled chart.
  const seat = local(0, 0, -0.9);
  r.box(seat[0], seat[2], 1.15, 1.1, 0.5, "#5a3d22", null, -yaw, 1.6);
  const crate = local(0, 0, -1.95);
  r.box(crate[0], crate[2], 1.3, 0.9, 0.9, "#b5542c", null, -yaw, 1.5);
  // Mast and sail (billows more with speed).
  const mastBase = local(0, 0, 0.7);
  r.cylinder(mastBase[0], mastBase[2], 0.09, 5.6, "#6b4a2a", 1.2, 6);
  if (sailUp) {
    const billow = 1.15 + Math.min(1.3, Math.abs(speed) * 0.06);
    const top = local(0, 6.6, 0.7);
    const foot = local(0, 2.0, 0.7);
    const clew = local(billow, 2.3, -1.9);
    r.face([top, foot, clew], shade("#f6ead2", sun), { alpha: 0.96 });
    const mid1 = local(billow * 0.55, 4.9, -0.35);
    const mid2 = local(billow * 0.75, 3.6, -1.05);
    r.face([local(0, 5.3, 0.7), local(0, 4.15, 0.7), mid2, mid1], shade("#2e7fa8", sun));
    r.face([top, local(0, 6.05, 0.7), local(billow * 0.3, 5.6, -0.1)], shade("#e0a83c", sun));
    // Pennant.
    r.face([top, local(0, 6.25, 0.7), local(0.9, 6.45, 0.35)], shade("#c93c3c", sun));
  }
}

// A slow traffic cart with barrels, trundling the road loop.
export function drawCart(r, x, z, yaw, color) {
  const sun = r.pal.sun;
  r.disc(x, z, 2.0, 0.06, "#1c2b1e", { alpha: 0.3 });
  r.box(x, z, 2.0, 3.4, 0.9, "#7a5a3a", null, -yaw, 0.8);
  r.box(x, z, 2.15, 3.55, 0.35, color, null, -yaw, 1.65);
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  for (const [lx, lz] of [[-1.1, -1.2], [1.1, -1.2], [-1.1, 1.2], [1.1, 1.2]]) {
    const wx = x + lx * c - lz * sn, wz = z + lx * sn + lz * c;
    r.cylinder(wx, wz, 0.55, 0.28, "#2c2c34", 0.1, 9);
  }
  for (let i = 0; i < 3; i++) {
    const bx = x + (i - 1) * 0.62 * c, bz = z + (i - 1) * 0.62 * sn;
    r.cylinder(bx, bz, 0.34, 0.95, i === 1 ? "#b5542c" : "#a8743f", 1.95, 8);
  }
  // Driver silhouette.
  const dx = x + 1.15 * sn, dz = z + 1.15 * c;
  drawPerson(r, dx, dz, yaw, color, 0, 0.92);
}

// ---- Landmarks ------------------------------------------------------------

export function drawLighthouse(r, x, z, t) {
  r.cylinder(x, z, 5.2, 7, "#d8cfc0", 0, 10);
  r.cylinder(x, z, 4.4, 8, "#c93c3c", 7, 10);
  r.cylinder(x, z, 3.7, 8, "#f2ead8", 15, 10);
  r.cylinder(x, z, 3.1, 7, "#c93c3c", 23, 10);
  r.cylinder(x, z, 2.6, 3.4, "#31435c", 30, 8);
  r.cone(x, z, 3.4, 4.5, "#22314a", 33.4, 8);
  const lampOn = r.pal.sun < 0.8;
  r.cylinder(x, z, 1.7, 2.2, lampOn ? "#ffd98c" : "#bfe3ff", 30.6, 8);
  if (lampOn) {
    const a = t * 0.7;
    const tip = [x + Math.cos(a) * 95, 12, z + Math.sin(a) * 95];
    r.face([[x, 31.6, z], tip, [tip[0], 2, tip[2]]], "#ffe9a8", { alpha: 0.16, glow: true, maxDist: 700 });
  }
  r.label(x, 40, z, "Sable Lighthouse", "#ffe2ae", 15);
}

export function drawCrane(r, x, z) {
  const sun = r.pal.sun;
  r.box(x - 4, z, 1.2, 1.2, 17, "#6b4a2a", null, 0, 0);
  r.box(x + 4, z, 1.2, 1.2, 17, "#6b4a2a", null, 0, 0);
  r.box(x, z, 13, 1.1, 1.1, "#8a5a34", null, 0, 16.6);
  r.box(x + 9, z, 9, 0.8, 0.8, "#8a5a34", null, 0, 15.2);
  r.cylinder(x + 12.5, z, 0.09, 8.5, "#3c3c44", 6.8, 5);
  r.box(x + 12.5, z, 2.6, 2.6, 2.6, "#b5542c", null, 0.4, 4.2);
  r.box(x, z + 5, 7, 5, 3.2, "#a8743f", "#7a4b22", 0.2, 0);
  r.label(x, 20, z, "Harbor Crane", "#ffe2ae", 14);
}

export function drawWindmill(r, x, z, t) {
  r.cylinder(x, z, 5.6, 13, "#e8dcc2", 0, 9);
  r.cone(x, z, 6.4, 5.5, "#b5542c", 13, 9);
  r.box(x, z + 5.4, 2.6, 0.6, 4.2, "#5a3d22", null, 0, 0);
  const hubY = 14.5, hubZ = z + 5.2;
  r.cylinder(x, hubZ, 0.8, 1.2, "#5a3d22", hubY - 0.6, 7);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.55 + (i * Math.PI) / 2;
    const tipX = x + Math.cos(a) * 11, tipY = hubY + Math.sin(a) * 11;
    const sideX = x + Math.cos(a + 0.32) * 10.2, sideY = hubY + Math.sin(a + 0.32) * 10.2;
    r.face([[x, hubY, hubZ], [tipX, tipY, hubZ], [sideX, sideY, hubZ]], shade("#f6ead2", r.pal.sun));
    r.face([[x, hubY, hubZ], [x + Math.cos(a) * 5.5, hubY + Math.sin(a) * 5.5, hubZ],
            [x + Math.cos(a + 0.32) * 5.2, hubY + Math.sin(a + 0.32) * 5.2, hubZ]], shade("#e0a83c", r.pal.sun));
  }
  r.label(x, 24, z, "Kite Windmill", "#ffe2ae", 15);
}

export function drawArch(r, x, z) {
  r.box(x - 7, z, 3.4, 4.4, 15, "#c9862e", null, 0.15, 0);
  r.box(x + 7, z, 3.4, 4.4, 15, "#d99a45", null, -0.1, 0);
  r.box(x, z, 18.5, 4.8, 3.6, "#b5542c", null, 0, 15);
  r.box(x, z, 6, 5.2, 3.2, "#e0a83c", "#8a4b22", 0, 18.6);
  r.label(x, 25, z, "Ochre Arch", "#ffe2ae", 15);
}

export function drawWatchtower(r, x, z) {
  for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
    r.box(x + lx, z + lz, 0.9, 0.9, 16, "#5a4230", null, 0, 0);
  }
  r.box(x, z, 9.5, 9.5, 5.5, "#8a6a4a", "#2f6b46", 0, 16);
  r.cylinder(x, z, 0.1, 6, "#5a4230", 24.5, 5);
  r.face([[x, 30.5, z], [x, 28.6, z], [x + 4.6, 29.6, z]], shade("#2f6b46", r.pal.sun));
  r.label(x, 33, z, "Pinewatch Tower", "#c8f0d4", 15);
}

export function drawSpire(r, x, z, kiteFlying, t) {
  r.cylinder(x, z, 13, 5, "#8f8a82", 0, 10);
  r.cylinder(x, z, 9.5, 6, "#a8a29a", 5, 10);
  r.cylinder(x, z, 6.2, 16, "#b8b2a8", 11, 9);
  r.cylinder(x, z, 4.6, 4, "#7a5fa8", 27, 9);
  r.cone(x, z, 5.6, 11, "#5d478a", 31, 9);
  r.cylinder(x, z, 0.14, 9, "#3c3c44", 40, 5);
  const orbY = 49.6 + Math.sin(t * 1.6) * 0.5;
  r.cylinder(x, z, 1.15, 1.6, "#ffd98c", orbY - 0.8, 8);
  if (kiteFlying) {
    const kx = x + Math.cos(t * 0.35) * 26, kz = z + Math.sin(t * 0.35) * 26;
    const ky = 58 + Math.sin(t * 1.1) * 3.5;
    r.face([[kx, ky + 5, kz], [kx + 4.4, ky, kz], [kx, ky - 6, kz], [kx - 4.4, ky, kz]],
      shade("#c93c3c", r.pal.sun), { glow: true, maxDist: 800 });
    r.face([[kx, ky + 5, kz], [kx + 4.4, ky, kz], [kx, ky, kz]], shade("#e0a83c", r.pal.sun), { maxDist: 800 });
    r.face([[x, 49, z], [kx, ky - 5.6, kz], [kx + 0.3, ky - 5.6, kz]], "#ffffff", { alpha: 0.65, maxDist: 800 });
    r.label(kx, ky + 8, kz, "✦ SIGNAL-KITE ✦", "#ffd98c", 16);
  }
  r.label(x, 54, z, "Crown Spire", "#e2d4ff", 16);
}

export function drawBridge(r, x, z) {
  // Glass deck over the river gap, teal rails, stone piers.
  r.box(x, z, 34, 9, 1.1, "#9fd8d2", null, 0.72, 3.4);
  for (let i = -3; i <= 3; i++) {
    const px = x + i * 5 * Math.cos(0.72), pz = z - i * 5 * Math.sin(0.72);
    r.box(px, pz, 1.6, 7.5, 3.6, "#8f8a82", null, 0.72, 0);
  }
  for (const side of [-4.2, 4.2]) {
    const ox = Math.sin(0.72) * side, oz = Math.cos(0.72) * side;
    r.box(x + ox, z + oz, 34, 0.5, 1.5, "#2e7fa8", null, 0.72, 4.5);
  }
  r.label(x, 10.5, z, "Glass Bridge", "#bfeaff", 14);
}

export function drawBoat(r, x, z, yaw, color, t) {
  const bob = Math.sin(t * 1.3 + x) * 0.35;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const local = (lx, y, lz) => [x + lx * c - lz * sn, y + bob, z + lx * sn + lz * c];
  r.face([local(-1.8, 0.4, -4), local(1.8, 0.4, -4), local(1.3, 0.4, 3.4), local(0, 0.9, 5.2), local(-1.3, 0.4, 3.4)],
    shade("#7a5a3a", r.pal.sun));
  r.face([local(-1.8, 0.4, -4), local(-1.3, 0.4, 3.4), local(-1.3, 1.5, 3.2), local(-1.8, 1.5, -4)], shade(color, r.pal.sun));
  r.face([local(1.8, 0.4, -4), local(1.8, 1.5, -4), local(1.3, 1.5, 3.2), local(1.3, 0.4, 3.4)], shade(color, 0.8 * r.pal.sun));
  const mast = local(0, 0, 0.4);
  r.cylinder(mast[0], mast[2], 0.11, 7.5, "#5a4230", 1.2 + bob, 5);
  r.face([local(0, 8.4, 0.4), local(0, 2.0, 0.4), local(0.4, 2.4, -3.4)], shade("#f6ead2", r.pal.sun));
}

export function drawTree(r, tree) {
  const { x, z, s, pine } = tree;
  r.cylinder(x, z, 0.32 * s, 2.2 * s, "#6b4a2a", 0, 6);
  if (pine) {
    r.cone(x, z, 2.5 * s, 5.2 * s, "#2f6b46", 1.6 * s, 7);
    r.cone(x, z, 1.8 * s, 4.4 * s, "#3a7d52", 4.4 * s, 7);
    r.cone(x, z, 1.1 * s, 3.4 * s, "#47935f", 7.2 * s, 7);
  } else {
    const greens = ["#5da24e", "#6fb457", "#4e9455", "#86b84e"];
    const col = greens[Math.floor(tree.hue * greens.length) % greens.length];
    r.cone(x, z, 2.9 * s, 4.6 * s, col, 1.9 * s, 8);
    r.cone(x + 0.9 * s, z + 0.4 * s, 1.9 * s, 3.4 * s, shade(col, 1.12), 3.6 * s, 7);
  }
}

export function drawStall(r, stall) {
  const { x, z, yaw, color } = stall;
  r.box(x, z, 4.6, 3.0, 1.5, "#a8743f", null, yaw, 0);
  for (const [lx, lz] of [[-2, -1.3], [2, -1.3], [-2, 1.3], [2, 1.3]]) {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    r.cylinder(x + lx * c - lz * sn, z + lx * sn + lz * c, 0.11, 3.1, "#6b4a2a", 0, 5);
  }
  r.box(x, z, 5.4, 3.8, 0.35, color, null, yaw, 3.15);
  r.box(x, z, 5.4, 1.2, 0.4, "#f6ead2", null, yaw, 3.2);
  for (let i = 0; i < 4; i++) {
    r.cylinder(x + (i - 1.5) * 1.05, z + 0.7, 0.42, 0.55,
      ["#c93c3c", "#e0a83c", "#57b8a6", "#7a5fa8"][i], 1.5, 7);
  }
}

export function drawLamp(r, lamp) {
  r.cylinder(lamp.x, lamp.z, 0.13, 4.6, "#31435c", 0, 5);
  const lit = r.pal.sun < 0.82;
  r.cylinder(lamp.x, lamp.z, 0.42, 0.62, lit ? "#ffd98c" : "#dfe9e4", 4.6, 7);
  if (lit) r.disc(lamp.x, lamp.z, 3.4, 0.12, "#ffd98c", { alpha: 0.14, glow: true });
}
