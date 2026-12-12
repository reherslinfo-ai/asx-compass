"use client";
import { useEffect, useRef } from "react";
import { stepLabel, useRuns } from "@/lib/RunsProvider";
import { Spinner } from "./ui";

export default function UpdatePanel({ lastCompleted, onDone }: { lastCompleted: string | null; onDone: () => void }) {
  const { update, startUpdate } = useRuns();
  const { busy, runId, steps, message, capped, doneVersion } = update;
  const seen = useRef(doneVersion);
  useEffect(() => {
    if (doneVersion !== seen.current) {
      seen.current = doneVersion;
      onDone();
    }
  }, [doneVersion, onDone]);
  const start = (force: boolean) => startUpdate(force);
  const label = stepLabel;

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
            {current ? label(current) : "Starting"} · {done} of {keys.length} steps · usually 6 to 10 minutes. It keeps running if you switch pages.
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
