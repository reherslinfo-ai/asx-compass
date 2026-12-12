import type { SupabaseClient } from "@supabase/supabase-js";
import { MODELS, getClient } from "./anthropic";
import type { ItemData } from "./types";

export const ASK_SYSTEM = `You are the question-answering helper inside ASX Compass, one person's private ASX share and ETF research app. The person is a beginner investor in Australia who invests only through the CommSec / CommBank app.

Rules:
- Answer ONLY from the app data and rules provided below. If the answer is not there, say so plainly and say what you would need. Never invent prices, returns, fees or expert views.
- This is general information, not personal financial advice. Present what the data shows and leave the decision to the person. Do not say "you should buy".
- Keep answers short and plain (a phone screen). Explain any jargon in a few words. No em dashes.
- When you cite a figure, say where it came from (the item's source, or the app rule).
- If asked how the app works, explain using APP RULES. If the person's real situation may differ from the rules (for example CommSec promotions, CommSec Pocket pricing, or their own fee tier), say so and tell them to check the CommBank app.

APP RULES:
- Research data is produced by the Update button (Opus does the research, scoring and write-up). This chat only reads that data.
- Brokerage (CommSec, per trade, not per month): $5 up to $1,000, $10 up to $3,000, $19.95 up to $10,000. There are no account or monthly fees. The app uses these standard rates and does not know about promotions. CommSec Pocket ETFs are $2 per trade up to $1,000, then 0.20%.
- ASX minimum first purchase of a new holding is $500. Later top-ups of the same holding can be $100 or more.
- Core and satellite: "core" means broad, diversified, low-cost funds (for example VAS, VGS, IVV) meant to be most of the portfolio. "Satellite" means smaller, more focused picks (single shares, narrow or themed funds). The "core target" setting (default 70%) is the share of the portfolio the person wants in core funds. When their holdings are below the target, the illustrative split puts core funds first. It is a rule of thumb, not something the research proves.
- Score (0 to 100): weighted mix of growth record, quality, valuation, expert views, momentum, cost, fit with holdings and director buying. Weights depend on the goal (long, balanced, short).
- Caution flag: only set when the evidence is clearly negative. It does not remove an option from the ranking.
- The illustrative split is computed by the app's code from the ranking, the amount, brokerage and the $500 minimum. Guidance text is written by the AI from the same data.`;

function slim(code: string, role: string, d: ItemData) {
  const text = JSON.stringify({ code, role, facts: d.facts, assessment: d.assessment });
  return text.length > 2600 ? text.slice(0, 2600) + "...(cut)" : text;
}

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export async function runAsk(supabase: SupabaseClient, userId: string, messages: ChatMsg[], page: string) {
  const { data: runs } = await supabase.from("research_runs").select("id, completed_at, pulse, synthesis").eq("status", "complete").order("completed_at", { ascending: false }).limit(1);
  const run = runs?.[0];
  const [{ data: rows }, { data: settingsRow }, { data: g }] = await Promise.all([
    run ? supabase.from("research_items").select("code, role, data").eq("run_id", run.id) : Promise.resolve({ data: [] }),
    supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("guidance_runs").select("created_at, inputs, result").order("created_at", { ascending: false }).limit(1),
  ]);
  const items = ((rows || []) as { code: string; role: string; data: ItemData }[]).map((i) => slim(i.code, i.role, i.data)).join("\n");
  const guidance = g?.[0] ? JSON.stringify({ created_at: g[0].created_at, inputs: g[0].inputs, result: g[0].result }).slice(0, 14000) : "none yet";

  const context = `RESEARCH (completed ${run?.completed_at ?? "never"}):
${items || "No research yet."}

MARKET PULSE AND SUMMARY:
${JSON.stringify({ pulse: run?.pulse, synthesis: run?.synthesis }).slice(0, 8000)}

SAVED SETTINGS AND HOLDINGS:
${JSON.stringify(settingsRow ? { settings: settingsRow.settings, holdings: settingsRow.holdings } : "none")}

LATEST GUIDANCE RUN:
${guidance}`;

  const trimmed = messages.slice(-12).map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
  const started = Date.now();
  const msg = await getClient().messages.create({
    model: MODELS.ask,
    max_tokens: 1500,
    // Medium effort keeps answers quick and cheap.
    ...({ output_config: { effort: "medium" } } as object),
    system: [
      { type: "text", text: ASK_SYSTEM },
      { type: "text", text: context, cache_control: { type: "ephemeral" } },
    ],
    messages: [...trimmed.slice(0, -1), { role: "user", content: `(The person is on the ${page} page.)\n${trimmed[trimmed.length - 1].content}` }],
  });
  const reply = msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { text: string }).text)
    .join("")
    .trim();
  const u = msg.usage;
  const cost = ((u.input_tokens || 0) * 3 + (u.cache_read_input_tokens || 0) * 0.3 + (u.cache_creation_input_tokens || 0) * 3.75 + (u.output_tokens || 0) * 15) / 1e6;
  return { reply, cost_usd: Number(cost.toFixed(4)), ms: Date.now() - started };
}
