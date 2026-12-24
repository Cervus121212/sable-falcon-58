// Velmora's tiny flat-shaded 3D engine: painter-sorted polygons on a 2D
// canvas, no library. Camera looks along yaw/pitch; every primitive pushes
// world-space faces into a draw list that is depth-sorted once per frame.

function toHex(r, g, b) {
  const p = (v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, "0");
  return `#${p(r)}${p(g)}${p(b)}`;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return toHex(((n >> 16) & 255) * f, ((n >> 8) & 255) * f, (n & 255) * f);
}

export function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  return toHex(
    ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t,
    ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t,
    (a & 255) + ((b & 255) - (a & 255)) * t,
  );
}

// Sky / light palettes for the day cycle. t: 0 dawn, 0.5 noon, 1 dusk, >1 night.
export function palette(t) {
  const stops = [
    { t: 0.0, skyTop: "#7fb2dd", skyBot: "#f6c98a", fog: "#eecfa4", sun: 0.75 },
    { t: 0.35, skyTop: "#4f9fd8", skyBot: "#cfeaf2", fog: "#cfe4ea", sun: 1.0 },
    { t: 0.7, skyTop: "#5d8fd0", skyBot: "#f2d9a8", fog: "#e8d3ac", sun: 0.92 },
    { t: 0.92, skyTop: "#3d4a86", skyBot: "#f08a4b", fog: "#d99a72", sun: 0.68 },
    { t: 1.15, skyTop: "#141d3d", skyBot: "#3c4a72", fog: "#2c3a58", sun: 0.42 },
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i].t && t <= stops[i + 1].t) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const f = Math.max(0, Math.min(1, (t - a.t) / Math.max(0.0001, b.t - a.t)));
  return {
    skyTop: mix(a.skyTop, b.skyTop, f), skyBot: mix(a.skyBot, b.skyBot, f),
    fog: mix(a.fog, b.fog, f), sun: a.sun + (b.sun - a.sun) * f,
    fogHex: f < 0.5 ? a.fog : b.fog,
  };
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.faces = [];
    this.labels = [];
    this.cam = { x: 0, y: 14, z: 0, yaw: 0, pitch: 0.42 };
    this.pal = palette(0.35);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
  }

  // World -> camera space [right, up, depth]. yaw 0 faces north (-z);
  // forward = (sin yaw, -cos yaw), right = (cos yaw, sin yaw).
  camSpace(x, y, z) {
    const c = this.cam;
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    const rx = dx * cy + dz * sy;
    const rz = dx * sy - dz * cy;
    const sp = Math.sin(-c.pitch), cp = Math.cos(-c.pitch);
    return [rx, dy * cp - rz * sp, dy * sp + rz * cp];
  }

  project(x, y, z) {
    const [rx, uy, depth] = this.camSpace(x, y, z);
    if (depth < 0.6) return null;
    const f = this.cv.height * 0.95;
    return [this.cv.width / 2 + (rx / depth) * f, this.cv.height / 2 - (uy / depth) * f, depth];
  }

  // Sutherland–Hodgman clip of a camera-space polygon to depth >= near,
  // so ground tiles under the camera render instead of vanishing whole.
  clipNear(poly, near = 0.8) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const aIn = a[2] >= near, bIn = b[2] >= near;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (near - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]);
      }
    }
    return out;
  }

  face(pts, color, opts = {}) {
    // pts: [[x,y,z],...] world space. Cheap fog by centroid depth at draw.
    let cx = 0, cy = 0, cz = 0;
    for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
    const n = pts.length;
    const c = this.cam;
    const dx = cx / n - c.x, dz = cz / n - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist > (opts.maxDist || 520)) return;
    this.faces.push({ pts, color, dist: dist + (opts.bias || 0), alpha: opts.alpha ?? 1,
      glow: !!opts.glow, line: opts.line, noFog: !!opts.noFog });
  }

  label(x, y, z, text, color = "#fff3d6", size = 13) {
    this.labels.push({ x, y, z, text, color, size });
  }

  // Axis-aligned (optionally yawed) box with a pyramid or flat roof.
  box(x, z, w, d, h, wall, roof, yaw = 0, y0 = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (lx, lz, y) => [x + lx * c - lz * s, y, z + lx * s + lz * c];
    const hw = w / 2, hd = d / 2;
    const b = [corner(-hw, -hd, y0), corner(hw, -hd, y0), corner(hw, hd, y0), corner(-hw, hd, y0)];
    const t = b.map((p) => [p[0], y0 + h, p[2]]);
    const sunF = this.pal.sun;
    const sides = [0.82, 0.62, 0.95, 0.72];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face([b[i], b[j], t[j], t[i]], shade(wall, sides[i] * sunF));
    }
    if (roof) {
      const apex = [x, y0 + h + Math.min(w, d) * 0.42, z];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.face([t[i], t[j], apex], shade(roof, (0.8 + i * 0.09) * sunF));
      }
    } else {
      this.face(t, shade(wall, 1.05 * sunF));
    }
    // Windows on the two sun-facing sides: small warm quads.
    if (h > 6) {
      const rows = Math.floor(h / 4.2), cols = Math.max(1, Math.floor(w / 4));
      for (const side of [1, 2]) {
        const j = (side + 1) % 4;
        for (let r = 0; r < rows; r++) {
          for (let k = 0; k < cols; k++) {
            const f0 = (k + 0.25) / cols, f1 = (k + 0.7) / cols;
            const yA = y0 + 2 + r * 4.2, yB = yA + 1.7;
            const lerp = (f, y) => [
              b[side][0] + (b[j][0] - b[side][0]) * f, y,
              b[side][2] + (b[j][2] - b[side][2]) * f,
            ];
            const lit = this.pal.sun < 0.75;
            this.face([lerp(f0, yA), lerp(f1, yA), lerp(f1, yB), lerp(f0, yB)],
              lit ? "#ffd98c" : "#33566b", { glow: lit });
          }
        }
      }
    }
  }

  cone(x, z, r, h, color, y0 = 0, seg = 7) {
    const sunF = this.pal.sun;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.face([
        [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r],
        [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r],
        [x, y0 + h, z],
      ], shade(color, (0.62 + 0.38 * Math.abs(Math.sin(a0))) * sunF));
    }
  }

  cylinder(x, z, r, h, color, y0 = 0, seg = 9) {
    const sunF = this.pal.sun;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.face([
        [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r],
        [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r],
        [x + Math.cos(a1) * r, y0 + h, z + Math.sin(a1) * r],
        [x + Math.cos(a0) * r, y0 + h, z + Math.sin(a0) * r],
      ], shade(color, (0.6 + 0.4 * Math.abs(Math.cos(a0))) * sunF));
    }
    const top = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      top.push([x + Math.cos(a) * r, y0 + h, z + Math.sin(a) * r]);
    }
    this.face(top, shade(color, 1.02 * sunF));
  }

  quad(x0, z0, x1, z1, x2, z2, x3, z3, y, color, opts = {}) {
    this.face([[x0, y, z0], [x1, y, z1], [x2, y, z2], [x3, y, z3]], color, opts);
  }

  disc(x, z, r, y, color, opts = {}) {
    const pts = [];
    const seg = 18;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
    }
    this.face(pts, color, opts);
  }

  drawSky(timeT) {
    const { ctx, cv } = this;
    const g = ctx.createLinearGradient(0, 0, 0, cv.height * 0.72);
    g.addColorStop(0, this.pal.skyTop);
    g.addColorStop(1, this.pal.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cv.width, cv.height);
    // Sun disc travelling east->west, moon opposite.
    const sunA = Math.PI * (1 - Math.min(1.15, timeT));
    const sx = cv.width / 2 + Math.cos(sunA) * cv.width * 0.42;
    const sy = cv.height * 0.62 - Math.sin(sunA) * cv.height * 0.5;
    if (timeT < 1.05) {
      const rg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
      rg.addColorStop(0, "rgba(255,236,180,0.95)");
      rg.addColorStop(0.25, "rgba(255,205,110,0.55)");
      rg.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(sx - 95, sy - 95, 190, 190);
      ctx.fillStyle = "#fff3c4";
      ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = "#e8ecf6";
      ctx.beginPath(); ctx.arc(cv.width * 0.78, cv.height * 0.16, 20, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 70; i++) {
        const x = (i * 173) % cv.width, y = (i * 97) % (cv.height * 0.45);
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Drifting clouds (deterministic positions, slow offset by clock).
    ctx.fillStyle = timeT > 1.0 ? "rgba(60,72,110,0.5)" : "rgba(255,252,246,0.82)";
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 331 + 120) % (cv.width + 260)) - 130;
      const cy = 46 + (i * 53) % 150;
      const s = 26 + (i % 3) * 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 1.9, s * 0.55, 0, 0, 6.29);
      ctx.ellipse(cx + s, cy + 6, s * 1.3, s * 0.45, 0, 0, 6.29);
      ctx.fill();
    }
  }

  flush() {
    const { ctx } = this;
    this.faces.sort((a, b) => b.dist - a.dist);
    const focal = this.cv.height * 0.95;
    for (const f of this.faces) {
      const clipped = this.clipNear(f.pts.map((p) => this.camSpace(p[0], p[1], p[2])));
      if (clipped.length < 3) continue;
      const pts = clipped.map(([rx, uy, depth]) => [
        this.cv.width / 2 + (rx / depth) * focal,
        this.cv.height / 2 - (uy / depth) * focal,
      ]);
      const fogF = f.noFog ? 0 : Math.max(0, Math.min(0.8, (f.dist - 230) / 420));
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = fogF > 0.02 && !f.glow ? mix(f.color.startsWith("#") ? f.color : "#888888", this.pal.fogHex, fogF) : f.color;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      ctx.fill();
      if (f.line) { ctx.strokeStyle = f.line; ctx.lineWidth = 2; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    // Labels last, nearest on top.
    const labs = this.labels
      .map((l) => ({ ...l, q: this.project(l.x, l.y, l.z) }))
      .filter((l) => l.q && l.q[2] < 340)
      .sort((a, b) => b.q[2] - a.q[2]);
    ctx.textAlign = "center";
    for (const l of labs) {
      const scale = Math.max(0.62, Math.min(1.15, 90 / l.q[2]));
      ctx.font = `bold ${Math.round(l.size * scale)}px "Trebuchet MS",sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(8,20,34,0.75)";
      ctx.strokeText(l.text, l.q[0], l.q[1]);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, l.q[0], l.q[1]);
    }
    this.faces.length = 0;
    this.labels.length = 0;
  }
}
