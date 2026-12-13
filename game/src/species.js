// Lantern Tide — the cove's fish, spots, bait and tackle.
// Every name, colour and price here is invented for Emberwick Cove.

export const SPECIES = [
  { id: "sprat", name: "Ember Sprat", rarity: "Common", minKg: 0.08, maxKg: 0.45,
    baseCoins: 4, fight: 0.35, depth: [0.08, 0.35], spots: ["shallows", "pier"],
    body: "#f2a65a", belly: "#ffe3b3", fin: "#c96f2e", pattern: "stripe", len: 46 },
  { id: "perch", name: "Reed Perch", rarity: "Common", minKg: 0.3, maxKg: 1.4,
    baseCoins: 9, fight: 0.55, depth: [0.2, 0.55], spots: ["shallows", "kelp"],
    body: "#7fae4c", belly: "#e8f0c0", fin: "#4c7031", pattern: "bars", len: 62 },
  { id: "dace", name: "Moon Dace", rarity: "Common", minKg: 0.2, maxKg: 0.9,
    baseCoins: 8, fight: 0.5, depth: [0.1, 0.4], spots: ["shallows", "pier", "kelp"],
    body: "#b8c9d9", belly: "#f4f8fb", fin: "#7d97ad", pattern: "spots", len: 54 },
  { id: "trout", name: "Copper Trout", rarity: "Uncommon", minKg: 0.7, maxKg: 3.2,
    baseCoins: 22, fight: 0.85, depth: [0.3, 0.7], spots: ["kelp", "pier"],
    body: "#c47b4a", belly: "#f7ddba", fin: "#8a4f27", pattern: "speckle", len: 82 },
  { id: "bream", name: "Lantern Bream", rarity: "Uncommon", minKg: 0.9, maxKg: 3.8,
    baseCoins: 26, fight: 0.8, depth: [0.45, 0.8], spots: ["pier", "shallows"],
    body: "#e0b34e", belly: "#fff0c4", fin: "#a97e22", pattern: "scale", len: 88 },
  { id: "pike", name: "Kelp Pike", rarity: "Rare", minKg: 1.8, maxKg: 7.5,
    baseCoins: 55, fight: 1.25, depth: [0.35, 0.75], spots: ["kelp"],
    body: "#4e7d5a", belly: "#d9e8c8", fin: "#2f5138", pattern: "mottle", len: 118 },
  { id: "catfish", name: "Dusk Catfish", rarity: "Rare", minKg: 2.5, maxKg: 11,
    baseCoins: 70, fight: 1.35, depth: [0.65, 0.95], spots: ["pier", "kelp"],
    body: "#5b5f7a", belly: "#c9cbdd", fin: "#383c55", pattern: "plain", len: 126, whiskers: true },
  { id: "koi", name: "Gilded Koi", rarity: "Legendary", minKg: 1.2, maxKg: 4.6,
    baseCoins: 180, fight: 1.15, depth: [0.15, 0.5], spots: ["shallows", "pier"],
    body: "#f6f0e2", belly: "#ffffff", fin: "#e8a13c", pattern: "koi", len: 96 },
  { id: "serpent", name: "Tide Serpent", rarity: "Legendary", minKg: 6, maxKg: 18,
    baseCoins: 320, fight: 1.8, depth: [0.55, 0.95], spots: ["pier", "kelp"],
    body: "#2e7f86", belly: "#bfe8e2", fin: "#17555e", pattern: "bands", len: 168, whiskers: true },
];

export const SPOTS = [
  { id: "shallows", name: "Reed Shallows", key: "1", note: "Warm, bright, easy bites",
    sky: ["#8fd3e8", "#fdeecb"], water: ["#3fa7b8", "#16697c"], sun: 0.78, biteRate: 1.25, rareBonus: 0 },
  { id: "pier", name: "Lantern Pier", key: "2", note: "Deep water under the lamps",
    sky: ["#7d9fd6", "#f7c98b"], water: ["#2e7fa3", "#0f4c68"], sun: 0.55, biteRate: 1.0, rareBonus: 0.35 },
  { id: "kelp", name: "Kelp Rocks", key: "3", note: "Snags, shadows, big shadows",
    sky: ["#6d8fc4", "#f2b183"], water: ["#2b8a7d", "#0d5249"], sun: 0.38, biteRate: 0.8, rareBonus: 0.8 },
];

export const BAITS = [
  { id: "worm", name: "Garden Worm", price: 0, rareBonus: 0, biteRate: 1,
    note: "Honest bait. Everything nibbles." },
  { id: "grub", name: "Glow Grub", price: 45, rareBonus: 0.9, biteRate: 1.25,
    note: "Pulses amber. Curious fish come closer." },
  { id: "lure", name: "Gilded Lure", price: 140, rareBonus: 2.0, biteRate: 1.45,
    note: "A tiny lantern on a hook. Legends notice." },
];

export const RODS = [
  { id: "twig", name: "Hazel Twig Rod", price: 0, lineStrength: 1, reelSpeed: 1,
    note: "Bends like it means it." },
  { id: "cane", name: "Split-Cane Rod", price: 60, lineStrength: 1.45, reelSpeed: 1.3,
    note: "Steadier tension, faster winch." },
  { id: "tideglass", name: "Tideglass Rod", price: 180, lineStrength: 2.0, reelSpeed: 1.65,
    note: "Forged for serpents and stubborn catfish." },
];

export const RARITY_WEIGHT = { Common: 100, Uncommon: 42, Rare: 15, Legendary: 3.2 };
export const RARITY_COLOR = { Common: "#cfe3ea", Uncommon: "#9fe0a8", Rare: "#7fc4ff", Legendary: "#ffd166" };

export function speciesAtSpot(spotId) {
  return SPECIES.filter((s) => s.spots.includes(spotId));
}

// Pick the fish that takes the bait: spot, depth of the cast, bait and the
// hour all tilt the table. `roll` is a seeded 0..1 source from the caller.
export function pickSpecies(spot, bait, depth01, dusk01, roll) {
  const pool = speciesAtSpot(spot.id).map((s) => {
    let w = RARITY_WEIGHT[s.rarity];
    const mid = (s.depth[0] + s.depth[1]) / 2;
    w *= Math.max(0.12, 1 - Math.abs(mid - depth01) * 1.5);
    if (s.rarity === "Rare") w *= 1 + spot.rareBonus + bait.rareBonus * 0.7;
    if (s.rarity === "Legendary") w *= (0.35 + dusk01) * (1 + spot.rareBonus + bait.rareBonus);
    if (s.id === "serpent") w *= 0.25 + dusk01 * 1.4;
    return { s, w };
  });
  const total = pool.reduce((a, p) => a + p.w, 0);
  let r = roll() * total;
  for (const p of pool) { r -= p.w; if (r <= 0) return p.s; }
  return pool[pool.length - 1].s;
}

export function rollWeight(species, roll) {
  const t = Math.pow(roll(), 1.6);
  return species.minKg + (species.maxKg - species.minKg) * t;
}

export function coinValue(species, kg) {
  const sizeBonus = 1 + (kg - species.minKg) / Math.max(0.01, species.maxKg - species.minKg) * 1.6;
  return Math.max(1, Math.round(species.baseCoins * sizeBonus));
}
