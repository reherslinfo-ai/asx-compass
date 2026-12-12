"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StepState } from "@/lib/types";
import type { RunRow } from "@/lib/useResearch";
import { Spinner } from "./ui";

const CONCURRENCY = 3;
const MAX_ATTEMPTS = 2;
const STALE_MS = 6 * 60 * 1000;

function label(step: string) {
  if (step === "pulse") return "Reading market news";
  if (step === "screen") return "Sweeping the market";
  if (step.startsWith("gather")) return "Collecting figures";
  if (step.startsWith("score")) return "Scoring options";
  if (step === "synthesis") return "Writing the summary";
  return step;
}

export default function UpdatePanel({
  sb,
  active,
  lastCompleted,
  onDone,
}: {
  sb: SupabaseClient;
  active: RunRow | null;
  lastCompleted: string | null;
  onDone: () => void;
}) {
  const [runId, setRunId] = useState<string | null>(active?.id ?? null);
  const [steps, setSteps] = useState<Record<string, StepState>>(active?.steps ?? {});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [capped, setCapped] = useState(false);
  const attempts = useRef<Record<string, number>>({});
  const inflight = useRef<Set<string>>(new Set());
  const stop = useRef(false);

  const orchestrate = useCallback(
    async (id: string) => {
      setBusy(true);
      setMessage("");
      stop.current = false;
      while (!stop.current) {
        const { data: run } = await sb.from("research_runs").select("id, status, steps").eq("id", id).single();
        if (!run) break;
        setSteps(run.steps || {});
        if (run.status === "complete") {
          setBusy(false);
          onDone();
          return;
        }
        const st: Record<string, StepState> = run.steps || {};
        const keys = Object.keys(st);
        const settled = (k: string) => st[k]?.status === "done" || (st[k]?.status === "failed" && (attempts.current[k] || 0) >= MAX_ATTEMPTS);
        const runnable = (k: string) => {
          const s = st[k];
          if (!s || inflight.current.has(k)) return false;
          if (s.status === "pending") return true;
          if (s.status === "failed") return (attempts.current[k] || 0) < MAX_ATTEMPTS;
          if (s.status === "running") return !!s.started_at && Date.now() - new Date(s.started_at).getTime() > STALE_MS;
          return false;
        };
        const gathers = keys.filter((k) => k.startsWith("gather:"));
        const scores = keys.filter((k) => k.startsWith("score:"));
        const ready: string[] = [];
        ["screen", "pulse"].forEach((k) => runnable(k) && ready.push(k));
        if (st.screen?.status === "done") gathers.forEach((k) => runnable(k) && ready.push(k));
        if (st.screen?.status === "done" && gathers.every(settled)) scores.forEach((k) => runnable(k) && ready.push(k));
        if (st.synthesis && scores.length && scores.every(settled) && settled("pulse") && runnable("synthesis")) ready.push("synthesis");

        const blocked = keys.some((k) => st[k]?.status === "failed" && (attempts.current[k] || 0) >= MAX_ATTEMPTS && (k === "screen" || k === "synthesis"));
        if (blocked && inflight.current.size === 0) {
          setMessage("The update stopped because a key step failed. Try again in a few minutes.");
          setBusy(false);
          return;
        }

        for (const k of ready) {
          if (inflight.current.size >= CONCURRENCY) break;
          inflight.current.add(k);
          attempts.current[k] = (attempts.current[k] || 0) + 1;
          fetch("/api/update/step", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ runId: id, step: k }) })
            .catch(() => null)
            .finally(() => inflight.current.delete(k));
        }
        await new Promise((r) => setTimeout(r, 4000));
      }
      setBusy(false);
    },
    [sb, onDone],
  );

  useEffect(() => {
    if (active?.id) orchestrate(active.id);
    return () => {
      stop.current = true;
    };
  }, [active?.id, orchestrate]);

  async function start(force = false) {
    setMessage("");
    setCapped(false);
    const res = await fetch("/api/update/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ force }) });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error || "Could not start the update");
      setCapped(!!json.capped);
      return;
    }
    attempts.current = {};
    setRunId(json.run.id);
    orchestrate(json.run.id);
  }

  const keys = Object.keys(steps);
  const done = keys.filter((k) => steps[k].status === "done").length;
  const current = keys.find((k) => steps[k].status === "running");
  const progress = keys.length ? Math.round((done / Math.max(keys.length, 4)) * 100) : 0;

  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm text-muted">Research data</div>
          <div className="font-medium">
            {lastCompleted ? `Updated ${new Date(lastCompleted).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}` : "No research yet"}
          </div>
        </div>
        <button onClick={() => start(false)} disabled={busy} className="rounded-xl bg-accent px-4 py-2.5 font-medium text-bg disabled:opacity-60">
          {busy ? (
            <span className="flex items-center gap-2">
              <Spinner /> Updating
            </span>
          ) : (
            "Update"
          )}
        </button>
      </div>
      {busy && runId && (
        <div className="mt-4">
          <div className="h-2 w-full rounded-full bg-chip">
            <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${Math.max(4, progress)}%` }} />
          </div>
          <div className="mt-2 text-sm text-muted">
            {current ? label(current) : "Starting"} · {done} of {keys.length} steps · usually 6 to 10 minutes. You can leave this page open and come back.
          </div>
        </div>
      )}
      {message && (
        <div className="mt-3 text-sm text-warn">
          {message}
          {capped && (
            <button onClick={() => start(true)} className="ml-2 font-medium text-accent underline">
              Update anyway
            </button>
          )}
        </div>
      )}
    </div>
  );
}
