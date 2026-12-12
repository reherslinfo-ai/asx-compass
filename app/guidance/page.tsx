"use client";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { loadSettings, type ItemRow } from "@/lib/useResearch";
import { DEFAULT_SETTINGS, type Holding, type UserSettings } from "@/lib/types";
import { rank, type PlanLine } from "@/lib/scoring";
import { HoldingsEditor, SettingsFields } from "@/components/Fields";
import { OptionList } from "@/components/OptionList";
import { Badge, Card, Disclaimer, Ext, Section, Spinner, Term, aud } from "@/components/ui";

interface GuidanceRow {
  id: string;
  created_at: string;
  research_run_id: string;
  inputs: { amount: number; settings: UserSettings; holdings: Holding[] };
  result: {
    ai: {
      summary?: string;
      plan_explanation?: string;
      one_off_picks?: { code: string; headline?: string; reasons?: string[]; risks?: string[]; url?: string }[];
      holdings_check?: { code: string; status: string; detail: string; url?: string }[];
      mix_comment?: string;
      considerations?: string[];
      short_term_warning?: string;
    };
    plan: { lines: PlanLine[]; notes: string[]; corePctNow: number; corePctAfter: number; rotation: string[] };
    us_tech_share_pct: number;
  };
  usage: { cost_usd?: number };
}

