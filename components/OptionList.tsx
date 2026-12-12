"use client";
import { useState } from "react";
import type { Scored } from "@/lib/scoring";
import ItemDetail from "./ItemDetail";
import { Badge, Change, ScoreRing, aud } from "./ui";

export function OptionRow({ s, rank, goalShort }: { s: Scored; rank?: number; goalShort?: boolean }) {
  const [open, setOpen] = useState(false);
  const f = s.data.facts;
  const base = s.data.assessment?.scenarios?.base;
  return (
    <div className="border-b border-line last:border-0">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-3 py-3 text-left" aria-expanded={open}>
        {rank != null && <span className="w-5 text-sm tabular-nums text-muted">{rank}</span>}
        <ScoreRing score={s.total} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="font-semibold">{f.code}</span>
            <span className="truncate text-sm text-muted">{f.name}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
            <span>{f.kind === "etf" ? "ETF" : "Share"} · {f.kind === "etf" && f.core ? "Broad market" : f.sector}</span>
            <span>
              5 yr <Change v={f.returns?.y5} />
            </span>
            {base != null && <span>Base est. {base}%/yr</span>}
            <span>{aud(f.price?.value)}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {s.data.assessment?.caution?.flag && <Badge tone="warn">Caution</Badge>}
          {!s.isNew && <Badge tone="accent">Top-up</Badge>}
          {f.in_pocket && <Badge tone="good">Pocket</Badge>}
        </div>
        <span className="text-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="px-3 pb-5">
          <ItemDetail d={s.data} scored={s} goalShort={goalShort} />
        </div>
      )}
    </div>
  );
}

export function OptionList({ list, numbered = true, goalShort }: { list: Scored[]; numbered?: boolean; goalShort?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-panel">
      {list.map((s, i) => (
        <OptionRow key={s.code} s={s} rank={numbered ? i + 1 : undefined} goalShort={goalShort} />
      ))}
    </div>
  );
}
