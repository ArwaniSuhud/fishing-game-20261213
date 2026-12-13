// Lantern Tide — game logic. A day at Emberwick Cove, dawn to dusk:
// aim and charge a cast, read the nibbles, strike on the bite, then fight
// the fish on tension — reel in the green, ease through its surges, lean
// against its runs — and spend the day's coins at Old Tam's tackle stall.

import { SPOTS, BAITS, RODS, SPECIES, pickSpecies, rollWeight, coinValue } from "./species.js";
import { drawScene, W, H, WATER_Y, DOCK_END } from "./render.js";
import { CoveAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new CoveAudio();

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
if (SHOT) {
  // Screenshot scenes fill the frame exactly: no page chrome around the cove.
  document.getElementById("fallback").style.display = "none";
  document.getElementById("stage").style.padding = "0";
  canvas.style.width = "1280px";
  canvas.style.borderRadius = "0";
}
let seed = Number(params.get("seed") || 20261213);
function roll() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

const DAY_SECONDS = 300;
const state = {
  spots: SPOTS, baits: BAITS, rods: RODS,
  spot: SPOTS[1], bait: BAITS[0], rod: RODS[0],
  ownedBaits: ["worm"], ownedRods: ["twig"],
  phase: "idle", paused: false, shopOpen: false, helpOpen: false, dayOver: false,
  day01: 0.06, dusk01: 0.08, clockLabel: "☀ 06:50",
  coins: 12, catchCount: 0, dayWorth: 0, log: [], records: {},
  lastCatch: null, lastSpecies: null, bestCatch: null, caughtT: 0,
  power: 0, powerDir: 1, aimX: 720,
  bobber: { active: false, x: 0, y: 0, vx: 0, vy: 0, targetX: 0 },
  bobberDip: 0, castDepth: 0.4, castDistance: 10,
  waitT: 0, biteAt: 0, nibbleAt: [], biteWindow: 0, hooked: null,
  fight: null, shadows: [], particles: [], ripples: [],
  message: "", subMessage: "", messageT: 0, muted: false,
  holding: false, keys: {}, gullT: 6,
};

function say(message, sub = "", seconds = 3.2) {
  state.message = message; state.subMessage = sub; state.messageT = seconds;
}

function splashAt(x, y, n = 16, power = 1) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, vx: (roll() - 0.5) * 190 * power, vy: -(60 + roll() * 190) * power,
      r: 1.6 + roll() * 3.2, age: 0, life: 0.55 + roll() * 0.5,
      color: roll() > 0.4 ? "#e8fbff" : "#a8dcf0",
    });
  }
  state.ripples.push({ x, y: WATER_Y + 10, age: 0 });
}

function spawnShadows() {
  state.shadows = [];
  const pool = SPECIES.filter((s) => s.spots.includes(state.spot.id));
  for (let i = 0; i < 7; i++) {
    const sp = pool[Math.floor(roll() * pool.length)];
    state.shadows.push({
      species: sp, x: 400 + roll() * 580, y: WATER_Y + 60 + roll() * 250,
      len: sp.len * (0.75 + roll() * 0.5), dir: roll() > 0.5 ? 1 : -1,
      speed: 14 + roll() * 30, alpha: 0.20 + roll() * 0.22, phase: roll() * 9,
    });
  }
}

function setSpot(index, announce = true) {
  if (state.phase === "fight" || state.phase === "bite") return;
  state.spot = SPOTS[index];
  spawnShadows();
  resetCast();
  if (announce) say(`📍 ${state.spot.name}`, state.spot.note, 2.6);
}

function resetCast() {
  state.phase = "idle";
  state.bobber.active = false;
  state.bobberDip = 0;
  state.fight = null;
  state.hooked = null;
  state.power = 0;
}

function startCharge() {
  if (state.phase !== "idle" || state.shopOpen || state.helpOpen || state.dayOver || state.paused) return;
  state.phase = "charging";
  state.power = 0; state.powerDir = 1;
}

function releaseCast() {
  if (state.phase !== "charging") return;
  const power = Math.max(0.12, state.power);
  const targetX = Math.max(430, Math.min(985, 430 + (state.aimX - 430) * 0.35 + power * 430));
  state.bobber = {
    active: true, x: 408, y: WATER_Y - 150,
    vx: (targetX - 408) / 0.85, vy: -(210 + power * 190), targetX,
  };
  state.castDepth = Math.min(0.97, 0.12 + power * 0.85);
  state.castDistance = 5 + power * 15;
  state.phase = "casting";
  audio.castWhoosh();
}

