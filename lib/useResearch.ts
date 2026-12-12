"use client";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, type Holding, type ItemData, type Pulse, type Screen, type StepState, type Synthesis, type UserSettings } from "./types";

export interface RunRow {
  id: string;
  created_at: string;
  completed_at: string | null;
  status: "running" | "complete" | "failed";
  steps: Record<string, StepState>;
  pulse: Pulse | null;
  screen: Screen | null;
  synthesis: Synthesis | null;
  usage: Record<string, { cost_usd?: number; web_search_requests?: number }>;
}

export interface ItemRow {
  code: string;
  role: string;
  data: ItemData;
}

export interface SettingsRow {
  settings: UserSettings;
  holdings: Holding[];
  watchlist: string[];
}

export function runCost(run: Pick<RunRow, "usage"> | null) {
  if (!run) return 0;
  return Object.values(run.usage || {}).reduce((s, u) => s + (u.cost_usd || 0), 0);
}

export async function loadSettings(sb: SupabaseClient, userId: string): Promise<SettingsRow> {
  const { data } = await sb.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
  return {
    settings: { ...DEFAULT_SETTINGS, ...(data?.settings || {}) },
    holdings: data?.holdings || [],
    watchlist: data?.watchlist || [],
  };
}

export function useResearch(sb: SupabaseClient, userId: string | undefined) {
  const [run, setRun] = useState<RunRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [prevRun, setPrevRun] = useState<RunRow | null>(null);
  const [active, setActive] = useState<RunRow | null>(null);
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!userId) return;
    const [{ data: runs }, { data: running }, s] = await Promise.all([
      sb.from("research_runs").select("*").eq("status", "complete").order("completed_at", { ascending: false }).limit(2),
      sb.from("research_runs").select("*").eq("status", "running").order("created_at", { ascending: false }).limit(1),
      loadSettings(sb, userId),
    ]);
    const latest = (runs?.[0] as RunRow) || null;
    setRun(latest);
    setPrevRun((runs?.[1] as RunRow) || null);
    setActive((running?.[0] as RunRow) || null);
    setSettings(s);
    if (latest) {
      const { data } = await sb.from("research_items").select("code, role, data").eq("run_id", latest.id);
      setItems((data as ItemRow[]) || []);
    } else setItems([]);
    setLoading(false);
  }, [sb, userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { run, prevRun, items, active, settings, loading, reload };
}
