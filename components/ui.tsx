"use client";
import { useState, type ReactNode } from "react";
import { GLOSSARY } from "@/lib/glossary";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-panel p-4 ${className}`}>{children}</div>;
}

export function Section({ title, sub, children, right }: { title: ReactNode; sub?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "bad" | "warn" | "accent" }) {
  const tones = {
    neutral: "bg-chip text-muted",
    good: "bg-good/15 text-good",
    bad: "bg-bad/15 text-bad",
    warn: "bg-warn/15 text-warn",
    accent: "bg-accent/15 text-accent",
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

// A term with a tap-to-explain note
export function Term({ k, children }: { k: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const g = GLOSSARY[k];
  if (!g) return <>{children}</>;
  return (
    <span className="relative inline">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="inline-flex items-center gap-1 underline decoration-dotted decoration-muted underline-offset-4"
        aria-label={`What is ${g.term}?`}
      >
        {children ?? g.term}
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-line text-[10px] text-muted">i</span>
      </button>
      {open && (
        <span
          role="dialog"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          className="absolute left-0 top-full z-30 mt-1 block w-72 max-w-[80vw] rounded-xl border border-line bg-panel p-3 text-left text-sm font-normal text-fg shadow-lg"
        >
          <span className="block font-semibold">{g.term}</span>
          <span className="mt-1 block">{g.meaning}</span>
          <span className="mt-1 block text-muted">Example: {g.example}</span>
        </span>
      )}
    </span>
  );
}

export function pct(v: number | null | undefined, digits = 1, sign = true) {
  if (v == null || Number.isNaN(v)) return "n/f";
  const s = v.toFixed(digits);
  return `${sign && v > 0 ? "+" : ""}${s}%`;
}

export function aud(v: number | null | undefined, digits = 2) {
  if (v == null || Number.isNaN(v)) return "n/f";
  return `$${v.toLocaleString("en-AU", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function bigAud(v: number | null | undefined) {
  if (v == null || Number.isNaN(v)) return "n/f";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}b`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}m`;
  return aud(v, 0);
}

export function Change({ v, digits = 1 }: { v: number | null | undefined; digits?: number }) {
  if (v == null || Number.isNaN(v)) return <span className="text-muted">n/f</span>;
  return <span className={v > 0 ? "text-good" : v < 0 ? "text-bad" : ""}>{pct(v, digits)}</span>;
}

export function ScoreRing({ score }: { score: number }) {
  const tone = score >= 70 ? "text-good" : score >= 55 ? "text-accent" : "text-warn";
  return (
    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-current text-sm font-bold ${tone}`} aria-label={`Score ${score} out of 100`}>
      {score}
    </div>
  );
}

export function Bar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-chip">
      <div className="h-1.5 rounded-full bg-accent" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ext({ href, children }: { href?: string; children: ReactNode }) {
  if (!href || !/^https?:\/\//.test(href)) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">
      {children}
    </a>
  );
}

export function Disclaimer() {
  return (
    <p className="mt-10 rounded-xl bg-chip p-3 text-xs text-muted">
      General information only, not financial advice. Figures come from public sources and may be delayed or wrong: check them before acting. Scenarios are estimates, not forecasts.
    </p>
  );
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px]" />;
}
