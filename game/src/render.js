// Lantern Tide — all drawing. One canvas, painted in layers: sky and hills,
// the dock and its lanterns, then the water with everything living in it,
// and finally the interface that stays out of the water's way.

import { RARITY_COLOR } from "./species.js";

export const W = 1280;
export const H = 720;
export const WATER_Y = 302;
export const DOCK_END = 318;
export const ANGLER = { x: 238, y: WATER_Y - 6 };

function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")})`;
}

export function rodTip(state, t) {
  const bend = state.phase === "fight" ? state.fight.tension * 46
    : state.phase === "charging" ? state.power * 30
    : state.phase === "bite" ? 26 : 6 + Math.sin(t * 1.3) * 3;
  const lift = state.phase === "charging" ? -state.power * 34 : 0;
  return { x: ANGLER.x + 168 - bend * 0.55, y: ANGLER.y - 148 + bend + lift };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.shadowColor = "rgba(6,30,44,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = `rgba(10,38,54,${alpha})`; ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255,214,150,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = "#f6ecd8", align = "left", weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ------------------------------------------------------------------- sky
function drawSky(ctx, state, t) {
  const dusk = state.dusk01;
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, mixColor(state.spot.sky[0], "#2c3a6e", dusk * 0.85));
  sky.addColorStop(0.72, mixColor(state.spot.sky[1], "#e8734a", dusk * 0.75));
  sky.addColorStop(1, mixColor("#fff3d6", "#ffb37a", dusk));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER_Y + 2);

  // sun sinking toward the hills as the day runs out
  const sunX = lerp(980, 760, dusk), sunY = lerp(88, WATER_Y - 26, Math.pow(dusk, 1.25));
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, `rgba(255,${Math.round(lerp(240, 170, dusk))},150,0.95)`);
  glow.addColorStop(0.25, "rgba(255,190,110,0.45)");
  glow.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = mixColor("#fff6d8", "#ff9e57", dusk); ctx.fill();

  // early stars at dusk
  if (dusk > 0.55) {
    ctx.fillStyle = `rgba(255,250,230,${(dusk - 0.55) * 1.6})`;
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 3) * W, y = hash(i * 7) * 190;
      ctx.fillRect(x, y, hash(i) > 0.8 ? 2.4 : 1.4, 1.4);
    }
  }

  // clouds drifting
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i * 11) * 1500 + t * (4 + i)) % 1500) - 120;
    const cy = 42 + hash(i * 5) * 120, s = 0.7 + hash(i * 13) * 0.9;
    ctx.fillStyle = `rgba(255,${Math.round(lerp(250, 205, dusk))},235,${0.75 - dusk * 0.3})`;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 26]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // gulls
  ctx.strokeStyle = "rgba(40,60,80,0.75)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const gx = ((hash(i * 17) * 1400 + t * (16 + i * 3)) % 1450) - 80;
    const gy = 70 + hash(i * 19) * 110 + Math.sin(t * 1.4 + i * 2) * 7;
    const flap = Math.sin(t * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap); ctx.quadraticCurveTo(gx - 4, gy - 5, gx, gy);
    ctx.quadraticCurveTo(gx + 4, gy - 5, gx + 13, gy + flap);
    ctx.stroke();
  }

  // layered hills and the little lighthouse on the far point
  const hill = (base, amp, color, seed) => {
    ctx.beginPath(); ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, base - Math.sin(x * 0.004 + seed) * amp - hash(seed + x / 32) * amp * 0.35);
    }
    ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  hill(WATER_Y - 58, 44, mixColor("#7fa8a0", "#3d4a72", dusk * 0.8), 2);
  hill(WATER_Y - 22, 30, mixColor("#4e7d74", "#2c3a5e", dusk * 0.8), 9);

  const lx = 1092, ly = WATER_Y - 96;
  ctx.fillStyle = mixColor("#f3ead8", "#8d93b5", dusk * 0.7);
  ctx.beginPath(); ctx.moveTo(lx - 13, ly + 78); ctx.lineTo(lx - 8, ly); ctx.lineTo(lx + 8, ly); ctx.lineTo(lx + 13, ly + 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = mixColor("#c6503f", "#6e3a4a", dusk * 0.6);
  ctx.fillRect(lx - 10.5, ly + 22, 21, 13); ctx.fillRect(lx - 12, ly + 50, 24, 13);
  ctx.fillRect(lx - 9, ly - 12, 18, 13);
  const lampGlow = 0.35 + dusk * 0.65;
  const lg = ctx.createRadialGradient(lx, ly - 5, 2, lx, ly - 5, 90);
  lg.addColorStop(0, `rgba(255,230,160,${lampGlow})`); lg.addColorStop(1, "rgba(255,220,140,0)");
  ctx.fillStyle = lg; ctx.fillRect(lx - 95, ly - 100, 190, 190);
  ctx.beginPath(); ctx.arc(lx, ly - 5, 5.5, 0, Math.PI * 2); ctx.fillStyle = "#ffe9a8"; ctx.fill();
}

