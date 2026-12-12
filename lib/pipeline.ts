import type { SupabaseClient } from "@supabase/supabase-js";
import { MODELS, runJson, estimateCost, type Usage } from "./anthropic";
import { BASE_SYSTEM, JUDGE_SYSTEM, gatherPrompt, pulsePrompt, scorePrompt, screenPrompt, synthesisPrompt } from "./prompts";
import { rank } from "./scoring";
import { DEFAULT_SETTINGS, type Assessment, type Facts, type Holding, type ItemData, type Pulse, type Screen, type ScreenCandidate, type StepState, type Synthesis } from "./types";

const GATHER_BATCH = 3;
const PRICE_BATCH = 6;
const SCORE_BATCH = 6;
export const STALE_MS = 6 * 60 * 1000; // a running step older than this is treated as failed

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

async function setStep(sb: SupabaseClient, runId: string, step: string, state: Partial<StepState>) {
  const { error } = await sb.rpc("set_step", { p_run: runId, p_step: step, p_state: state });
  if (error) throw new Error(error.message);
}

async function saveUsage(sb: SupabaseClient, runId: string, step: string, u: Usage, extra?: Usage) {
  const cost = estimateCost(u) + (extra ? estimateCost(extra) : 0);
  await sb.rpc("set_usage", { p_run: runId, p_step: step, p_usage: { ...u, cost_usd: Number(cost.toFixed(4)), repaired: !!extra } });
}

