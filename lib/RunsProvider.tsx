"use client";
// Keeps Update and Get guidance runs alive while you move between pages.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StepState } from "./types";

const CONCURRENCY = 3;
const MAX_ATTEMPTS = 2;
const STALE_MS = 6 * 60 * 1000;

export function stepLabel(step: string) {
  if (step === "pulse") return "Reading market news";
  if (step === "screen") return "Sweeping the market";
  if (step.startsWith("gather")) return "Collecting figures";
  if (step.startsWith("score")) return "Scoring options";
  if (step === "synthesis") return "Writing the summary";
  return step;
}

interface Ctx {
  update: { busy: boolean; runId: string | null; steps: Record<string, StepState>; message: string; capped: boolean; doneVersion: number };
  startUpdate: (force?: boolean) => Promise<void>;
  guidance: { busy: boolean; error: string; result: unknown | null; resultVersion: number };
  startGuidance: (body: unknown) => Promise<void>;
}

const RunsContext = createContext<Ctx | null>(null);
export const useRuns = () => {
  const c = useContext(RunsContext);
  if (!c) throw new Error("RunsProvider missing");
  return c;
};

export function RunsProvider({ sb, children }: { sb: SupabaseClient; children: ReactNode }) {
  const [runId, setRunId] = useState<string | null>(null);
  const [steps, setSteps] = useState<Record<string, StepState>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [capped, setCapped] = useState(false);
  const [doneVersion, setDoneVersion] = useState(0);
  const attempts = useRef<Record<string, number>>({});
  const inflight = useRef<Set<string>>(new Set());
  const looping = useRef(false);

  const [gBusy, setGBusy] = useState(false);
  const [gError, setGError] = useState("");
  const [gResult, setGResult] = useState<unknown | null>(null);
  const [gVersion, setGVersion] = useState(0);

  const orchestrate = useCallback(
    async (id: string) => {
      if (looping.current) return;
      looping.current = true;
      setRunId(id);
      setBusy(true);
      setMessage("");
      try {
        for (;;) {
          const { data: run } = await sb.from("research_runs").select("id, status, steps").eq("id", id).single();
          if (!run) break;
          setSteps(run.steps || {});
          if (run.status === "complete") {
            setDoneVersion((v) => v + 1);
            break;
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
            break;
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
      } finally {
        looping.current = false;
        setBusy(false);
      }
    },
    [sb],
  );

  // Resume an unfinished update when the app opens.
  useEffect(() => {
    sb.from("research_runs")
      .select("id")
      .eq("status", "running")
      .order("created_at", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data?.[0]) orchestrate(data[0].id);
      });
  }, [sb, orchestrate]);

  const startUpdate = useCallback(
    async (force = false) => {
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
      orchestrate(json.run.id);
    },
    [orchestrate],
  );

  const startGuidance = useCallback(async (body: unknown) => {
    setGBusy(true);
    setGError("");
    try {
      const res = await fetch("/api/guidance", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Guidance failed");
      setGResult(json);
      setGVersion((v) => v + 1);
    } catch (e) {
      setGError(e instanceof Error ? e.message : String(e));
    } finally {
      setGBusy(false);
    }
  }, []);

  return (
    <RunsContext.Provider
      value={{
        update: { busy, runId, steps, message, capped, doneVersion },
        startUpdate,
        guidance: { busy: gBusy, error: gError, result: gResult, resultVersion: gVersion },
        startGuidance,
      }}
    >
      {children}
    </RunsContext.Provider>
  );
}