// ----------------------------------------------------------------- water
function drawWater(ctx, state, t) {
  const dusk = state.dusk01;
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, mixColor(state.spot.water[0], "#274b7a", dusk * 0.55));
  grad.addColorStop(0.45, mixColor(state.spot.water[1], "#16355e", dusk * 0.6));
  grad.addColorStop(1, mixColor("#0a3d4d", "#0a2242", dusk * 0.6));
  ctx.fillStyle = grad; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // sun glitter path
  const sunX = lerp(980, 760, dusk);
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + hash(i * 23) * 210;
    const spread = 26 + (y - WATER_Y) * 0.55;
    const x = sunX + (hash(i * 29 + Math.floor(t * 2)) - 0.5) * spread * 2;
    ctx.fillStyle = `rgba(255,${Math.round(lerp(226, 170, dusk))},140,${0.5 - (y - WATER_Y) / 520})`;
    ctx.fillRect(x, y, 12 + hash(i) * 26, 2.2);
  }

  // light rays under the surface
  ctx.save(); ctx.globalAlpha = 0.10 - dusk * 0.05;
  ctx.fillStyle = "#dff6ff";
  for (let i = 0; i < 6; i++) {
    const x = 420 + i * 130 + Math.sin(t * 0.4 + i) * 16;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y); ctx.lineTo(x + 46, WATER_Y);
    ctx.lineTo(x + 130, H); ctx.lineTo(x + 30, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // surface wavelets
  ctx.strokeStyle = "rgba(230,250,255,0.5)"; ctx.lineWidth = 1.8;
  for (let i = 0; i < 26; i++) {
    const y = WATER_Y + 6 + hash(i * 31) * 150;
    const x = (hash(i * 37) * W + t * (9 + hash(i) * 14)) % (W + 90) - 45;
    const len = 22 + hash(i * 41) * 44;
    ctx.globalAlpha = 0.16 + hash(i * 43) * 0.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 3.5, x + len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // sandy bed, rocks, kelp and reeds by spot
  ctx.fillStyle = mixColor("#c9b183", "#5d5a72", dusk * 0.65);
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 26 - Math.sin(x * 0.01) * 10 - hash(x) * 8);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

  const kelpCount = state.spot.id === "kelp" ? 15 : state.spot.id === "shallows" ? 5 : 8;
  for (let i = 0; i < kelpCount; i++) {
    const x = 360 + hash(i * 47 + state.spot.id.length) * 860;
    const hgt = 90 + hash(i * 53) * 150;
    ctx.strokeStyle = `rgba(${state.spot.id === "kelp" ? "24,110,80" : "30,120,95"},0.75)`;
    ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, H - 30);
    ctx.quadraticCurveTo(x + Math.sin(t * 0.9 + i * 2) * 18, H - 30 - hgt * 0.55,
      x + Math.sin(t * 0.7 + i) * 26, H - 30 - hgt);
    ctx.stroke();
    ctx.fillStyle = "rgba(70,170,110,0.65)";
    for (let j = 1; j <= 3; j++) {
      const ly2 = H - 30 - hgt * j / 3.4;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t * 0.8 + i + j) * 14 + (j % 2 ? 11 : -11), ly2, 13, 5, j % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // rocks
  for (let i = 0; i < 7; i++) {
    const x = 400 + hash(i * 59) * 820, y = H - 34 - hash(i * 61) * 16, r = 20 + hash(i * 67) * 34;
    ctx.fillStyle = mixColor("#6d7c84", "#3d4460", dusk * 0.6);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.52, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.28, r * 0.42, r * 0.16, -0.3, 0, Math.PI * 2); ctx.fill();
  }
}

