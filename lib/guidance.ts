import type { SupabaseClient } from "@supabase/supabase-js";
import { MODELS, estimateCost, runJson } from "./anthropic";
import { JUDGE_SYSTEM, guidancePrompt } from "./prompts";
import { buildPlan, rank } from "./scoring";
import { DEFAULT_SETTINGS, type Holding, type ItemData, type UserSettings } from "./types";

export class GuidanceError extends Error {}

// Personal guidance: ranking and the illustrative split are computed in code; Opus writes the explanation.
export async function runGuidance(supabase: SupabaseClient, userId: string, body: { amount?: unknown; settings?: Partial<UserSettings>; holdings?: Holding[] }) {
  const amount = Math.max(0, Number(body.amount) || 0);
  const settings: UserSettings = { ...DEFAULT_SETTINGS, ...(body.settings || {}) };
  const holdings: Holding[] = (body.holdings || [])
    .map((h: Holding) => ({ code: String(h.code || "").toUpperCase().trim(), value: Number(h.value) || 0 }))
    .filter((h: Holding) => h.code);

  const { data: runs } = await supabase
    .from("research_runs")
    .select("id, completed_at")
    .eq("status", "complete")
    .order("completed_at", { ascending: false })
    .limit(1);
  const run = runs?.[0];
  if (!run) throw new GuidanceError("No research yet. Tap Update on the dashboard first.");

  const { data: rows } = await supabase.from("research_items").select("code, role, data").eq("run_id", run.id);
  const items = (rows || []) as { code: string; role: string; data: ItemData }[];
  const ranked = rank(items, settings, holdings);
  const plan = buildPlan(amount, ranked.top10, holdings, settings.coreTargetPct, settings.frequency === "once");

  const byCode = new Map(items.map((i) => [i.code, i]));
  const totalHeld = holdings.reduce((s, h) => s + h.value, 0);
  const usTech = holdings.reduce((s, h) => {
    const ex = byCode.get(h.code)?.data.facts.exposure || [];
    return s + (ex.includes("US tech") ? h.value : 0);
  }, 0);

  const context = {
    investment_type: settings.frequency === "once" ? "one-off lump sum (no repeat contributions planned)" : settings.frequency,
    settings,
    amount,
    holdings: holdings.map((h) => {
      const d = byCode.get(h.code)?.data;
      return {
        code: h.code,
        value_aud: h.value,
        name: d?.facts.name,
        researched: !!d?.assessment,
        price: d?.facts.price?.value,
        returns: d?.facts.returns,
        experts: d?.assessment?.subscores.experts,
        caution: d?.assessment?.caution,
        risks: d?.assessment?.risks,
        exposure: d?.facts.exposure,
        source: d?.facts.price?.source_url,
      };
    }),
    us_tech_share_pct: totalHeld ? Math.round((usTech / totalHeld) * 100) : 0,
    top10_for_these_settings: ranked.top10.map((s) => ({
      code: s.code,
      name: s.data.facts.name,
      sector: s.data.facts.sector,
      score: s.total,
      core: s.data.facts.core,
      why: s.data.assessment?.why?.slice(0, 2),
      base_rate: s.data.assessment?.scenarios.base,
    })),
    illustrative_plan: plan,
  };

  const { data: ai, usage, repairUsage } = await runJson<Record<string, unknown>>({
    model: MODELS.judge,
    system: JUDGE_SYSTEM,
    prompt: guidancePrompt(new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }), JSON.stringify(context)),
    maxTokens: 6000,
  });
  const result = {
    ai,
    plan,
    top10: ranked.top10.map((s) => ({ code: s.code, total: s.total })),
    techTop5: ranked.techTop5.map((s) => ({ code: s.code, total: s.total })),
    us_tech_share_pct: context.us_tech_share_pct,
  };
  const usageOut = { ...usage, cost_usd: Number((estimateCost(usage) + (repairUsage ? estimateCost(repairUsage) : 0)).toFixed(4)) };
  const { data: saved, error } = await supabase
    .from("guidance_runs")
    .insert({ user_id: userId, research_run_id: run.id, inputs: { amount, settings, holdings }, result, usage: usageOut })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return saved;
}
