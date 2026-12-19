const SHEET_URL = "https://docs.google.com/spreadsheets/d/1qKlWKpDkOpU1ZF6V6xGfutDY2NvcA8MNPnsv6GBkKPQ/gviz/tq";
const RESPONSE_WRAPPER = /^\/\*O_o\*\/\s*google\.visualization\.Query\.setResponse\(([\s\S]*)\);$/;
const CACHE_DURATION = 5 * 60 * 1000;

export const MAX_TIER = 39;

export function tierBounds(tier, throughTier = tier) {
  return {
    min: Math.max(1, tier - 0.5),
    max: throughTier === MAX_TIER ? MAX_TIER : throughTier + 0.5,
    inclusive: throughTier === MAX_TIER
  };
}

export function parseGddlLevels(text) {
  const wrapped = text.trim().match(RESPONSE_WRAPPER);
  const payload = JSON.parse(wrapped ? wrapped[1] : text);
  if (payload?.status !== "ok" || !Array.isArray(payload.table?.rows)) {
    throw new Error("Invalid GDDL response.");
  }

  const levels = new Map();
  for (const { c: cells } of payload.table.rows) {
    const [id, name, creator, song, difficulty, tier, enjoyment] = cells.map(cell => cell?.v);
    if (!Number.isSafeInteger(id) || id < 1 || typeof name !== "string" || !name.trim()) continue;
    levels.set(String(id), {
      id: String(id),
      name: name.trim(),
      creator: creator?.trim() || "Unknown",
      song: song?.trim() || "Unknown song",
      difficulty: difficulty?.trim() || "Demon",
      tier: Number.isFinite(tier) ? tier : null,
      enjoyment: Number.isFinite(enjoyment) ? enjoyment : null
    });
  }
  return [...levels.values()];
}

let cachedLevels;
let cachedUntil = 0;
let pendingLoad;

export async function loadGddlLevels() {
  if (cachedLevels && Date.now() < cachedUntil) return cachedLevels;
  if (!pendingLoad) {
    const url = new URL(SHEET_URL);
    url.search = new URLSearchParams({
      gid: "0",
      tqx: "out:json",
      tq: "select A,B,C,D,E,F,G where A is not null"
    });
    pendingLoad = (async () => {
      const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error("Could not load the GDDL spreadsheet.");
      cachedLevels = parseGddlLevels(await response.text());
      cachedUntil = Date.now() + CACHE_DURATION;
      return cachedLevels;
    })().finally(() => { pendingLoad = undefined; });
  }
  return pendingLoad;
}

export function filterRandomLevels(levels, { useTier, tier, throughTier, useEnjoyment, enjoymentMin, enjoymentMax }) {
  if (!useTier && !useEnjoyment) return levels;
  const bounds = tierBounds(tier, throughTier);
  const low = Number(enjoymentMin === "" ? 0 : enjoymentMin);
  const high = Number(enjoymentMax === "" ? 10 : enjoymentMax);
  return levels.filter(level => {
    const matchesTier = !useTier || (
      Number.isFinite(level.tier) && level.tier >= bounds.min &&
      (bounds.inclusive ? level.tier <= bounds.max : level.tier < bounds.max)
    );
    const matchesEnjoyment = !useEnjoyment || (
      Number.isFinite(level.enjoyment) &&
      level.enjoyment >= Math.min(low, high) && level.enjoyment <= Math.max(low, high)
    );
    return matchesTier && matchesEnjoyment;
  });
}

export function searchGddlLevels(levels, query) {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  if (/^\d+$/.test(text)) return levels.filter(level => level.id === text);

  const matches = [];
  const exactNames = [];
  for (const level of levels) {
    const name = level.name.toLowerCase();
    if (name === text) exactNames.push(level);
    else if (name.includes(text) || level.creator.toLowerCase().includes(text)) matches.push(level);
  }
  return [...exactNames, ...matches];
}

export function pickRandomLevel(levels, previousId) {
  const alternatives = levels.filter(level => level.id !== previousId);
  const pool = alternatives.length ? alternatives : levels;
  return pool[Math.floor(Math.random() * pool.length)] || null;
}