// ------------------------------------------------------------------ fish
export function drawFish(ctx, x, y, len, dir, species, t, opts = {}) {
  const wag = Math.sin(t * (opts.wagSpeed || 7) + (opts.phase || 0)) * (opts.wag ?? 0.16);
  const hgt = len * (species.id === "bream" ? 0.52 : species.id === "serpent" ? 0.30 : 0.40);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(opts.tilt || 0);
  if (opts.shadow) ctx.globalAlpha = opts.alpha ?? 0.35;

  // tail
  ctx.save(); ctx.translate(-len * 0.42, 0); ctx.rotate(wag);
  ctx.fillStyle = opts.shadow ? "#0d3442" : species.fin;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-len * 0.30, -hgt * 0.52);
  ctx.quadraticCurveTo(-len * 0.20, 0, -len * 0.30, hgt * 0.52);
  ctx.closePath(); ctx.fill(); ctx.restore();

  // body
  const bodyGrad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  if (opts.shadow) { bodyGrad.addColorStop(0, "#0d3442"); bodyGrad.addColorStop(1, "#0d3442"); }
  else { bodyGrad.addColorStop(0, species.body); bodyGrad.addColorStop(0.62, species.body); bodyGrad.addColorStop(1, species.belly); }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.30, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.52, -hgt * 0.10, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.52, hgt * 0.10, len * 0.30, hgt * 0.34);
  ctx.quadraticCurveTo(-len * 0.1, hgt * 0.62, -len * 0.46, 0);
  ctx.closePath(); ctx.fill();

  if (!opts.shadow) {
    ctx.save(); ctx.clip();
    ctx.fillStyle = species.fin; ctx.globalAlpha = 0.55;
    if (species.pattern === "bars" || species.pattern === "bands") {
      for (let i = 0; i < 5; i++) ctx.fillRect(-len * 0.34 + i * len * 0.17, -hgt / 2, len * 0.07, hgt);
    } else if (species.pattern === "stripe") {
      ctx.fillRect(-len * 0.5, -hgt * 0.09, len, hgt * 0.18);
    } else if (species.pattern === "spots" || species.pattern === "speckle" || species.pattern === "mottle") {
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.4 + hash(i * 3 + len) * len * 0.8, (hash(i * 7 + len) - 0.5) * hgt * 0.8,
          2 + hash(i * 11) * (species.pattern === "mottle" ? 7 : 3.4), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (species.pattern === "koi") {
      ctx.fillStyle = "#e8641e"; ctx.globalAlpha = 0.9;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(-len * 0.3 + hash(i * 13) * len * 0.65, (hash(i * 17) - 0.5) * hgt * 0.55,
          len * (0.08 + hash(i) * 0.09), hgt * 0.22, hash(i) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (species.pattern === "scale") {
      ctx.strokeStyle = "rgba(120,85,20,0.45)"; ctx.lineWidth = 1.4;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
        ctx.beginPath(); ctx.arc(-len * 0.36 + c * len * 0.12, -hgt * 0.3 + r * hgt * 0.2, len * 0.055, 0, Math.PI); ctx.stroke();
      }
    }
    ctx.restore();

    // dorsal + pectoral fins
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.16, -hgt * 0.42);
    ctx.quadraticCurveTo(len * 0.02, -hgt * 0.85, len * 0.20, -hgt * 0.36);
    ctx.quadraticCurveTo(0, -hgt * 0.30, -len * 0.16, -hgt * 0.42);
    ctx.fill();
    ctx.save(); ctx.translate(len * 0.16, hgt * 0.18); ctx.rotate(0.7 + wag * 1.6);
    ctx.beginPath(); ctx.ellipse(0, len * 0.09, len * 0.055, len * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (species.whiskers) {
      ctx.strokeStyle = species.fin; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(len * 0.48, s * hgt * 0.08);
        ctx.quadraticCurveTo(len * 0.66, s * hgt * 0.30, len * 0.60, s * hgt * 0.52);
        ctx.stroke();
      }
    }
    // gill + eye + mouth
    ctx.strokeStyle = "rgba(30,40,50,0.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(len * 0.30, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.13, Math.max(2.6, len * 0.035), 0, Math.PI * 2);
    ctx.fillStyle = "#17242e"; ctx.fill();
    ctx.beginPath(); ctx.arc(len * 0.395, -hgt * 0.16, Math.max(1, len * 0.012), 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.strokeStyle = "rgba(30,40,50,0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(len * 0.50, hgt * 0.05, len * 0.045, 0.4, 2.4); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------ dock+angler
function drawDock(ctx, state, t) {
  const dusk = state.dusk01;
  // posts into the water
  ctx.fillStyle = mixColor("#6b4a30", "#3a3350", dusk * 0.6);
  for (const px of [46, 150, 252, 306]) ctx.fillRect(px, WATER_Y - 4, 15, 150);
  // planks
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 38;
    ctx.fillStyle = mixColor(i % 2 ? "#96683f" : "#a87448", "#4c4060", dusk * 0.55);
    ctx.fillRect(x, WATER_Y - 16, 35, 15);
    ctx.fillStyle = "rgba(60,35,18,0.5)";
    ctx.fillRect(x, WATER_Y - 3, 35, 2.4);
  }
  ctx.fillStyle = mixColor("#7c5636", "#413656", dusk * 0.55);
  ctx.fillRect(-10, WATER_Y - 1, DOCK_END + 16, 9);

  // crates, bucket, coiled rope
  ctx.fillStyle = mixColor("#b07f4a", "#5a4a66", dusk * 0.5);
  ctx.fillRect(38, WATER_Y - 58, 46, 42); ctx.fillRect(52, WATER_Y - 92, 38, 34);
  ctx.strokeStyle = "rgba(70,45,22,0.65)"; ctx.lineWidth = 2.4;
  ctx.strokeRect(38, WATER_Y - 58, 46, 42); ctx.strokeRect(52, WATER_Y - 92, 38, 34);
  ctx.beginPath(); ctx.moveTo(38, WATER_Y - 58); ctx.lineTo(84, WATER_Y - 16);
  ctx.moveTo(84, WATER_Y - 58); ctx.lineTo(38, WATER_Y - 16); ctx.stroke();
  ctx.fillStyle = "#4e7d8c";
  ctx.beginPath(); ctx.moveTo(150, WATER_Y - 16); ctx.lineTo(156, WATER_Y - 48);
  ctx.lineTo(188, WATER_Y - 48); ctx.lineTo(194, WATER_Y - 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#bfe3ee"; ctx.beginPath(); ctx.ellipse(172, WATER_Y - 48, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  if (state.catchCount > 0) drawFish(ctx, 172, WATER_Y - 52, 34, 1, state.lastSpecies || state.log[0].species, t, { tilt: -0.5, wag: 0.3 });
  ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 3.4;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(112, WATER_Y - 20 - i * 3, 20 - i * 4, 6 - i, 0, 0, Math.PI * 2); ctx.stroke(); }

  // lantern posts — the cove's namesake, brighter as dusk falls
  for (const lx of [96, 292]) {
    ctx.fillStyle = mixColor("#5d4128", "#332c48", dusk * 0.6);
    ctx.fillRect(lx - 3.5, WATER_Y - 128, 7, 112);
    ctx.fillRect(lx - 3.5, WATER_Y - 128, 30, 6);
    const hx = lx + 24, hy = WATER_Y - 104 + Math.sin(t * 1.6 + lx) * 2.5;
    ctx.strokeStyle = "#3c2c1c"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx, WATER_Y - 122); ctx.lineTo(hx, hy - 14); ctx.stroke();
    const glowA = 0.30 + dusk * 0.62;
    const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, 86);
    g.addColorStop(0, `rgba(255,205,110,${glowA})`); g.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = g; ctx.fillRect(hx - 90, hy - 90, 180, 180);
    ctx.fillStyle = "#2e2a33"; roundRect(ctx, hx - 11, hy - 15, 22, 30, 5); ctx.fill();
    ctx.fillStyle = "#ffd98a"; roundRect(ctx, hx - 7.5, hy - 11, 15, 22, 4); ctx.fill();
    ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.ellipse(hx, hy + 1, 4, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    // lantern light pooling on the water
    ctx.fillStyle = `rgba(255,205,120,${0.10 + dusk * 0.16})`;
    ctx.beginPath(); ctx.ellipse(hx + 6, WATER_Y + 26, 44, 8, 0, 0, Math.PI * 2); ctx.fill();
  }

  // reeds at the dock edge
  ctx.strokeStyle = mixColor("#4e8a52", "#2c4a58", dusk * 0.6); ctx.lineWidth = 3.4; ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const x = 322 + hash(i * 71) * 60, hgt = 44 + hash(i * 73) * 56;
    ctx.beginPath(); ctx.moveTo(x, WATER_Y + 16);
    ctx.quadraticCurveTo(x + Math.sin(t * 1.1 + i) * 7, WATER_Y + 16 - hgt * 0.6,
      x + Math.sin(t * 0.9 + i * 2) * 12, WATER_Y + 16 - hgt);
    ctx.stroke();
    if (i % 3 === 0) { ctx.fillStyle = "#7a4a28"; ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 0.9 + i * 2) * 12, WATER_Y + 8 - hgt, 4, 11, 0.15, 0, Math.PI * 2); ctx.fill(); }
  }
}

