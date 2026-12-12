"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/useAuth";
import { runCost, useResearch, type ItemRow } from "@/lib/useResearch";
import { rank, scoreItem, heldExposure, type Scored } from "@/lib/scoring";
import UpdatePanel from "@/components/UpdatePanel";
import { OptionList, OptionRow } from "@/components/OptionList";
import { Badge, Card, Disclaimer, Ext, ScoreRing, Section, Spinner, Term } from "@/components/ui";

const GOAL_LABEL = { long: "Long-term growth", balanced: "Balanced", short: "Short-term gains" };
const RISK_LABEL = { low: "Low risk", medium: "Medium risk", high: "High risk" };

export default function Dashboard() {
  const { sb, user } = useAuth();
  const { run, items, active, settings, loading, reload } = useResearch(sb, user?.id);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "etf" | "share">("all");
  const [sort, setSort] = useState<"score" | "y5" | "base" | "fee">("score");

  const s = settings?.settings;
  const holdings = settings?.holdings || [];
  const ranked = useMemo(() => (s ? rank(items, s, holdings) : null), [items, s, holdings]);

  const extra = useMemo(() => {
    if (!s) return { cautions: [] as Scored[], dips: [] as Scored[] };
    const map = new Map(items.map((i) => [i.code, i.data]));
    const tags = heldExposure(holdings, map);
    const sc = (i: ItemRow) => scoreItem(i.data, s.goal, holdings, tags, i.role);
    const inTop = new Set((ranked?.top10 || []).map((x) => x.code));
    const cautions = items
      .filter((i) => i.data.assessment && (i.role === "caution" || (i.data.assessment.caution?.flag && !inTop.has(i.code))))
      .map(sc)
      .sort((a, b) => a.total - b.total)
      .slice(0, 6);
    const dips = items.filter((i) => i.data.assessment?.dip?.qualifies && !i.data.assessment?.caution?.flag).map(sc);
    return { cautions, dips };
  }, [items, s, holdings, ranked]);

  const top10 = useMemo(() => {
    if (!ranked) return [];
    let list = ranked.top10.filter((x) => (kind === "all" ? true : x.data.facts.kind === kind));
    if (query) {
      const q = query.toLowerCase();
      list = list.filter((x) => x.code.toLowerCase().includes(q) || (x.data.facts.name || "").toLowerCase().includes(q) || (x.data.facts.sector || "").toLowerCase().includes(q));
    }
    const val = (x: Scored) =>
      sort === "y5" ? x.data.facts.returns?.y5 ?? -999 : sort === "base" ? x.data.assessment?.scenarios?.base ?? -999 : sort === "fee" ? -(x.data.facts.mer_pct ?? 0) : x.total;
    return [...list].sort((a, b) => val(b) - val(a));
  }, [ranked, kind, query, sort]);

  if (loading || !s)
    return (
      <div className="flex justify-center py-20 text-muted">
        <Spinner />
      </div>
    );

  const pulse = run?.pulse;
  const syn = run?.synthesis;
  const goalShort = s.goal === "short";

  return (
    <div>
      <UpdatePanel sb={sb} active={active} lastCompleted={run?.completed_at ?? null} onDone={reload} />

      {!run ? (
        <Card className="mt-6">
          <p className="font-medium">No research yet.</p>
          <p className="mt-1 text-sm text-muted">
            Tap Update to sweep the ASX, read expert views and score the options. It takes about 10 to 15 minutes. Add what you already hold on the <Link className="text-accent underline" href="/holdings">Holdings</Link> page first so the results take it into account.
          </p>
        </Card>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted">Ranked for:</span>
            <Badge>{GOAL_LABEL[s.goal]}</Badge>
            <Badge>{RISK_LABEL[s.risk]}</Badge>
            <Badge>Tech/AI: {s.techAI}</Badge>
            <Badge>Max {s.sectorCap} per sector</Badge>
            <Link href="/holdings" className="text-accent underline">
              change
            </Link>
          </div>

          {syn?.headline && <p className="mt-4 text-base">{syn.headline}</p>}

          <Section title="Top 3 at a glance">
            <div className="grid gap-3 md:grid-cols-3">
              {ranked!.top10.slice(0, 3).map((x) => (
                <Card key={x.code}>
                  <div className="flex items-center gap-3">
                    <ScoreRing score={x.total} />
                    <div className="min-w-0">
                      <div className="font-semibold">{x.code}</div>
                      <div className="truncate text-sm text-muted">{x.data.facts.name}</div>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {(x.data.assessment?.why || []).slice(0, 3).map((w, i) => (
                      <li key={i}>
                        {w.point} <Ext href={w.url}>{w.source_label || "source"}</Ext>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </Section>

          <Section title="Top 10" sub={<>Tap an option for the full data, <Term k="score">score</Term> breakdown, expert views and sources.</>}>
            <div className="mb-3 flex flex-wrap gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search code, name or sector"
                className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm"
              />
              <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="rounded-xl border border-line px-2 py-2 text-sm">
                <option value="all">ETFs and shares</option>
                <option value="etf">ETFs only</option>
                <option value="share">Shares only</option>
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-xl border border-line px-2 py-2 text-sm">
                <option value="score">Sort: score</option>
                <option value="y5">Sort: 5-year return</option>
                <option value="base">Sort: base estimate</option>
                <option value="fee">Sort: lowest fee</option>
              </select>
            </div>
            {top10.length ? <OptionList list={top10} goalShort={goalShort} /> : <p className="text-sm text-muted">Nothing matches.</p>}
          </Section>

          {s.techAI === "focus" && !!ranked!.techTop5.length && (
            <Section title="Tech and AI top 5" sub="Shown because Tech/AI is set to Focus. The main top 10 stays open to all sectors.">
              <OptionList list={ranked!.techTop5} goalShort={goalShort} />
            </Section>
          )}

          {!!extra.cautions.length && (
            <Section title="Be cautious of" sub="Where the data and expert views point to caution. Tap for the evidence.">
              <div className="rounded-2xl border border-line bg-panel">
                {extra.cautions.map((x) => (
                  <div key={x.code}>
                    <div className="px-3 pt-3 text-sm">
                      <span className="font-semibold">{x.code}</span> <span className="text-muted">{x.data.facts.name}</span>
                      <p className="mt-1">{x.data.assessment?.caution?.summary}</p>
                      <ul className="mt-1 space-y-0.5 text-xs text-muted">
                        {(x.data.assessment?.caution?.reasons || []).slice(0, 3).map((r, i) => (
                          <li key={i}>
                            {r.point} <Ext href={r.url}>source</Ext>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <OptionRow s={x} goalShort={goalShort} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {!!extra.dips.length && (
            <Section title={<Term k="dip">Dip watch</Term>} sub="Sound options trading well below their recent high. Falls can be chances or warnings.">
              <div className="grid gap-3 md:grid-cols-2">
                {extra.dips.map((x) => {
                  const dip = x.data.assessment!.dip!;
                  return (
                    <Card key={x.code}>
                      <div className="flex items-baseline justify-between">
                        <span className="font-semibold">
                          {x.code} <span className="font-normal text-muted">{x.data.facts.name}</span>
                        </span>
                        {dip.below_high_pct != null && <Badge tone="warn">{Math.round(dip.below_high_pct)}% below high</Badge>}
                      </div>
                      <dl className="mt-2 space-y-1.5 text-sm">
                        <div><dt className="inline text-muted">Why it fell: </dt><dd className="inline">{dip.why_fell}</dd></div>
                        <div><dt className="inline text-muted">To recover: </dt><dd className="inline">{dip.recovery_needs}</dd></div>
                        <div><dt className="inline text-muted">Main risk: </dt><dd className="inline">{dip.main_risk}</dd></div>
                      </dl>
                    </Card>
                  );
                })}
              </div>
            </Section>
          )}

          {pulse && (
            <Section title="Market pulse" sub="Australia and US, all sectors">
              <Card>
                <p>{pulse.summary}</p>
                {!!pulse.rates?.length && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {pulse.rates.map((r, i) => (
                      <span key={i} className="rounded-lg bg-chip px-2.5 py-1 text-xs">
                        <span className="text-muted">{r.label}:</span> <Ext href={r.url}>{r.value}</Ext>
                      </span>
                    ))}
                  </div>
                )}
                <ul className="mt-4 space-y-3">
                  {pulse.points.map((p, i) => (
                    <li key={i} className="text-sm">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge>{p.region}</Badge>
                        <Badge>{p.sector}</Badge>
                        <span className="font-medium">{p.title}</span>
                      </div>
                      <p className="mt-1">
                        {p.detail} <Ext href={p.url}>{p.source}</Ext> <span className="text-xs text-muted">{p.date}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            </Section>
          )}

          {!!pulse?.disclosed_trades?.length && (
            <Section
              title="Disclosed trades"
              sub={
                <>
                  Politicians, directors and big funds, with the delay before each trade became public (<Term k="stockact">STOCK Act</Term>, <Term k="appendix3y">Appendix 3Y</Term>, <Term k="13f">13F</Term>). Context only, not a reason to buy.
                </>
              }
            >
              <div className="divide-y divide-line rounded-2xl border border-line bg-panel text-sm">
                {pulse.disclosed_trades.map((t, i) => (
                  <div key={i} className="p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={/buy/i.test(t.action) ? "good" : "bad"}>{t.action}</Badge>
                      <span className="font-semibold">{t.ticker}</span>
                      <span className="text-muted">{t.who}</span>
                      <Badge>{t.group}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      Traded {t.trade_date} · disclosed {t.disclosed_date}
                      {t.lag_days != null ? ` (${t.lag_days} days later)` : ""}
                      {t.amount ? ` · ${t.amount}` : ""} · <Ext href={t.url}>filing</Ext>
                    </div>
                    {!!t.asx_etfs?.length && <div className="mt-1 text-xs">Held in ASX ETFs: {t.asx_etfs.join(", ")}</div>}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {!!syn?.changes?.length && (
            <Section title="Changes since last update">
              <Card>
                <ul className="space-y-1.5 text-sm">
                  {syn.changes.map((c, i) => (
                    <li key={i}>
                      <Badge tone={c.type === "new" ? "good" : c.type === "dropped" ? "bad" : "neutral"}>{c.type}</Badge> <span className="font-semibold">{c.code}</span> {c.detail}
                    </li>
                  ))}
                </ul>
              </Card>
            </Section>
          )}

          <Section title="About this update">
            <Card className="text-sm">
              {run.screen?.method && <p>{run.screen.method}</p>}
              {!!syn?.notes?.length && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                  {syn.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted">
                {items.length} options researched · estimated cost US${runCost(run).toFixed(2)}
              </p>
              {!![...(run.screen?.sources || []), ...(pulse?.sources || [])].length && (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-muted">Sources</summary>
                  <ul className="mt-2 space-y-1">
                    {[...(run.screen?.sources || []), ...(pulse?.sources || [])].map((src, i) => (
                      <li key={i}>
                        <Ext href={src.url}>{src.label}</Ext> {src.date && <span className="text-muted">({src.date})</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Card>
          </Section>
        </>
      )}
      <Disclaimer />
    </div>
  );
}