function landBobber() {
  const b = state.bobber;
  b.x = b.targetX; b.y = WATER_Y + 8;
  state.phase = "waiting";
  state.waitT = 0;
  const rate = state.spot.biteRate * state.bait.biteRate;
  state.biteAt = (3.2 + roll() * 5.5) / rate;
  state.nibbleAt = [0.35, 0.62, 0.85].map((f) => state.biteAt * f + roll() * 0.3);
  state.hooked = pickSpecies(state.spot, state.bait, state.castDepth, state.dusk01, roll);
  splashAt(b.x, WATER_Y + 8, 18, 0.9);
  audio.splash(false);
  say(state.castDepth > 0.75 ? "Deep water… something old lives down there."
    : state.castDepth > 0.45 ? "A good cast. Watch the bobber."
    : "Shallows. Quick bites, small fish.", "", 2.2);
}

function strike() {
  if (state.phase === "bite") {
    const species = state.hooked;
    const kg = rollWeight(species, roll);
    state.fight = {
      species, kg, distance: state.castDistance, tension: 0.55,
      fishPos: { x: state.bobber.x, y: WATER_Y + 70 + state.castDepth * 190 },
      fishDir: -1, lean: 0, runDir: 0, runT: 1.6, surge: 0, surgeT: 3.4,
      snapT: 0, slackT: 0, leap: 0, leapT: 2.2, reelClickT: 0, creakT: 0,
    };
    state.phase = "fight";
    state.bobber.active = false;
    splashAt(state.bobber.x, WATER_Y + 8, 26, 1.3);
    audio.hookSet(); audio.splash(true);
    say(`🎣 Hooked a ${species.name}!`, "Hold to reel — keep the tension in the green.", 2.6);
  } else if (state.phase === "waiting" || state.phase === "casting") {
    splashAt(state.bobber.x, WATER_Y + 8, 12, 0.8);
    audio.escape();
    say("Too soon! You spooked it.", "Wait for the BITE flash — nibbles are just teasing.", 2.8);
    resetCast();
  }
}

function landCatch() {
  const f = state.fight;
  const coins = coinValue(f.species, f.kg);
  const isRecord = !state.records[f.species.id] || f.kg > state.records[f.species.id];
  if (isRecord) state.records[f.species.id] = f.kg;
  const entry = { species: f.species, kg: f.kg, coins, isRecord };
  state.log.unshift(entry);
  state.catchCount += 1;
  state.coins += coins;
  state.dayWorth += coins;
  state.lastCatch = entry;
  state.lastSpecies = f.species;
  if (!state.bestCatch || coins > state.bestCatch.coins) state.bestCatch = entry;
  state.phase = "caught";
  state.caughtT = 0;
  state.fight = null;
  splashAt(DOCK_END + 46, WATER_Y + 6, 34, 1.5);
  audio.catchFanfare(f.species.rarity === "Legendary");
  setTimeout(() => audio.coin(), 420);
}

function loseFish(reason) {
  const f = state.fight;
  splashAt(f.fishPos.x, WATER_Y + 8, 30, 1.4);
  if (reason === "snap") { audio.snap(); say("💥 The line snapped!", `That ${f.species.name} was too much for the ${state.rod.name}.`, 3.4); }
  else { audio.escape(); say("It shook the hook free…", "Keep some tension on — slack line loses fish.", 3.4); }
  resetCast();
}

function buyOrEquip(kind, index) {
  const item = kind === "bait" ? BAITS[index] : RODS[index];
  const ownedList = kind === "bait" ? state.ownedBaits : state.ownedRods;
  if (!ownedList.includes(item.id)) {
    if (state.coins < item.price) { say("Not enough coins yet.", "Catch and sell a few more fish first.", 2.4); return; }
    state.coins -= item.price;
    ownedList.push(item.id);
    audio.buy();
    say(`Bought the ${item.name}!`, item.note, 2.8);
  } else audio.coin();
  if (kind === "bait") state.bait = item; else state.rod = item;
}