function drawAngler(ctx, state, t) {
  const { x, y } = ANGLER;
  const tip = rodTip(state, t);
  const lean = state.phase === "fight" ? state.fight.lean * 7 : state.phase === "charging" ? -state.power * 6 : Math.sin(t * 1.1) * 1.6;
  ctx.save(); ctx.translate(x, y);
  // shadow
  ctx.fillStyle = "rgba(20,30,40,0.28)";
  ctx.beginPath(); ctx.ellipse(2, 2, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
  // legs + boots
  ctx.strokeStyle = "#3d4a63"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-2, -52); ctx.lineTo(-13, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(17, -4); ctx.stroke();
  ctx.fillStyle = "#2c2c34";
  ctx.fillRect(-24, -8, 20, 8); ctx.fillRect(9, -8, 21, 8);
  // coat
  ctx.save(); ctx.rotate(lean * 0.008);
  const coat = ctx.createLinearGradient(0, -118, 0, -44);
  coat.addColorStop(0, "#d96f3c"); coat.addColorStop(1, "#b34f27");
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -46); ctx.quadraticCurveTo(-21, -96, -11, -114);
  ctx.quadraticCurveTo(2, -124, 15, -114);
  ctx.quadraticCurveTo(23, -92, 19, -46);
  ctx.quadraticCurveTo(0, -38, -17, -46); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(-17, -58, 37, 7); // belt
  ctx.fillStyle = "#ffe9b8"; ctx.fillRect(-3, -114, 7, 52); // scarf tail
  // head + hat
  ctx.beginPath(); ctx.arc(3, -130, 15.5, 0, Math.PI * 2); ctx.fillStyle = "#f0bd93"; ctx.fill();
  ctx.fillStyle = "#5a3d24";
  ctx.beginPath(); ctx.ellipse(3, -141, 25, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-13, -141); ctx.quadraticCurveTo(0, -164, 16, -152);
  ctx.quadraticCurveTo(20, -144, 19, -141); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d96f3c"; ctx.fillRect(-13, -146, 32, 5.5);
  ctx.beginPath(); ctx.arc(11, -129, 2.1, 0, Math.PI * 2); ctx.fillStyle = "#26313c"; ctx.fill();
  ctx.strokeStyle = "rgba(120,70,40,0.8)"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(12, -121, 4.6, 0.25, 1.7); ctx.stroke();
  ctx.restore();
  // arms to the rod grip
  const grip = { x: 34 + lean, y: -96 };
  ctx.strokeStyle = "#c75d31"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, -106); ctx.quadraticCurveTo(26, -92, grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -100); ctx.quadraticCurveTo(18, -84, grip.x - 9, grip.y + 9); ctx.stroke();
  ctx.fillStyle = "#f0bd93";
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(grip.x - 9, grip.y + 9, 5.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // the rod itself, bending with the load
  const base = { x: x + grip.x - 26, y: y + grip.y + 20 };
  ctx.strokeStyle = state.rod.id === "tideglass" ? "#7fd4d9" : state.rod.id === "cane" ? "#a8743c" : "#7a5a34";
  ctx.lineWidth = 4.6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo(x + grip.x + 62, y + grip.y - 44, tip.x, tip.y);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(x + grip.x + 62, y + grip.y - 44);
  ctx.quadraticCurveTo(tip.x - 34, tip.y + 16, tip.x, tip.y); ctx.stroke();
  // reel
  ctx.beginPath(); ctx.arc(x + grip.x - 4, y + grip.y + 13, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = "#39434f"; ctx.fill();
  ctx.strokeStyle = "#c8d2da"; ctx.lineWidth = 2; ctx.stroke();
  return tip;
}

function drawLineAndBobber(ctx, state, t, tip) {
  const b = state.bobber;
  if (state.phase === "idle" || state.phase === "charging") {
    // lure dangling at the tip, aim marker on the water while charging
    const lx = tip.x + Math.sin(t * 2.1) * 5, ly = tip.y + 34 + Math.cos(t * 1.7) * 3;
    ctx.strokeStyle = "rgba(240,248,255,0.85)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx, ly + 4, 5, 0, Math.PI * 2);
    ctx.fillStyle = state.bait.id === "lure" ? "#ffd166" : state.bait.id === "grub" ? "#ffb84d" : "#e84f4f"; ctx.fill();
    if (state.phase === "charging") {
      const ax = state.aimX;
      ctx.strokeStyle = "rgba(255,225,160,0.9)"; ctx.lineWidth = 2;
      ctx.setLineDash([6, 7]);
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + ax) / 2, tip.y - 130 - state.power * 60, ax, WATER_Y + 10);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(ax, WATER_Y + 12, 26 + Math.sin(t * 6) * 4, 7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffe1a0"; ctx.stroke();
    }
    return;
  }
  if (!b.active) return;
  const leapOff = state.phase === "fight" && state.fight.leap > 0 ? Math.sin(Math.min(1, state.fight.leap) * Math.PI) * 74 : 0;
  const target = state.phase === "fight" && state.fight.fishPos ? { x: state.fight.fishPos.x + 40, y: state.fight.fishPos.y - leapOff } : b;
  const sag = state.phase === "fight" ? Math.max(4, 42 - state.fight.tension * 44) : 30;
  ctx.strokeStyle = state.phase === "fight" && state.fight.tension > 0.82
    ? "rgba(255,120,100,0.95)" : "rgba(240,248,255,0.88)";
  ctx.lineWidth = state.phase === "fight" ? 1.9 : 1.4;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.min(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();
  if (state.phase !== "fight") {
    // bobber: red cap, white belly, dipped by nibbles
    const dip = state.bobberDip || 0;
    ctx.save(); ctx.translate(b.x, b.y + dip);
    ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, Math.PI * 2); ctx.fillStyle = "#e84f4f"; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fillStyle = "#f6f2e8"; ctx.fill();
    ctx.fillRect(-1.6, -17, 3.2, 10);
    ctx.beginPath(); ctx.arc(0, -18, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = state.phase === "bite" ? "#ffe066" : "#ffd166"; ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------- HUD
function drawHud(ctx, state, t) {
  panel(ctx, 14, 12, W - 28, 56, 0.78);
  text(ctx, "🏮 LANTERN TIDE", 30, 41, 24, "#ffd98a", "left", 800);

  // spot tabs
  state.spots.forEach((s, i) => {
    const x = 420 + i * 168, active = s.id === state.spot.id;
    roundRect(ctx, x, 22, 158, 36, 10);
    ctx.fillStyle = active ? "rgba(255,190,90,0.92)" : "rgba(255,255,255,0.10)"; ctx.fill();
    text(ctx, `${s.key}  ${s.name}`, x + 79, 41, 16.5, active ? "#3a2a12" : "#dcebf2", "center", 700);
  });

  // day clock: a sun sliding to dusk
  const cx = 958;
  text(ctx, state.clockLabel, cx, 31, 17, "#f6ecd8", "center", 700);
  roundRect(ctx, cx - 62, 46, 124, 8, 4); ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
  roundRect(ctx, cx - 62, 46, 124 * Math.min(1, state.day01), 8, 4);
  const cg = ctx.createLinearGradient(cx - 62, 0, cx + 62, 0);
  cg.addColorStop(0, "#ffe9a8"); cg.addColorStop(1, "#ff8a4d");
  ctx.fillStyle = cg; ctx.fill();

  text(ctx, `🐟 ${state.catchCount} caught`, 1086, 31, 19, "#f6ecd8", "left", 800);
  text(ctx, `🪙 ${state.coins}`, 1086, 54, 18, "#ffd166", "left", 800);
  text(ctx, state.muted ? "M: sound off" : "M: sound", 1246, 54, 13, "#9fc0d0", "right", 500);
}

function drawLogPanel(ctx, state, t) {
  const x = 1018, y = 80, w = 248, h = 402;
  panel(ctx, x, y, w, h, 0.80);
  text(ctx, "📒 Catch Log", x + 16, y + 28, 19, "#ffd98a", "left", 800);
  text(ctx, `worth 🪙 ${state.dayWorth}`, x + w - 14, y + 28, 15, "#ffd166", "right", 700);
  ctx.strokeStyle = "rgba(255,214,150,0.4)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 16, y + 46); ctx.lineTo(x + w - 16, y + 46); ctx.stroke();

  if (state.log.length === 0) {
    text(ctx, "Nothing yet — the cove", x + w / 2, y + 96, 16, "#bcd6e2", "center", 500);
    text(ctx, "is keeping its secrets.", x + w / 2, y + 120, 16, "#bcd6e2", "center", 500);
    text(ctx, "Cast far for deep fish,", x + w / 2, y + 162, 15, "#8fb2c4", "center", 500);
    text(ctx, "cast near for quick bites.", x + w / 2, y + 184, 15, "#8fb2c4", "center", 500);
  }
  state.log.slice(0, 7).forEach((entry, i) => {
    const ey = y + 74 + i * 44;
    if (i === 0 && state.phase === "caught") {
      roundRect(ctx, x + 8, ey - 19, w - 16, 40, 9);
      ctx.fillStyle = "rgba(255,205,110,0.20)"; ctx.fill();
    }
    drawFish(ctx, x + 38, ey, 46, 1, entry.species, t, { phase: i * 1.3, wag: 0.1 });
    text(ctx, entry.species.name, x + 72, ey - 9, 16, "#f6ecd8", "left", 700);
    text(ctx, `${entry.kg.toFixed(2)} kg · ${entry.species.rarity}`, x + 72, ey + 11, 13.5, RARITY_COLOR[entry.species.rarity], "left", 600);
    text(ctx, `🪙${entry.coins}`, x + w - 14, ey, 16, "#ffd166", "right", 800);
  });

  const gy = y + h - 58;
  ctx.beginPath(); ctx.moveTo(x + 16, gy - 14); ctx.lineTo(x + w - 16, gy - 14); ctx.stroke();
  text(ctx, `🎣 ${state.rod.name}`, x + 18, gy + 2, 15, "#dcebf2", "left", 600);
  text(ctx, `🪱 ${state.bait.name}`, x + 18, gy + 26, 15, "#dcebf2", "left", 600);
  text(ctx, "B — shop", x + w - 16, gy + 2, 14.5, "#ffd98a", "right", 700);
}

function drawMeters(ctx, state, t) {
  const cx = 640;
  if (state.phase === "charging") {
    panel(ctx, cx - 190, H - 96, 380, 72, 0.82);
    text(ctx, "CAST POWER", cx, H - 78, 15, "#ffd98a", "center", 800);
    roundRect(ctx, cx - 160, H - 64, 320, 18, 9); ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
    const g = ctx.createLinearGradient(cx - 160, 0, cx + 160, 0);
    g.addColorStop(0, "#7fd47f"); g.addColorStop(0.65, "#ffd166"); g.addColorStop(1, "#ff7a59");
    roundRect(ctx, cx - 160, H - 64, 320 * state.power, 18, 9); ctx.fillStyle = g; ctx.fill();
    text(ctx, state.power > 0.86 ? "DEEP WATER!" : state.power > 0.5 ? "mid-cove…" : "the shallows…",
      cx, H - 36, 15, "#f6ecd8", "center", 600);
  }
  if (state.phase === "fight") {
    const f = state.fight;
    panel(ctx, cx - 250, H - 108, 500, 88, 0.85);
    text(ctx, `${f.species.name}  ·  ${f.kg.toFixed(1)} kg`, cx - 228, H - 88, 19, RARITY_COLOR[f.species.rarity], "left", 800);
    text(ctx, `${Math.max(0, f.distance).toFixed(1)} m to the dock`, cx + 228, H - 88, 16, "#dcebf2", "right", 700);
    // tension bar with the safe green band
    const bx = cx - 228, bw = 456;
    roundRect(ctx, bx, H - 72, bw, 20, 10); ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fill();
    roundRect(ctx, bx + bw * 0.38, H - 72, bw * 0.40, 20, 6); ctx.fillStyle = "rgba(110,220,130,0.55)"; ctx.fill();
    roundRect(ctx, bx + bw * 0.84, H - 72, bw * 0.16, 20, 6); ctx.fillStyle = "rgba(255,90,70,0.65)"; ctx.fill();
    const tx = bx + bw * Math.min(1, f.tension);
    ctx.fillStyle = f.tension > 0.84 ? "#ff5a46" : "#fff3cf";
    ctx.beginPath(); ctx.moveTo(tx, H - 78); ctx.lineTo(tx - 8, H - 90); ctx.lineTo(tx + 8, H - 90); ctx.closePath(); ctx.fill();
    ctx.fillRect(tx - 2.2, H - 72, 4.4, 20);
    text(ctx, "LINE TENSION", bx, H - 38, 13.5, "#9fc0d0", "left", 700);
    const hint = f.surge > 0 ? "⚠ IT SURGES — ease off!"
      : f.runDir !== 0 ? `it runs ${f.runDir < 0 ? "◀ left — lean A" : "right ▶ — lean D"}`
      : "hold SPACE / mouse to reel · release to ease";
    text(ctx, hint, cx + 228, H - 38, 15.5, f.surge > 0 ? "#ff9a86" : "#f6ecd8", "right", 700);
  }
  if (state.phase === "bite") {
    const pulse = 1 + Math.sin(t * 18) * 0.06;
    ctx.save(); ctx.translate(cx, 168); ctx.scale(pulse, pulse);
    panel(ctx, -170, -34, 340, 68, 0.9);
    text(ctx, "❗ BITE — STRIKE! ❗", 0, -8, 27, "#ffe066", "center", 800);
    text(ctx, "SPACE or click, now!", 0, 18, 16, "#f6ecd8", "center", 600);
    ctx.restore();
  }
}

function drawBanner(ctx, state) {
  if (!state.message) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.messageT / 0.4);
  panel(ctx, 340, 84, 600, state.subMessage ? 76 : 54, 0.78);
  text(ctx, state.message, 640, state.subMessage ? 110 : 111, 24, "#fff3cf", "center", 800);
  if (state.subMessage) text(ctx, state.subMessage, 640, 140, 16.5, "#bcd6e2", "center", 500);
  ctx.restore();
}

function drawHelpBar(ctx, state) {
  panel(ctx, 14, H - 52, 620, 40, 0.72);
  text(ctx, "Hold SPACE/mouse: charge cast · release: cast · aim with mouse",
    30, H - 39, 14.5, "#dcebf2", "left", 600);
  text(ctx, "1/2/3 spots · B shop · H help · M sound · P pause",
    30, H - 19, 14.5, "#9fc0d0", "left", 600);
}

// -------------------------------------------------------------- overlays
function drawShop(ctx, state, t) {
  ctx.fillStyle = "rgba(6,24,38,0.55)"; ctx.fillRect(0, 0, W, H);
  const x = 300, y = 78, w = 680, h = 566;
  panel(ctx, x, y, w, h, 0.96);
  text(ctx, "🛖 Old Tam's Tackle Stall", x + w / 2, y + 40, 30, "#ffd98a", "center", 800);
  text(ctx, `"Coins in hand: 🪙 ${state.coins} — spend 'em before dusk, angler."`,
    x + w / 2, y + 72, 16.5, "#bcd6e2", "center", 500);

  const row = (item, ry, owned, equipped, kind, index) => {
    roundRect(ctx, x + 34, ry, w - 68, 54, 12);
    ctx.fillStyle = equipped ? "rgba(255,205,110,0.22)" : "rgba(255,255,255,0.07)"; ctx.fill();
    ctx.strokeStyle = equipped ? "rgba(255,214,150,0.8)" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, `${kind === "bait" ? "🪱" : "🎣"} ${item.name}`, x + 56, ry + 21, 19, "#f6ecd8", "left", 800);
    text(ctx, item.note, x + 56, ry + 40, 14, "#9fc0d0", "left", 500);
    const label = equipped ? "EQUIPPED" : owned ? "equip (free)" : `🪙 ${item.price}`;
    const afford = owned || state.coins >= item.price;
    text(ctx, label, x + w - 58, ry + 21, 18, equipped ? "#9fe0a8" : afford ? "#ffd166" : "#ff9a86", "right", 800);
    text(ctx, `press ${kind === "bait" ? "QWE"[index] : "ASD"[index]}`, x + w - 58, ry + 40, 13, "#8fb2c4", "right", 600);
  };

  text(ctx, "BAIT — rarer fish, faster bites", x + 36, y + 104, 16, "#ffd98a", "left", 800);
  state.baits.forEach((b, i) => row(b, y + 118 + i * 62, state.ownedBaits.includes(b.id), state.bait.id === b.id, "bait", i));
  text(ctx, "RODS — stronger line, faster reel", x + 36, y + 316, 16, "#ffd98a", "left", 800);
  state.rods.forEach((r, i) => row(r, y + 330 + i * 62, state.ownedRods.includes(r.id), state.rod.id === r.id, "rod", i));
  text(ctx, "B or Esc to close · the day is ticking…", x + w / 2, y + h - 20, 15, "#8fb2c4", "center", 600);
}

function drawCatchCard(ctx, state, t) {
  const c = state.lastCatch;
  if (!c) return;
  const pop = Math.min(1, state.caughtT * 3.2);
  const ease = 1 - Math.pow(1 - pop, 3);
  ctx.save();
  ctx.translate(640, 330); ctx.scale(0.8 + ease * 0.2, 0.8 + ease * 0.2);
  ctx.globalAlpha = ease;
  panel(ctx, -260, -168, 520, 336, 0.94);
  text(ctx, c.species.rarity === "Legendary" ? "✨ LEGENDARY CATCH! ✨" : "🎉 Caught!",
    0, -132, 26, RARITY_COLOR[c.species.rarity], "center", 800);
  // sparkles
  for (let i = 0; i < 14; i++) {
    const sx = Math.sin(i * 2.4 + t * 2) * 210, sy = -70 + hash(i * 3) * 130;
    ctx.fillStyle = `rgba(255,225,150,${0.5 + Math.sin(t * 5 + i) * 0.4})`;
    ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  drawFish(ctx, 0, -44, Math.min(300, c.species.len * 2.1), 1, c.species, t, { wag: 0.22, wagSpeed: 9 });
  text(ctx, c.species.name, 0, 42, 34, "#fff3cf", "center", 800);
  text(ctx, `${c.kg.toFixed(2)} kg · ${c.species.rarity}${c.isRecord ? " · ★ new record!" : ""}`,
    0, 76, 19, RARITY_COLOR[c.species.rarity], "center", 700);
  text(ctx, `sold to Old Tam for 🪙 ${c.coins}   ·   catch #${state.catchCount} today`,
    0, 108, 17, "#ffd166", "center", 700);
  text(ctx, "SPACE / click to cast again", 0, 142, 15.5, "#9fc0d0", "center", 600);
  ctx.restore();
}

function drawDayEnd(ctx, state, t) {
  ctx.fillStyle = "rgba(8,18,40,0.62)"; ctx.fillRect(0, 0, W, H);
  const x = 340, y = 84, w = 600, h = 552;
  panel(ctx, x, y, w, h, 0.96);
  text(ctx, "🌙 Dusk settles on Emberwick Cove", x + w / 2, y + 44, 29, "#ffd98a", "center", 800);
  text(ctx, state.catchCount === 0
    ? "No fish today — but the lanterns still look lovely."
    : `${state.catchCount} fish · the day was worth 🪙 ${state.dayWorth}`,
    x + w / 2, y + 82, 19, "#f6ecd8", "center", 700);
  state.log.slice(0, 8).forEach((entry, i) => {
    const ey = y + 126 + i * 42;
    drawFish(ctx, x + 84, ey, 54, 1, entry.species, t, { phase: i, wag: 0.08 });
    text(ctx, entry.species.name, x + 130, ey, 18, "#f6ecd8", "left", 700);
    text(ctx, `${entry.kg.toFixed(2)} kg`, x + 380, ey, 17, "#bcd6e2", "right", 600);
    text(ctx, `🪙 ${entry.coins}`, x + w - 52, ey, 18, "#ffd166", "right", 800);
  });
  if (state.bestCatch) {
    text(ctx, `★ Best of the day: ${state.bestCatch.species.name}, ${state.bestCatch.kg.toFixed(2)} kg`,
      x + w / 2, y + h - 76, 18, "#ffe9a8", "center", 800);
  }
  text(ctx, "Press R for a new day at dawn", x + w / 2, y + h - 38, 17, "#9fc0d0", "center", 700);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = "rgba(6,24,38,0.55)"; ctx.fillRect(0, 0, W, H);
  const x = 330, y = 92, w = 620, h = 536;
  panel(ctx, x, y, w, h, 0.96);
  text(ctx, "🎣 How to fish Lantern Tide", x + w / 2, y + 42, 29, "#ffd98a", "center", 800);
  const lines = [
    ["CAST", "Aim with the mouse. Hold SPACE or mouse to charge,"],
    ["", "release to cast. Far casts reach deep, rare fish."],
    ["WAIT", "Watch the bobber. Nibbles dip it — don't strike yet!"],
    ["STRIKE", "When BITE flashes, press SPACE/click fast to hook."],
    ["FIGHT", "Hold to reel, release to ease. Keep tension in the"],
    ["", "green: red snaps the line, slack lets it shake free."],
    ["LEAN", "A / D (or ◀ ▶) lean against the fish's runs."],
    ["SPOTS", "1 Reed Shallows · 2 Lantern Pier · 3 Kelp Rocks."],
    ["SHOP", "B opens Old Tam's stall: bait lures rarer fish,"],
    ["", "rods hold stronger line and reel faster."],
    ["DAY", "Dawn to dusk in one sitting. Dusk wakes legends."],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, x + 52, y + 96 + i * 36, 17, "#ffd98a", "left", 800);
    text(ctx, v, x + 150, y + 96 + i * 36, 17, "#e8f2f8", "left", 500);
  });
  text(ctx, "H or Esc to close", x + w / 2, y + h - 28, 15.5, "#8fb2c4", "center", 600);
}

