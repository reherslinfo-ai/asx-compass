import type { Goal, Holding, ItemData, Risk, UserSettings } from "./types";

export type Part = "growth" | "quality" | "valuation" | "experts" | "momentum" | "cost" | "fit" | "director";

export const PART_LABELS: Record<Part, string> = {
  growth: "Growth record",
  quality: "Quality",
  valuation: "Valuation",
  experts: "Expert views",
  momentum: "Recent momentum",
  cost: "Cost",
  fit: "Fit with my holdings",
  director: "Director buying",
};

export const WEIGHTS: Record<Goal, Record<Part, number>> = {
  long: { growth: 25, quality: 20, valuation: 15, experts: 15, momentum: 0, cost: 10, fit: 10, director: 5 },
  balanced: { growth: 20, quality: 15, valuation: 15, experts: 15, momentum: 10, cost: 10, fit: 10, director: 5 },
  short: { growth: 10, quality: 10, valuation: 10, experts: 15, momentum: 30, cost: 10, fit: 5, director: 10 },
};

// CommSec brokerage (settled via CDIA), checked Dec 2026.
export function brokerage(amount: number, pocket = false): number {
  if (amount <= 0) return 0;
  if (pocket) return amount <= 1000 ? 2 : amount * 0.002;
  if (amount <= 1000) return 5;
  if (amount <= 3000) return 10;
  if (amount <= 10000) return 19.95;
  if (amount <= 25000) return 29.95;
  return amount * 0.0012;
}

export function dragPct(amount: number, pocket = false) {
  return amount > 0 ? (brokerage(amount, pocket) / amount) * 100 : 0;
}

function costScore(d: ItemData): { score: number; reason: string } {
  const f = d.facts;
  if (f.kind === "etf") {
    const mer = f.mer_pct;
    if (mer == null) return { score: 50, reason: "Fee not found, scored neutral" };
    const s = Math.max(0, Math.min(100, 100 - ((mer - 0.03) / (1.0 - 0.03)) * 100));
    return { score: Math.round(s + (f.in_pocket ? 5 : 0)), reason: `Management fee ${mer}% a year${f.in_pocket ? ", also in CommSec Pocket" : ""}` };
  }
  return { score: 85, reason: "No ongoing fund fee; brokerage only" };
}

function fitScore(d: ItemData, holdings: Holding[], heldTags: Set<string>): { score: number; reason: string } {
  const f = d.facts;
  if (holdings.some((h) => h.code === f.code)) return { score: 55, reason: "Already held: this would be a top-up" };
  const overlap = (f.exposure || []).filter((t) => heldTags.has(t));
  if (!holdings.length) return { score: 70, reason: "No holdings entered" };
  if (!overlap.length) return { score: 95, reason: "Adds exposure you don't have yet" };
  const s = Math.max(20, 95 - overlap.length * 25);
  return { score: s, reason: `Overlaps with what you hold: ${overlap.join(", ")}` };
}

export interface Scored {
  code: string;
  data: ItemData;
  role: string;
  total: number;
  parts: Record<Part, { score: number; weight: number; reason: string; missing: boolean }>;
  isNew: boolean;
}

export function heldExposure(holdings: Holding[], items: Map<string, ItemData>): Set<string> {
  const tags = new Set<string>();
  for (const h of holdings) {
    const d = items.get(h.code);
    (d?.facts.exposure || []).forEach((t) => tags.add(t));
  }
  return tags;
}

export function scoreItem(d: ItemData, goal: Goal, holdings: Holding[], heldTags: Set<string>, role = "candidate"): Scored {
  const w = WEIGHTS[goal];
  const a = d.assessment;
  const parts = {} as Scored["parts"];
  const fromA = (k: "growth" | "quality" | "valuation" | "experts" | "momentum" | "director") => {
    const s = a?.subscores?.[k];
    const missing = s?.score == null;
    parts[k] = { score: missing ? 50 : (s!.score as number), weight: w[k], reason: s?.reason || "No data, scored neutral", missing };
  };
  (["growth", "quality", "valuation", "experts", "momentum", "director"] as const).forEach(fromA);
  const c = costScore(d);
  parts.cost = { score: c.score, weight: w.cost, reason: c.reason, missing: false };
  const fi = fitScore(d, holdings, heldTags);
  parts.fit = { score: fi.score, weight: w.fit, reason: fi.reason, missing: false };
  let total = 0;
  (Object.keys(parts) as Part[]).forEach((k) => (total += (parts[k].score * parts[k].weight) / 100));
  return { code: d.facts.code, data: d, role, total: Math.round(total), parts, isNew: !holdings.some((h) => h.code === d.facts.code) };
}

export function inUniverse(d: ItemData, risk: Risk): boolean {
  const f = d.facts;
  const spec = d.assessment?.speculative || f.tier === "small";
  if (risk === "low") return f.tier === "asx50" || (f.kind === "etf" && f.core);
  if (risk === "medium") return !spec && (f.tier === "asx50" || f.tier === "asx300" || f.kind === "etf");
  return true;
}