export default function GuidancePage() {
  const { sb, user } = useAuth();
  const [amount, setAmount] = useState("");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [past, setPast] = useState<GuidanceRow[]>([]);
  const [current, setCurrent] = useState<GuidanceRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [showForm, setShowForm] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const s = await loadSettings(sb, user.id);
      setSettings(s.settings);
      setHoldings(s.holdings);
      const { data } = await sb.from("guidance_runs").select("*").order("created_at", { ascending: false }).limit(20);
      setPast((data as GuidanceRow[]) || []);
      setLoaded(true);
    })();
  }, [sb, user]);

  useEffect(() => {
    if (!current) return;
    sb.from("research_items")
      .select("code, role, data")
      .eq("run_id", current.research_run_id)
      .then(({ data }) => setItems((data as ItemRow[]) || []));
  }, [sb, current]);

  const ranked = useMemo(() => (current && items.length ? rank(items, { ...DEFAULT_SETTINGS, ...current.inputs.settings }, current.inputs.holdings) : null), [current, items]);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/guidance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: Number(amount.replace(/[^0-9.]/g, "")), settings, holdings: holdings.filter((h) => h.code) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Guidance failed");
      setCurrent(json);
      setPast((p) => [json, ...p]);
      setShowForm(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!loaded)
    return (
      <div className="flex justify-center py-20 text-muted">
        <Spinner />
      </div>
    );

  const r = current?.result;
  const ai = r?.ai;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Get guidance</h1>
      <p className="mt-1 text-sm text-muted">Enter what you want to invest. It uses the latest research, so it takes under a minute and costs cents.</p>

      {current && !showForm && (
        <button onClick={() => setShowForm(true)} className="mt-4 text-sm font-medium text-accent">
          + New guidance run
        </button>
      )}

      {showForm && (
        <Card className="mt-4">
          <label className="block">
            <div className="mb-1.5 text-sm font-medium">Amount to invest now</div>
            <div className="relative">
              <span className="absolute left-3 top-3 text-muted">$</span>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 750"
                className="w-full rounded-xl border border-line py-2.5 pl-7 pr-3 text-lg"
              />
            </div>
          </label>
          <div className="mt-5">
            <SettingsFields value={settings} onChange={setSettings} />
          </div>
          <div className="mt-5">
            <div className="mb-1.5 text-sm font-medium">What I hold now</div>
            <HoldingsEditor value={holdings} onChange={setHoldings} />
          </div>
          {error && <p className="mt-3 text-sm text-bad">{error}</p>}
          <button onClick={run} disabled={busy || !amount} className="mt-5 w-full rounded-xl bg-accent py-3 font-medium text-bg disabled:opacity-50">
            {busy ? (
              <span className="flex items-center justify-center gap-2">
                <Spinner /> Working it out
              </span>
            ) : (
              "Run"
            )}
          </button>
        </Card>
      )}

      {current && r && (
        <div>
          <div className="mt-6 text-xs text-muted">
            {new Date(current.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })} · {aud(current.inputs.amount, 0)} · {current.inputs.settings.goal} · {current.inputs.settings.risk} risk
          </div>
          {ai?.summary && <p className="mt-2 text-base">{ai.summary}</p>}
          {ai?.short_term_warning && <p className="mt-3 rounded-xl bg-warn/10 p-3 text-sm text-warn">{ai.short_term_warning}</p>}

          {!!ai?.one_off_picks?.length && (
            <Section title="Where the data points for your one-off" sub="Reasons from the research for each line in the split below. Your decision.">
              <div className="space-y-2">
                {ai.one_off_picks.map((p) => {
                  const line = r.plan.lines.find((l) => l.code === p.code);
                  return (
                    <Card key={p.code}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          {p.code} {line && <span className="text-sm font-normal text-muted">{line.name}</span>}
                        </span>
                        {line && <span className="font-semibold tabular-nums">{aud(line.amount, 0)}</span>}
                      </div>
                      {p.headline && <p className="mt-1 text-sm">{p.headline}</p>}
                      {!!p.reasons?.length && (
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                          {p.reasons.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ul>
                      )}
                      {!!p.risks?.length && <p className="mt-2 text-sm text-muted">Risks: {p.risks.join(" ")}</p>}
                      {p.url && (
                        <p className="mt-1 text-sm">
                          <Ext href={p.url}>source</Ext>
                        </p>
                      )}
                    </Card>
                  );
                })}
              </div>
            </Section>
          )}

          <Section title="Illustrative split" sub="Information to weigh, not a recommendation. Your decision.">
            <Card>
              {r.plan.lines.length ? (
                <div className="divide-y divide-line">
                  {r.plan.lines.map((l) => (
                    <div key={l.code} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <div className="font-semibold">
                          {l.code} <span className="text-sm font-normal text-muted">{l.name}</span>
                        </div>
                        <div className="mt-0.5 flex gap-1.5">
                          <Badge tone={l.type === "new" ? "accent" : "neutral"}>{l.type === "new" ? "New holding" : "Top-up"}</Badge>
                          {l.core && <Badge>Core</Badge>}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold tabular-nums">{aud(l.amount, 0)}</div>
                        <div className="text-xs text-muted">
                          {aud(l.brokerage)} <Term k="brokerage">brokerage</Term> ({l.dragPct.toFixed(1)}%)
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm">No split suggested for this amount.</p>
              )}
              {r.plan.notes.map((n, i) => (
                <p key={i} className="mt-2 text-sm text-muted">
                  {n}
                </p>
              ))}
              <p className="mt-3 text-sm">
                <Term k="core">Core</Term> share of your portfolio: {Math.round(r.plan.corePctNow)}% now → {Math.round(r.plan.corePctAfter)}% after (target {current.inputs.settings.coreTargetPct}%).
              </p>
              {r.us_tech_share_pct > 30 && <p className="mt-2 text-sm text-warn">US tech makes up about {r.us_tech_share_pct}% of what you hold.</p>}
              {ai?.plan_explanation && <p className="mt-3 text-sm">{ai.plan_explanation}</p>}
              <p className="mt-3 text-xs text-muted">
                Rules used: first purchase of anything new is at least $500 (<Term k="minparcel">ASX minimum</Term>), each trade kept at about 1% brokerage or less where possible. {current.inputs.settings.frequency === "once" ? "This is a one-off, so the whole amount is placed now." : `If you invest ${current.inputs.settings.frequency}, one option is to rotate through: ${r.plan.rotation.join(", ")}.`}
              </p>
            </Card>
          </Section>

          {!!ai?.holdings_check?.length && (
            <Section title="Check on what you hold">
              <div className="space-y-2">
                {ai.holdings_check.map((h) => (
                  <Card key={h.code}>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{h.code}</span>
                      <Badge tone={h.status === "On track" ? "good" : h.status === "Concern" ? "bad" : "warn"}>{h.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm">
                      {h.detail} {h.url && <Ext href={h.url}>source</Ext>}
                    </p>
                  </Card>
                ))}
              </div>
              {ai.mix_comment && <p className="mt-3 text-sm">{ai.mix_comment}</p>}
            </Section>
          )}

          {!!ai?.considerations?.length && (
            <Section title="Before you decide">
              <Card>
                <ul className="list-disc space-y-1.5 pl-5 text-sm">
                  {ai.considerations.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </Card>
            </Section>
          )}

          {ranked && (
            <Section title="Top 10 for these settings" sub="Tap any option for the full data and sources.">
              <OptionList list={ranked.top10} goalShort={current.inputs.settings.goal === "short"} />
            </Section>
          )}
          {ranked && !!ranked.techTop5.length && (
            <Section title="Tech and AI top 5">
              <OptionList list={ranked.techTop5} goalShort={current.inputs.settings.goal === "short"} />
            </Section>
          )}
        </div>
      )}

      {!!past.length && (
        <Section title="Past guidance">
          <div className="divide-y divide-line rounded-2xl border border-line bg-panel">
            {past.map((g) => (
              <button
                key={g.id}
                onClick={() => {
                  setCurrent(g);
                  setShowForm(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`flex w-full items-center justify-between px-3 py-3 text-left text-sm ${current?.id === g.id ? "bg-chip" : ""}`}
              >
                <span>{new Date(g.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}</span>
                <span className="text-muted">
                  {aud(g.inputs.amount, 0)} · {g.result.plan.lines.map((l) => l.code).join(", ") || "no split"}
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}
      <Disclaimer />
    </div>
  );
}