// ------------------------------------------------------------------ scene
export function drawScene(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, state, t);
  drawWater(ctx, state, t);

  // ambient fish shadows cruising under the surface
  for (const s of state.shadows) {
    drawFish(ctx, s.x, s.y, s.len, s.dir, s.species, t,
      { shadow: true, alpha: s.alpha, phase: s.phase, wag: 0.13 });
  }
  // the hooked fish, thrashing on the line
  if (state.phase === "fight" && state.fight.fishPos) {
    const f = state.fight;
    const leap = f.leap > 0 ? Math.sin(Math.min(1, f.leap) * Math.PI) : 0;
    drawFish(ctx, f.fishPos.x, f.fishPos.y - leap * 74, f.species.len * (0.8 + f.kg / f.species.maxKg * 0.45),
      f.fishDir, f.species, t,
      { wag: 0.34, wagSpeed: 13, tilt: leap * -0.55 * f.fishDir + (f.surge > 0 ? 0.18 * f.fishDir : 0) });
    if (leap > 0.15) {
      ctx.fillStyle = "rgba(230,250,255,0.85)";
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.arc(f.fishPos.x + (hash(i * 3 + Math.floor(t * 8)) - 0.5) * 70,
          WATER_Y + 6 - hash(i * 7) * 26 * leap, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ripples + splash particles
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(235,250,255,${Math.max(0, 0.65 - r.age * 0.55)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 8 + r.age * 52, 3 + r.age * 13, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawDock(ctx, state, t);
  const tip = drawAngler(ctx, state, t);
  drawLineAndBobber(ctx, state, t, tip);

  // foreground water sheen over the dock posts
  ctx.fillStyle = "rgba(180,235,250,0.10)";
  ctx.fillRect(0, WATER_Y, W, 5);

  drawHud(ctx, state, t);
  drawLogPanel(ctx, state, t);
  drawBanner(ctx, state);
  drawMeters(ctx, state, t);
  if (state.phase === "idle" || state.phase === "charging" || state.phase === "waiting") drawHelpBar(ctx, state);
  if (state.phase === "caught") drawCatchCard(ctx, state, t);
  if (state.shopOpen) drawShop(ctx, state, t);
  if (state.helpOpen) drawHelp(ctx, state);
  if (state.dayOver) drawDayEnd(ctx, state, t);
  if (state.paused && !state.dayOver) {
    ctx.fillStyle = "rgba(6,24,38,0.45)"; ctx.fillRect(0, 0, W, H);
    panel(ctx, 490, 300, 300, 110, 0.94);
    text(ctx, "⏸ Paused", 640, 338, 30, "#ffd98a", "center", 800);
    text(ctx, "P to keep fishing", 640, 376, 16, "#bcd6e2", "center", 600);
  }

  // soft vignette
  const v = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(4,18,30,0.34)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