// ------------------------------------------------------------------ update
function update(dt, t) {
  if (state.messageT > 0) state.messageT -= dt;
  state.ripples = state.ripples.filter((r) => (r.age += dt) < 1.5);
  for (const p of state.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);

  for (const s of state.shadows) {
    const curious = state.phase === "waiting" && state.bobber.active;
    if (curious && Math.abs(s.x - state.bobber.x) < 260) {
      s.dir = state.bobber.x > s.x ? 1 : -1;
      s.x += s.dir * s.speed * 0.55 * dt;
      s.y += ((WATER_Y + 46 + state.castDepth * 120) - s.y) * dt * 0.5;
    } else {
      s.x += s.dir * s.speed * dt;
      s.y += Math.sin(t * 0.8 + s.phase) * 6 * dt;
      if (s.x < 370) s.dir = 1;
      if (s.x > 990) s.dir = -1;
    }
    s.y = Math.max(WATER_Y + 34, Math.min(H - 90, s.y));
  }

  if (state.paused || state.shopOpen || state.helpOpen || state.dayOver) return;

  state.day01 = Math.min(1, state.day01 + dt / DAY_SECONDS);
  state.dusk01 = Math.max(0, Math.min(1, (state.day01 - 0.35) / 0.65));
  const hour = 6 + state.day01 * 14;
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  state.clockLabel = `${state.dusk01 > 0.75 ? "🌆" : state.dusk01 > 0.35 ? "🌇" : "☀"} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  if (state.day01 >= 1 && state.phase !== "fight") {
    state.dayOver = true;
    resetCast();
    return;
  }
  state.gullT -= dt;
  if (state.gullT < 0) { audio.gull(); state.gullT = 9 + roll() * 16; }

  if (state.phase === "charging") {
    state.power += state.powerDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
  } else if (state.phase === "casting") {
    const b = state.bobber;
    b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 560 * dt;
    if (b.y >= WATER_Y + 8 && b.vy > 0) landBobber();
  } else if (state.phase === "waiting") {
    state.waitT += dt;
    state.bobber.y = WATER_Y + 8 + Math.sin(t * 2.2) * 2.6;
    state.bobberDip = Math.max(0, state.bobberDip - dt * 26);
    while (state.nibbleAt.length && state.waitT >= state.nibbleAt[0]) {
      state.nibbleAt.shift();
      state.bobberDip = 7;
      state.ripples.push({ x: state.bobber.x, y: WATER_Y + 10, age: 0 });
      audio.nibble();
    }
    if (state.waitT >= state.biteAt) {
      state.phase = "bite";
      state.biteWindow = state.hooked.rarity === "Legendary" ? 0.8 : 1.05;
      state.bobberDip = 13;
      splashAt(state.bobber.x, WATER_Y + 6, 14, 1);
      audio.bite();
    }
  } else if (state.phase === "bite") {
    state.biteWindow -= dt;
    state.bobber.y = WATER_Y + 16 + Math.sin(t * 16) * 3;
    if (state.biteWindow <= 0) {
      say("It took the bait and left…", "Strike the instant BITE flashes.", 2.8);
      audio.escape();
      resetCast();
    }
  } else if (state.phase === "fight") {
    updateFight(dt, t);
  } else if (state.phase === "caught") {
    state.caughtT += dt;
  }
}

function updateFight(dt, t) {
  const f = state.fight;
  const reeling = state.holding;
  f.lean = (state.keys.left ? -1 : 0) + (state.keys.right ? 1 : 0);

  f.runT -= dt;
  if (f.runT <= 0) {
    f.runDir = roll() > 0.35 ? (roll() > 0.5 ? 1 : -1) : 0;
    f.runT = 1.1 + roll() * 1.6;
    if (f.runDir !== 0) splashAt(f.fishPos.x, WATER_Y + 8, 8, 0.7);
  }
  f.surgeT -= dt;
  if (f.surgeT <= 0 && f.surge <= 0) { f.surge = 0.95; f.surgeT = 3.6 + roll() * 3.2; }
  if (f.surge > 0) f.surge -= dt;
  f.leapT -= dt;
  if (f.leapT <= 0 && f.distance < 7) { f.leap = 0.0001; f.leapT = 2.6 + roll() * 2.4; audio.splash(true); }
  if (f.leap > 0) { f.leap += dt * 1.5; if (f.leap >= 1) { f.leap = 0; splashAt(f.fishPos.x, WATER_Y + 8, 20, 1.2); } }

  const leanBonus = f.runDir !== 0 && f.lean === f.runDir ? 0.30 : 0;
  const leanPenalty = f.runDir !== 0 && f.lean === -f.runDir ? 0.16 : 0;
  let target = (reeling ? 0.66 : 0.14)
    + (f.surge > 0 ? 0.34 * f.species.fight : 0)
    + (f.runDir !== 0 ? 0.13 * f.species.fight : 0)
    - leanBonus + leanPenalty;
  target /= state.rod.lineStrength ** 0.55;
  f.tension += (Math.min(1.05, target) - f.tension) * Math.min(1, dt * 2.6);
  f.tension = Math.max(0, Math.min(1.05, f.tension));

  const inGreen = f.tension >= 0.38 && f.tension <= 0.84;
  if (reeling) {
    f.distance -= state.rod.reelSpeed * (inGreen ? 1.85 : 0.75) * dt;
    f.reelClickT -= dt;
    if (f.reelClickT <= 0) { audio.reelClick(); f.reelClickT = 0.09; }
  }
  f.distance += f.species.fight * (f.surge > 0 ? 1.55 : reeling ? 0.16 : 0.55) * dt;
  f.distance = Math.min(state.castDistance + 7, f.distance);

  f.creakT -= dt;
  if (f.tension > 0.7 && f.creakT <= 0) { audio.creak(f.tension); f.creakT = 0.34; }

  const targetX = Math.max(392, Math.min(975, DOCK_END + 66 + f.distance * 34 + f.runDir * 46));
  f.fishDir = f.runDir !== 0 ? f.runDir : (reeling ? -1 : 1);
  f.fishPos.x += (targetX - f.fishPos.x) * Math.min(1, dt * 2.2);
  const depthY = WATER_Y + 62 + state.castDepth * 185 - Math.max(0, 6 - f.distance) * 7;
  f.fishPos.y += (depthY + Math.sin(t * 3.1) * 9 - f.fishPos.y) * Math.min(1, dt * 3);
  if (roll() < dt * 6) state.ripples.push({ x: f.fishPos.x, y: WATER_Y + 10, age: 0 });

  if (f.tension > 0.93) { f.snapT += dt; if (f.snapT > 0.85) return loseFish("snap"); }
  else f.snapT = Math.max(0, f.snapT - dt * 2);
  if (f.tension < 0.07) { f.slackT += dt; if (f.slackT > 1.5) return loseFish("slack"); }
  else f.slackT = Math.max(0, f.slackT - dt * 2);
  if (f.distance > state.castDistance + 6.5) return loseFish("slack");
  if (f.distance <= 0.35) landCatch();
}

// ------------------------------------------------------------------- input
function press() {
  audio.ensure();
  if (state.dayOver || state.paused || state.shopOpen || state.helpOpen) return;
  state.holding = true;
  if (state.phase === "idle") startCharge();
  else if (state.phase === "bite" || state.phase === "waiting") strike();
  else if (state.phase === "caught" && state.caughtT > 0.5) resetCast();
}
function release() {
  state.holding = false;
  if (state.phase === "charging") releaseCast();
}

canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  state.aimX = (e.clientX - r.left) / r.width * W;
});
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); press(); });
window.addEventListener("pointerup", release);

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); press(); }
  else if (k === "arrowleft" || k === "a") { if (!state.shopOpen) state.keys.left = true; else buyOrEquip("rod", 0); }
  else if (k === "arrowright" || k === "d") { if (!state.shopOpen) state.keys.right = true; else buyOrEquip("rod", 2); }
  else if (k === "s" && state.shopOpen) buyOrEquip("rod", 1);
  else if (k === "q" && state.shopOpen) buyOrEquip("bait", 0);
  else if (k === "w" && state.shopOpen) buyOrEquip("bait", 1);
  else if (k === "e" && state.shopOpen) buyOrEquip("bait", 2);
  else if (k === "1" || k === "2" || k === "3") setSpot(Number(k) - 1);
  else if (k === "b") { audio.ensure(); state.shopOpen = !state.shopOpen; state.helpOpen = false; }
  else if (k === "h") { state.helpOpen = !state.helpOpen; state.shopOpen = false; }
  else if (k === "escape") { state.shopOpen = false; state.helpOpen = false; }
  else if (k === "m") { state.muted = !state.muted; audio.ensure(); audio.setMuted(state.muted); }
  else if (k === "p") state.paused = !state.paused;
  else if (k === "r" && state.dayOver) location.reload();
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (k === " ") release();
  if (k === "arrowleft" || k === "a") state.keys.left = false;
  if (k === "arrowright" || k === "d") state.keys.right = false;
});

// ------------------------------------------------------- screenshot scenes
// ?shot=cover|cast|caught|shop freezes a real, playable moment of the game
// so its screenshots are honest renders of this same code.
function seedLog(entries) {
  state.log = entries.map(([id, kg]) => {
    const species = SPECIES.find((s) => s.id === id);
    return { species, kg, coins: coinValue(species, kg), isRecord: false };
  });
  state.catchCount = state.log.length;
  state.dayWorth = state.log.reduce((a, e) => a + e.coins, 0);
  state.lastSpecies = state.log[0].species;
  state.bestCatch = state.log.reduce((a, e) => (e.coins > a.coins ? e : a));
}

function setupShot() {
  spawnShadows();
  if (SHOT === "cover") {
    state.spot = SPOTS[1]; state.day01 = 0.82; state.dusk01 = 0.72;
    state.clockLabel = "🌆 17:30"; state.coins = 148;
    state.bait = BAITS[1]; state.ownedBaits.push("grub");
    state.rod = RODS[1]; state.ownedRods.push("cane");
    seedLog([["bream", 2.9], ["trout", 1.8], ["perch", 1.1], ["dace", 0.62], ["sprat", 0.34]]);
    const serpent = SPECIES.find((s) => s.id === "serpent");
    state.castDepth = 0.8; state.castDistance = 16;
    state.phase = "fight";
    state.fight = {
      species: serpent, kg: 11.4, distance: 4.6, tension: 0.71,
      fishPos: { x: 742, y: WATER_Y + 128 }, fishDir: 1, lean: 1,
      runDir: 1, runT: 9, surge: 0, surgeT: 9, snapT: 0, slackT: 0,
      leap: 0.52, leapT: 9, reelClickT: 0, creakT: 0,
    };
    say("🎣 Hooked a Tide Serpent!", "Hold to reel — keep the tension in the green.", 99);
  } else if (SHOT === "cast") {
    state.spot = SPOTS[0]; state.day01 = 0.22; state.dusk01 = 0.05;
    state.clockLabel = "☀ 09:05"; state.coins = 37;
    seedLog([["perch", 0.94], ["sprat", 0.31]]);
    state.phase = "waiting"; state.castDepth = 0.42; state.castDistance = 9;
    state.bobber = { active: true, x: 760, y: WATER_Y + 12, vx: 0, vy: 0, targetX: 760 };
    state.bobberDip = 6;
    state.ripples.push({ x: 760, y: WATER_Y + 10, age: 0.35 }, { x: 760, y: WATER_Y + 10, age: 0.8 });
    say("A nibble… wait for it.", "Strike only when BITE flashes.", 99);
  } else if (SHOT === "caught") {
    state.spot = SPOTS[1]; state.day01 = 0.58; state.dusk01 = 0.36;
    state.clockLabel = "🌇 14:10"; state.coins = 231;
    state.bait = BAITS[1]; state.ownedBaits.push("grub");
    seedLog([["koi", 3.42], ["bream", 2.4], ["trout", 2.1], ["perch", 0.88], ["dace", 0.55], ["sprat", 0.29]]);
    state.lastCatch = { ...state.log[0], isRecord: true };
    state.phase = "caught"; state.caughtT = 2;
  } else if (SHOT === "shop") {
    state.spot = SPOTS[2]; state.day01 = 0.68; state.dusk01 = 0.52;
    state.clockLabel = "🌇 15:35"; state.coins = 196;
    state.bait = BAITS[1]; state.ownedBaits.push("grub");
    state.rod = RODS[1]; state.ownedRods.push("cane");
    seedLog([["pike", 4.8], ["trout", 2.6], ["bream", 1.9], ["perch", 1.2]]);
    state.shopOpen = true;
  }
  spawnShadows();
}

// -------------------------------------------------------------------- loop
spawnShadows();
if (SHOT) setupShot();
else say("🏮 Lantern Tide — Emberwick Cove", "Aim with the mouse, hold SPACE to charge your cast. B for the tackle shop.", 5);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!SHOT) update(dt, t);
  else {
    state.ripples = state.ripples.filter((r) => (r.age += dt * 0.35) < 1.5);
    for (const s of state.shadows) {
      s.x += s.dir * s.speed * dt * 0.6;
      if (s.x < 370) s.dir = 1;
      if (s.x > 990) s.dir = -1;
    }
  }
  drawScene(ctx, state, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
