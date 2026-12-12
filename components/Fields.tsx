"use client";
import type { Holding, UserSettings } from "@/lib/types";
import { Term } from "./ui";

const sel = "w-full rounded-xl border border-line px-3 py-2.5";

function Choice<T extends string>({ label, value, options, onChange, hint }: { label: React.ReactNode; value: T; options: [T, string][]; onChange: (v: T) => void; hint?: string }) {
  return (
    <div>
      <div className="mb-1.5 text-sm font-medium">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([v, l]) => (
          <button
            type="button"
            key={v}
            onClick={() => onChange(v)}
            className={`rounded-xl border px-3 py-2 text-sm ${value === v ? "border-accent bg-accent/10 font-medium text-accent" : "border-line"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function SettingsFields({ value, onChange }: { value: UserSettings; onChange: (v: UserSettings) => void }) {
  const set = <K extends keyof UserSettings>(k: K, v: UserSettings[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-5">
      <Choice
        label="Goal"
        value={value.goal}
        onChange={(v) => set("goal", v)}
        options={[["long", "Long-term growth"], ["balanced", "Balanced"], ["short", "Short-term gains"]]}
        hint={value.goal === "short" ? "Short-term moves are much harder to predict, and frequent trading adds brokerage and tax." : "Ranks by total growth over 5 to 15 years."}
      />
      <Choice
        label="Risk level"
        value={value.risk}
        onChange={(v) => set("risk", v)}
        options={[["low", "Low"], ["medium", "Medium"], ["high", "High"]]}
        hint={value.risk === "low" ? "Broad-market ETFs and the 50 largest companies only." : value.risk === "medium" ? "ASX 300 companies and all ETFs." : "Adds smaller companies, labelled speculative."}
      />
      <Choice label="Tech and AI" value={value.techAI} onChange={(v) => set("techAI", v)} options={[["off", "Off"], ["include", "Include"], ["focus", "Focus"]]} hint="Focus adds a separate tech/AI top 5. The main top 10 always covers every sector." />
      <Choice label="How you invest" value={value.frequency} onChange={(v) => set("frequency", v)} options={[["once", "One-off"], ["monthly", "Monthly"], ["quarterly", "Quarterly"]]} hint={value.frequency === "once" ? "A single lump sum. You get a ranked set of what the data points to for this amount, with reasons for each." : undefined} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <div className="mb-1.5 text-sm font-medium">Max per sector in top 10</div>
          <select className={sel} value={value.sectorCap} onChange={(e) => set("sectorCap", Number(e.target.value))}>
            {[2, 3, 4, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n === 10 ? "No limit" : n}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <div className="mb-1.5 text-sm font-medium">
            <Term k="core">Target in broad funds (core)</Term>
          </div>
          <select className={sel} value={value.coreTargetPct} onChange={(e) => set("coreTargetPct", Number(e.target.value))}>
            {[50, 60, 70, 80, 90].map((n) => (
              <option key={n} value={n}>
                {n}% in broad funds
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function HoldingsEditor({ value, onChange }: { value: Holding[]; onChange: (v: Holding[]) => void }) {
  const update = (i: number, h: Partial<Holding>) => onChange(value.map((x, j) => (j === i ? { ...x, ...h } : x)));
  return (
    <div className="space-y-2">
      {value.map((h, i) => (
        <div key={i} className="flex gap-2">
          <input
            className="w-28 rounded-xl border border-line px-3 py-2.5 uppercase"
            placeholder="Code"
            value={h.code}
            onChange={(e) => update(i, { code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) })}
          />
          <div className="relative flex-1">
            <span className="absolute left-3 top-2.5 text-muted">$</span>
            <input
              className="w-full rounded-xl border border-line py-2.5 pl-7 pr-3"
              inputMode="decimal"
              placeholder="Current value"
              value={h.value || ""}
              onChange={(e) => update(i, { value: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })}
            />
          </div>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="rounded-xl border border-line px-3 text-muted" aria-label="Remove">
            ×
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { code: "", value: 0 }])} className="text-sm font-medium text-accent">
        + Add holding
      </button>
    </div>
  );
}
