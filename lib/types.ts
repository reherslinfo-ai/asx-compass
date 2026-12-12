// Shared types for ASX Compass

export type Goal = "long" | "balanced" | "short";
export type Risk = "low" | "medium" | "high";
export type TechAI = "off" | "include" | "focus";
export type Frequency = "once" | "monthly" | "quarterly";

export interface Holding {
  code: string;
  value: number; // AUD
}

export interface UserSettings {
  goal: Goal;
  risk: Risk;
  techAI: TechAI;
  sectorCap: number;
  frequency: Frequency;
  coreTargetPct: number; // e.g. 70
}

export const DEFAULT_SETTINGS: UserSettings = {
  goal: "long",
  risk: "medium",
  techAI: "include",
  sectorCap: 3,
  frequency: "monthly",
  coreTargetPct: 70,
};

export interface SourceRef {
  label: string;
  url: string;
  date?: string;
}

export interface LedgerEntry {
  source: string;
  date: string;
  view: "Positive" | "Neutral" | "Cautious" | "Negative";
  reason: string;
  url: string;
  volatility_driven?: boolean;
}

export interface DirectorTrade {
  date: string;
  director: string;
  type: "buy" | "sell" | "other";
  value_aud?: number | null;
  url?: string;
  lodged?: string;
}

// Raw facts gathered per code (gather step)
export interface Facts {
  code: string;
  name: string;
  kind: "etf" | "share";
  sector: string;
  tier: "asx50" | "asx300" | "small" | "etf";
  is_tech_ai: boolean;
  core: boolean; // broad-market ETF suitable as a core holding
  exposure: string[]; // e.g. ["AU large cap", "US tech"]
  top_holdings?: string[];
  price?: { value: number | null; as_of?: string; source_url?: string; second_value?: number | null; second_source_url?: string };
  week52?: { high: number | null; low: number | null };
  market_cap_aud?: number | null;
  avg_daily_value_aud?: number | null;
  pe?: number | null;
  dividend_yield_pct?: number | null;
  franking_pct?: number | null;
  mer_pct?: number | null;
  fund_size_aud?: number | null;
  drp?: boolean | null;
  hedged?: "hedged" | "unhedged" | "n/a" | null;
  profitable?: boolean | null;
  returns?: { y1?: number | null; y3?: number | null; y5?: number | null; y10?: number | null; since_inception?: number | null; as_of?: string; source_url?: string };
  momentum?: { m3?: number | null; m12?: number | null };
  max_drawdown?: { pct: number | null; period?: string; recovery?: string };
  analyst?: { target?: number | null; count?: number | null; source_url?: string };
  ledger?: LedgerEntry[];
  director_trades?: DirectorTrade[];
  substantial_holders?: string | null;
  in_pocket?: boolean;
  risks_raw?: string[];
  news?: { date: string; headline: string; url: string }[];
  sources?: SourceRef[];
  gaps?: string[];
}

export interface SubScore {
  score: number | null; // 0-100
  reason: string;
}

// Judgement added by Opus (score step)
export interface Assessment {
  code: string;
  what_it_is: string;
  subscores: {
    growth: SubScore;
    quality: SubScore;
    valuation: SubScore;
    experts: SubScore;
    momentum: SubScore;
    director: SubScore;
  };
  why: { point: string; source_label: string; url: string }[];
  risks: string[];
  caution: { flag: boolean; summary?: string; reasons: { point: string; url: string }[] };
  dip: { qualifies: boolean; below_high_pct?: number | null; why_fell?: string; recovery_needs?: string; main_risk?: string } | null;
  scenarios: { low: number; base: number; high: number; short_low?: number; short_base?: number; short_high?: number; note?: string };
  speculative: boolean;
}

export interface ItemData {
  facts: Facts;
  assessment?: Assessment;
}

export interface ResearchItemRow {
  id: string;
  run_id: string;
  code: string;
  name: string | null;
  kind: string | null;
  sector: string | null;
  tier: string | null;
  role: string | null;
  data: ItemData;
}

export interface StepState {
  status: "pending" | "running" | "done" | "failed";
  started_at?: string;
  finished_at?: string;
  error?: string;
  codes?: string[];
}

export interface Pulse {
  summary: string;
  points: { title: string; detail: string; region: "AU" | "US" | "Global"; sector: string; url: string; source: string; date: string }[];
  rates: { label: string; value: string; url?: string }[];
  disclosed_trades: {
    who: string;
    group: "US Congress" | "US Executive" | "ASX Director" | "Fund 13F" | "Substantial holder";
    ticker: string;
    action: string;
    trade_date: string;
    disclosed_date: string;
    lag_days?: number | null;
    amount?: string;
    asx_etfs?: string[];
    url: string;
  }[];
  sources: SourceRef[];
}

export interface ScreenCandidate {
  code: string;
  name: string;
  kind: "etf" | "share";
  sector: string;
  tier: "asx50" | "asx300" | "small" | "etf";
  role: "candidate" | "caution" | "holding" | "watchlist" | "history";
  reason: string;
}

export interface Screen {
  method: string;
  candidates: ScreenCandidate[];
  sources: SourceRef[];
}

export interface Synthesis {
  headline: string;
  changes: { type: "new" | "dropped" | "moved"; code: string; detail: string }[];
  glossary_extra: { term: string; meaning: string; example: string }[];
  notes: string[];
  default_top10: { code: string; score: number; price: number | null }[];
}
