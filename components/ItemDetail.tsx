"use client";
import type { Scored } from "@/lib/scoring";
import { PART_LABELS, projection, type Part } from "@/lib/scoring";
import type { ItemData } from "@/lib/types";
import { Badge, Bar, Change, Ext, Term, aud, bigAud, pct } from "./ui";

function Fact({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-chip px-3 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 font-medium">{children}</div>
    </div>
  );
}

function Scenarios({ d, goalShort }: { d: ItemData; goalShort: boolean }) {
  const s = d.assessment?.scenarios;
  if (!s) return null;
  const rows = [
    { label: "Low", rate: s.low },
    { label: "Base", rate: s.base },
    { label: "High", rate: s.high },
  ];
  const max = projection(Math.max(s.high, 1), 15);
  return (
    <div>
      <div className="mb-2 text-sm font-medium">
        <Term k="scenario">What $1,000 could become</Term>
      </div>
      <div className="space-y-2">
        {[5, 10, 15].map((y) => (
          <div key={y}>
            <div className="mb-1 text-xs text-muted">{y} years</div>
            <div className="space-y-1">
              {rows.map((r) => {
                const v = projection(r.rate, y);
                return (
                  <div key={r.label} className="flex items-center gap-2 text-xs">
                    <span className="w-9 text-muted">{r.label}</span>
                    <div className="h-3 flex-1 rounded bg-chip">
                      <div
                        className={`h-3 rounded ${r.label === "Base" ? "bg-accent" : "bg-accent/40"}`}
                        style={{ width: `${Math.max(3, Math.min(100, (v / max) * 100))}%` }}
                      />
                    </div>
                    <span className="w-24 text-right tabular-nums">
                      {aud(v, 0)} <span className="text-muted">({pct(r.rate, 1)}/yr)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {goalShort && s.short_base != null && (
        <p className="mt-3 text-sm">
          12-month range: <Change v={s.short_low} /> to <Change v={s.short_high} /> (base <Change v={s.short_base} />)
        </p>
      )}
      {s.note && <p className="mt-2 text-xs text-muted">{s.note} Estimate, not a forecast.</p>}
    </div>
  );
}

export default function ItemDetail({ d, scored, goalShort = false }: { d: ItemData; scored?: Scored; goalShort?: boolean }) {
  const f = d.facts;
  const a = d.assessment;
  const p = f.price;
  const mismatch = p?.value && p?.second_value ? Math.abs(p.value - p.second_value) / p.value > 0.02 : false;
  const belowHigh = p?.value && f.week52?.high ? ((p.value - f.week52.high) / f.week52.high) * 100 : null;

  return (
    <div className="space-y-5 text-sm">
      {a?.what_it_is && <p className="text-base">{a.what_it_is}</p>}

      <div className="flex flex-wrap gap-1.5">
        <Badge>{f.kind === "etf" ? "ETF" : "Share"}</Badge>
        {f.sector && <Badge>{f.sector}</Badge>}
        {f.core && <Badge tone="accent">Broad fund (core)</Badge>}
        {f.is_tech_ai && <Badge tone="accent">Tech/AI</Badge>}
        {f.in_pocket && <Badge tone="good">In CommSec Pocket</Badge>}
        {a?.speculative && <Badge tone="warn">Speculative</Badge>}
      </div>

      {!!a?.why?.length && (
        <div>
          <div className="mb-1 font-medium">Why it ranks here</div>
          <ul className="space-y-1.5">
            {a.why.map((w, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span>
                  {w.point} <Ext href={w.url}>{w.source_label || "source"}</Ext>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {scored && (
        <div>
          <div className="mb-2 font-medium">
            <Term k="score">Score breakdown</Term>: {scored.total}/100
          </div>
          <div className="space-y-2.5">
            {(Object.keys(scored.parts) as Part[])
              .filter((k) => scored.parts[k].weight > 0)
              .map((k) => {
                const part = scored.parts[k];
                return (
                  <div key={k}>
                    <div className="flex justify-between text-xs">
                      <span>
                        {PART_LABELS[k]} <span className="text-muted">(weight {part.weight})</span>
                      </span>
                      <span className="tabular-nums">{part.score}</span>
                    </div>
                    <Bar value={part.score} />
                    <div className="mt-0.5 text-xs text-muted">
                      {part.reason}
                      {part.missing && " (no data, scored neutral)"}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Fact label="Price">
          {aud(p?.value)}{" "}
          {p?.as_of && <span className="text-xs font-normal text-muted">({p.as_of})</span>}
          {mismatch && <div className="text-xs text-warn">Sources differ: {aud(p?.second_value)}</div>}
        </Fact>
        <Fact label={<Term k="week52">52-week range</Term>}>
          {aud(f.week52?.low)} to {aud(f.week52?.high)}
          {belowHigh != null && <div className="text-xs font-normal text-muted">{pct(belowHigh)} vs high</div>}
        </Fact>
        {f.kind === "etf" ? (
          <>
            <Fact label={<Term k="mer">Fee (MER)</Term>}>{f.mer_pct != null ? `${f.mer_pct}%` : "n/f"}</Fact>
            <Fact label="Fund size">{bigAud(f.fund_size_aud)}</Fact>
            <Fact label={<Term k="hedged">Currency</Term>}>{f.hedged || "n/f"}</Fact>
          </>
        ) : (
          <>
            <Fact label={<Term k="pe">P/E</Term>}>{f.pe ?? "n/f"}</Fact>
            <Fact label={<Term k="marketcap">Market cap</Term>}>{bigAud(f.market_cap_aud)}</Fact>
            <Fact label={<Term k="consensus">Analyst target</Term>}>
              {f.analyst?.target ? (
                <>
                  {aud(f.analyst.target)} <span className="text-xs font-normal text-muted">({f.analyst.count ?? "?"} analysts)</span>
                </>
              ) : (
                "n/f"
              )}
            </Fact>
          </>
        )}
        <Fact label={<Term k="yield">Dividend yield</Term>}>
          {f.dividend_yield_pct != null ? `${f.dividend_yield_pct}%` : "n/f"}
          {f.franking_pct ? <span className="text-xs font-normal text-muted"> · {f.franking_pct}% <Term k="franking">franked</Term></span> : null}
        </Fact>
        <Fact label={<Term k="drp">DRP</Term>}>{f.drp == null ? "n/f" : f.drp ? "Yes" : "No"}</Fact>
        <Fact label={<Term k="drawdown">Biggest fall</Term>}>
          {f.max_drawdown?.pct != null ? pct(f.max_drawdown.pct, 0) : "n/f"}
          {f.max_drawdown?.recovery && <div className="text-xs font-normal text-muted">Recovered in {f.max_drawdown.recovery}</div>}
        </Fact>
      </div>

      <div>
        <div className="mb-1 font-medium">
          <Term k="cagr">Annualised returns</Term>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {(["y1", "y3", "y5", "y10"] as const).map((k) => (
            <div key={k} className="rounded-xl bg-chip py-2">
              <div className="text-xs text-muted">{k.slice(1)} yr</div>
              <div className="font-medium tabular-nums">
                <Change v={f.returns?.[k]} />
              </div>
            </div>
          ))}
        </div>
        {f.returns?.source_url && (
          <div className="mt-1 text-xs text-muted">
            <Ext href={f.returns.source_url}>Source</Ext> {f.returns.as_of ? `as at ${f.returns.as_of}` : ""}
          </div>
        )}
      </div>

      <Scenarios d={d} goalShort={goalShort} />

      {!!f.ledger?.length && (
        <div>
          <div className="mb-1 font-medium">
            <Term k="ledger">What experts say</Term>
          </div>
          <div className="divide-y divide-line rounded-xl border border-line">
            {f.ledger.map((l, i) => (
              <div key={i} className="flex gap-3 p-2.5">
                <Badge tone={l.view === "Positive" ? "good" : l.view === "Negative" ? "bad" : l.view === "Cautious" ? "warn" : "neutral"}>{l.view}</Badge>
                <div className="min-w-0 flex-1">
                  <div>
                    {l.reason}
                    {l.volatility_driven && <span className="text-xs text-warn"> (market-swing view)</span>}
                  </div>
                  <div className="text-xs text-muted">
                    <Ext href={l.url}>{l.source}</Ext> · {l.date}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!!f.director_trades?.length && (
        <div>
          <div className="mb-1 font-medium">
            <Term k="appendix3y">Director trades</Term>
          </div>
          <ul className="space-y-1">
            {f.director_trades.map((t, i) => (
              <li key={i}>
                {t.date}: {t.director} {t.type === "buy" ? "bought" : t.type === "sell" ? "sold" : "changed holding"}
                {t.value_aud ? ` ${bigAud(t.value_aud)}` : ""} {t.url && <Ext href={t.url}>notice</Ext>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!a?.risks?.length && (
        <div>
          <div className="mb-1 font-medium">Main risks</div>
          <ul className="list-disc space-y-1 pl-5">
            {a.risks.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {!!f.sources?.length && (
        <div className="text-xs text-muted">
          Sources:{" "}
          {f.sources.map((s, i) => (
            <span key={i}>
              <Ext href={s.url}>{s.label}</Ext>
              {s.date ? ` (${s.date})` : ""}
              {i < f.sources!.length - 1 ? " · " : ""}
            </span>
          ))}
        </div>
      )}
      {!!f.gaps?.length && <div className="text-xs text-muted">Not found: {f.gaps.slice(0, 4).join("; ")}</div>}
    </div>
  );
}
