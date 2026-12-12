"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import type { Synthesis } from "@/lib/types";
import { Card, Change, Disclaimer, Section, Spinner, aud } from "@/components/ui";

interface Row {
  id: string;
  completed_at: string;
  synthesis: Synthesis | null;
}

export default function HistoryPage() {
  const { sb } = useAuth();
  const [runs, setRuns] = useState<Row[]>([]);
  const [latestPrices, setLatestPrices] = useState<Map<string, number>>(new Map());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await sb.from("research_runs").select("id, completed_at, synthesis").eq("status", "complete").order("completed_at", { ascending: false }).limit(12);
      const rows = (data as Row[]) || [];
      setRuns(rows);
      if (rows[0]) {
        const { data: items } = await sb.from("research_items").select("code, data").eq("run_id", rows[0].id);
        const m = new Map<string, number>();
        (items || []).forEach((i: { code: string; data: { facts?: { price?: { value?: number | null } } } }) => {
          const v = i.data?.facts?.price?.value;
          if (v) m.set(i.code, v);
        });
        setLatestPrices(m);
      }
      setLoaded(true);
    })();
  }, [sb]);

  if (!loaded)
    return (
      <div className="flex justify-center py-20 text-muted">
        <Spinner />
      </div>
    );

  const latestId = runs[0]?.id;
  const past = runs.filter((r) => r.id !== latestId);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Pick history</h1>
      <p className="mt-1 text-sm text-muted">
        Each Update&apos;s top 10 (default settings), with the price then and the latest price. This shows whether the rankings hold up over time. Price changes only, before dividends.
      </p>
      {!past.length && (
        <Card className="mt-6">
          <p className="text-sm">History starts from your second Update. The first Update sets the starting prices.</p>
        </Card>
      )}
      {past.map((r) => {
        const picks = r.synthesis?.default_top10 || [];
        const changes = picks
          .map((p) => {
            const now = latestPrices.get(p.code);
            return p.price && now ? ((now - p.price) / p.price) * 100 : null;
          })
          .filter((x): x is number => x != null);
        const avg = changes.length ? changes.reduce((a, b) => a + b, 0) / changes.length : null;
        const vasThen = picks.find((p) => p.code === "VAS")?.price;
        return (
          <Section
            key={r.id}
            title={new Date(r.completed_at).toLocaleDateString("en-AU", { dateStyle: "medium" })}
            sub={
              <>
                Average change of these picks: <Change v={avg} /> {vasThen && latestPrices.get("VAS") ? <>· VAS over the same time: <Change v={((latestPrices.get("VAS")! - vasThen) / vasThen) * 100} /></> : null}
              </>
            }
          >
            <div className="divide-y divide-line rounded-2xl border border-line bg-panel text-sm">
              {picks.map((p, i) => {
                const now = latestPrices.get(p.code);
                return (
                  <div key={p.code} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="w-5 text-muted">{i + 1}</span>
                    <span className="w-14 font-semibold">{p.code}</span>
                    <span className="flex-1 text-muted">score {p.score}</span>
                    <span className="tabular-nums">{aud(p.price)}</span>
                    <span className="w-20 text-right tabular-nums">{now ? aud(now) : "n/f"}</span>
                    <span className="w-16 text-right tabular-nums">
                      <Change v={p.price && now ? ((now - p.price) / p.price) * 100 : null} />
                    </span>
                  </div>
                );
              })}
            </div>
          </Section>
        );
      })}
      <Disclaimer />
    </div>
  );
}