export async function startRun(sb: SupabaseClient, userId: string, force: boolean) {
  // Resume a run that is still going
  const { data: running } = await sb
    .from("research_runs")
    .select("*")
    .eq("status", "running")
    .gte("created_at", new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (running && running.length) return { run: running[0], resumed: true };

  if (!force) {
    const { data: recent } = await sb
      .from("research_runs")
      .select("id, completed_at")
      .eq("status", "complete")
      .gte("completed_at", new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString())
      .limit(1);
    if (recent && recent.length) {
      return { error: "Research was already updated in the last 20 hours. Use 'Update anyway' to run it again." };
    }
  }

  const { data: settingsRow } = await sb.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
  const holdings: Holding[] = settingsRow?.holdings || [];
  const watchlist: string[] = settingsRow?.watchlist || [];
  const { data: prev } = await sb
    .from("research_runs")
    .select("id, synthesis")
    .eq("status", "complete")
    .order("completed_at", { ascending: false })
    .limit(1);
  const history: string[] = (prev?.[0]?.synthesis as Synthesis | null)?.default_top10?.map((t) => t.code) || [];

  const { data: run, error } = await sb
    .from("research_runs")
    .insert({
      created_by: userId,
      steps: { pulse: { status: "pending" }, screen: { status: "pending" } },
      context: { holdings, watchlist, history, settings: { ...DEFAULT_SETTINGS, ...(settingsRow?.settings || {}) }, previous_run: prev?.[0]?.id || null },
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return { run, resumed: false };
}

export async function runStep(sb: SupabaseClient, runId: string, step: string) {
  const { data: run, error } = await sb.from("research_runs").select("*").eq("id", runId).single();
  if (error || !run) throw new Error("Run not found");
  const state: StepState | undefined = run.steps?.[step];
  if (!state) throw new Error(`Unknown step ${step}`);
  if (state.status === "done") return { skipped: true };
  if (state.status === "running" && state.started_at && Date.now() - new Date(state.started_at).getTime() < STALE_MS) {
    return { skipped: true, running: true };
  }
  await setStep(sb, runId, step, { status: "running", started_at: new Date().toISOString(), error: "" });
  try {
    if (step === "pulse") await doPulse(sb, run);
    else if (step === "screen") await doScreen(sb, run);
    else if (step.startsWith("gather:")) await doGather(sb, run, step, state.codes || []);
    else if (step.startsWith("score:")) await doScore(sb, run, step, state.codes || []);
    else if (step === "synthesis") await doSynthesis(sb, run);
    else throw new Error(`Unknown step ${step}`);
    await setStep(sb, runId, step, { status: "done", finished_at: new Date().toISOString() });
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await setStep(sb, runId, step, { status: "failed", finished_at: new Date().toISOString(), error: msg.slice(0, 500) });
    throw e;
  }
}

// deno-lint-ignore no-explicit-any
type Run = any;

async function doPulse(sb: SupabaseClient, run: Run) {
  const { data: pulse, usage, repairUsage } = await runJson<Pulse>({ model: MODELS.judge, system: BASE_SYSTEM, prompt: pulsePrompt(today()), webSearch: 5, maxTokens: 16000 });
  await sb.from("research_runs").update({ pulse }).eq("id", run.id);
  await saveUsage(sb, run.id, "pulse", usage, repairUsage);
}

async function doScreen(sb: SupabaseClient, run: Run) {
  const ctx = run.context || {};
  const holdings: Holding[] = ctx.holdings || [];
  const watchlist: string[] = ctx.watchlist || [];
  const history: string[] = ctx.history || [];
  const { data: screen, usage, repairUsage } = await runJson<Screen>({
    model: MODELS.judge,
    system: BASE_SYSTEM,
    prompt: screenPrompt(today(), { holdings: holdings.map((h) => h.code), watchlist, history }),
    webSearch: 6,
    maxTokens: 16000,
  });
  const byCode = new Map<string, ScreenCandidate>();
  const norm = (c: string) => c.toUpperCase().replace(/\.AX$/, "").trim();
  for (const c of screen.candidates || []) byCode.set(norm(c.code), { ...c, code: norm(c.code) });
  for (const h of holdings) {
    const code = norm(h.code);
    if (byCode.has(code)) continue;
    byCode.set(code, { code, name: "", kind: "share", sector: "", tier: "asx300", role: "holding", reason: "You hold this" });
  }
  for (const w of watchlist) {
    const code = norm(w);
    if (byCode.has(code)) continue;
    byCode.set(code, { code, name: "", kind: "share", sector: "", tier: "asx300", role: "watchlist", reason: "On your watchlist" });
  }
  for (const h of history) {
    const code = norm(h);
    if (byCode.has(code)) continue;
    byCode.set(code, { code, name: "", kind: "share", sector: "", tier: "asx300", role: "history", reason: "In a previous top 10" });
  }
  const all = [...byCode.values()];
  screen.candidates = all;

  const rows = all.map((c) => ({
    run_id: run.id,
    code: c.code,
    name: c.name || null,
    kind: c.kind,
    sector: c.sector || null,
    tier: c.tier,
    role: c.role,
    data: { facts: { code: c.code, name: c.name, kind: c.kind, sector: c.sector, tier: c.tier } },
  }));
  const { error } = await sb.from("research_items").upsert(rows, { onConflict: "run_id,code" });
  if (error) throw new Error(error.message);

  const full = all.filter((c) => c.role !== "history").map((c) => c.code);
  const priceOnly = all.filter((c) => c.role === "history").map((c) => c.code);
  const steps: Record<string, StepState> = {};
  let g = 0;
  for (let i = 0; i < full.length; i += GATHER_BATCH) steps[`gather:${g++}`] = { status: "pending", codes: full.slice(i, i + GATHER_BATCH) };
  for (let i = 0; i < priceOnly.length; i += PRICE_BATCH) steps[`gather:${g++}`] = { status: "pending", codes: priceOnly.slice(i, i + PRICE_BATCH) };
  let s = 0;
  for (let i = 0; i < full.length; i += SCORE_BATCH) steps[`score:${s++}`] = { status: "pending", codes: full.slice(i, i + SCORE_BATCH) };
  steps.synthesis = { status: "pending" };
  for (const [k, v] of Object.entries(steps)) await setStep(sb, run.id, k, v);

  await sb.from("research_runs").update({ screen }).eq("id", run.id);
  await saveUsage(sb, run.id, "screen", usage, repairUsage);
}

async function loadItems(sb: SupabaseClient, runId: string, codes?: string[]) {
  let q = sb.from("research_items").select("*").eq("run_id", runId);
  if (codes) q = q.in("code", codes);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data || [];
}

async function doGather(sb: SupabaseClient, run: Run, step: string, codes: string[]) {
  const items = await loadItems(sb, run.id, codes);
  const total: Usage = { model: MODELS.gather, input_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, output_tokens: 0, web_search_requests: 0, web_fetch_requests: 0, ms: 0 };
  const failures: string[] = [];
  await Promise.all(
    items.map(async (row) => {
      const priceOnly = row.role === "history";
      try {
        const { data: parsed, usage, repairUsage } = await runJson<Facts | Facts[]>({
          model: MODELS.gather,
          system: BASE_SYSTEM,
          prompt: gatherPrompt(today(), { code: row.code, role: row.role, name: row.name || undefined }),
          webSearch: priceOnly ? 1 : 3,
          webFetch: priceOnly ? 1 : 3,
          maxTokens: priceOnly ? 2000 : 10000,
        });
        for (const u of [usage, repairUsage]) {
          if (!u) continue;
          (["input_tokens", "cache_read_tokens", "cache_write_tokens", "output_tokens", "web_search_requests", "web_fetch_requests"] as const).forEach((k) => (total[k] += u[k]));
        }
        total.ms = Math.max(total.ms, usage.ms);
        let f = parsed;
        if (Array.isArray(f)) f = f[0];
        const merged: Facts = { ...row.data.facts, ...f, code: row.code };
        const data: ItemData = { ...row.data, facts: merged };
        await sb
          .from("research_items")
          .update({ data, name: merged.name || row.name, kind: merged.kind || row.kind, sector: merged.sector || row.sector, tier: merged.tier || row.tier })
          .eq("id", row.id);
      } catch (e) {
        failures.push(`${row.code}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }),
  );
  await saveUsage(sb, run.id, step, total);
  if (failures.length === items.length) throw new Error(failures.join("; "));
}

async function doScore(sb: SupabaseClient, run: Run, step: string, codes: string[]) {
  const items = await loadItems(sb, run.id, codes);
  const facts = items.map((i) => {
    const f = { ...i.data.facts };
    delete f.news;
    return { role: i.role, ...f };
  });
  const { data: assessments, usage, repairUsage } = await runJson<Assessment[]>({
    model: MODELS.judge,
    system: JUDGE_SYSTEM,
    prompt: scorePrompt(today(), JSON.stringify(facts)),
    maxTokens: 24000,
  });
  for (const a of assessments) {
    const code = (a.code || "").toUpperCase().replace(/\.AX$/, "");
    const row = items.find((i) => i.code === code);
    if (!row) continue;
    await sb.from("research_items").update({ data: { ...row.data, assessment: { ...a, code } } }).eq("id", row.id);
  }
  await saveUsage(sb, run.id, step, usage, repairUsage);
}

async function doSynthesis(sb: SupabaseClient, run: Run) {
  const items = await loadItems(sb, run.id);
  const ctx = run.context || {};
  const settings = { ...DEFAULT_SETTINGS, ...(ctx.settings || {}) };
  const ranked = rank(
    items.map((i) => ({ code: i.code, role: i.role, data: i.data })),
    settings,
    ctx.holdings || [],
  );
  const default_top10 = ranked.top10.map((s) => ({ code: s.code, score: s.total, price: s.data.facts.price?.value ?? null }));
  const summary = ranked.all.slice(0, 25).map((s) => ({
    code: s.code,
    name: s.data.facts.name,
    sector: s.data.facts.sector,
    score: s.total,
    in_top10: default_top10.some((t) => t.code === s.code),
  }));
  const cautions = items.filter((i) => i.data.assessment?.caution?.flag).map((i) => ({ code: i.code, why: i.data.assessment?.caution?.summary }));
  const { data: syn, usage, repairUsage } = await runJson<Omit<Synthesis, "default_top10">>({
    model: MODELS.judge,
    system: JUDGE_SYSTEM,
    prompt: synthesisPrompt(today(), JSON.stringify({ ranked: summary, cautions }), ctx.history || []),
    maxTokens: 8000,
  });
  const synthesis: Synthesis = { ...syn, default_top10 };
  await sb.from("research_runs").update({ synthesis, status: "complete", completed_at: new Date().toISOString() }).eq("id", run.id);
  await saveUsage(sb, run.id, "synthesis", usage, repairUsage);
}