export function rank(
  items: { code: string; role: string; data: ItemData }[],
  settings: UserSettings,
  holdings: Holding[],
): { top10: Scored[]; techTop5: Scored[]; all: Scored[] } {
  const map = new Map(items.map((i) => [i.code, i.data]));
  const heldTags = heldExposure(holdings, map);
  const all = items
    .filter((i) => i.data.assessment && i.role !== "caution" && i.role !== "history")
    .filter((i) => inUniverse(i.data, settings.risk))
    .map((i) => scoreItem(i.data, settings.goal, holdings, heldTags, i.role))
    .sort((a, b) => b.total - a.total);

  const pool = settings.techAI === "off" ? all.filter((s) => !s.data.facts.is_tech_ai || s.data.facts.core) : all;
  const top10: Scored[] = [];
  const perSector = new Map<string, number>();
  for (const s of pool) {
    const sector = s.data.facts.kind === "etf" && s.data.facts.core ? "Broad-market ETFs" : s.data.facts.sector || "Other";
    const n = perSector.get(sector) || 0;
    if (n >= settings.sectorCap) continue;
    perSector.set(sector, n + 1);
    top10.push(s);
    if (top10.length === 10) break;
  }
  const techTop5 = settings.techAI === "focus" ? all.filter((s) => s.data.facts.is_tech_ai).slice(0, 5) : [];
  return { top10, techTop5, all };
}

export function sectorOf(d: ItemData) {
  return d.facts.kind === "etf" && d.facts.core ? "Broad-market ETFs" : d.facts.sector || "Other";
}

export function projection(ratePct: number, years: number, start = 1000) {
  return Math.round(start * Math.pow(1 + ratePct / 100, years));
}

// Illustrative split of an amount across ranked options, following CommSec costs and the ASX $500 first-buy minimum.
export interface PlanLine {
  code: string;
  name: string;
  amount: number;
  brokerage: number;
  dragPct: number;
  type: "new" | "top-up";
  core: boolean;
}

export function buildPlan(amount: number, ranked: Scored[], holdings: Holding[], coreTargetPct: number, oneOff = false) {
  const notes: string[] = [];
  const held = new Set(holdings.map((h) => h.code));
  const totalHeld = holdings.reduce((s, h) => s + (h.value || 0), 0);
  const isCore = (s: Scored) => !!s.data.facts.core;
  const coreHeld = holdings.reduce((s, h) => {
    const r = ranked.find((x) => x.code === h.code);
    return s + (r && isCore(r) ? h.value : 0);
  }, 0);
  const corePctNow = totalHeld > 0 ? (coreHeld / totalHeld) * 100 : 0;
  const wantCore = corePctNow < coreTargetPct;

  const lines: PlanLine[] = [];
  if (amount <= 0 || !ranked.length) return { lines, notes, corePctNow, corePctAfter: corePctNow, rotation: [] as string[] };

  // How many buys keep each trade at $500+ (brokerage <= 1%)
  const maxBuys = oneOff
    ? Math.max(1, Math.min(4, Math.floor(amount / 1000)))
    : Math.max(1, Math.min(3, Math.floor(amount / 500)));
  const ordered = [...ranked].sort((a, b) => {
    if (wantCore && isCore(a) !== isCore(b)) return isCore(a) ? -1 : 1;
    return b.total - a.total;
  });

  if (amount < 500) {
    const topUp = ordered.find((s) => held.has(s.code));
    if (topUp) {
      lines.push(mkLine(topUp, amount, "top-up"));
      notes.push(`Under $500 can only go into something you already hold (the ASX minimum for a first purchase is $500). Brokerage would be ${dragPct(amount).toFixed(1)}% of this amount.`);
    } else {
      notes.push("Under $500 is below the ASX minimum for a first purchase, and none of the ranked options are already held. One option is to hold the cash until the next period and invest $500 or more at once.");
    }
  } else {
    const picks: Scored[] = [];
    const sectors = new Set<string>();
    for (const s of ordered) {
      if (picks.length >= maxBuys) break;
      const sec = sectorOf(s.data);
      if (sectors.has(sec) && picks.length < ordered.length - 1) continue;
      picks.push(s);
      sectors.add(sec);
    }
    // Split: first pick gets the larger share
    const shares = picks.length === 1 ? [1] : picks.length === 2 ? [0.6, 0.4] : picks.length === 3 ? [0.45, 0.3, 0.25] : [0.35, 0.25, 0.2, 0.2];
    let remaining = amount;
    picks.forEach((p, i) => {
      let amt = i === picks.length - 1 ? remaining : Math.round((amount * shares[i]) / 10) * 10;
      const isNew = !held.has(p.code);
      if (isNew && amt < 500) amt = Math.min(500, remaining);
      remaining -= amt;
      lines.push(mkLine(p, amt, isNew ? "new" : "top-up"));
    });
    if (amount < 1500) notes.push("With this amount, splitting further would push brokerage above 1% per trade.");
  }

  const rotation = oneOff ? [] : ordered.slice(0, 4).map((s) => s.code);
  const coreAdded = lines.filter((l) => l.core).reduce((s, l) => s + l.amount, 0);
  const totalAfter = totalHeld + lines.reduce((s, l) => s + l.amount, 0);
  const corePctAfter = totalAfter > 0 ? ((coreHeld + coreAdded) / totalAfter) * 100 : 0;
  return { lines, notes, corePctNow, corePctAfter, rotation };
}

function mkLine(s: Scored, amount: number, type: "new" | "top-up"): PlanLine {
  const pocket = !!s.data.facts.in_pocket;
  return {
    code: s.code,
    name: s.data.facts.name,
    amount,
    brokerage: brokerage(amount),
    dragPct: dragPct(amount),
    type,
    core: !!s.data.facts.core,
    ...(pocket ? {} : {}),
  };
}
