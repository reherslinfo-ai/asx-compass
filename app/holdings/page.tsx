"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { loadSettings } from "@/lib/useResearch";
import { DEFAULT_SETTINGS, type Holding, type UserSettings } from "@/lib/types";
import { HoldingsEditor, SettingsFields } from "@/components/Fields";
import { Card, Section, Spinner } from "@/components/ui";

export default function HoldingsPage() {
  const { sb, user } = useAuth();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [watch, setWatch] = useState("");
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!user) return;
    loadSettings(sb, user.id).then((s) => {
      setHoldings(s.holdings.length ? s.holdings : [{ code: "", value: 0 }]);
      setWatch(s.watchlist.join(", "));
      setSettings(s.settings);
      setLoaded(true);
    });
  }, [sb, user]);

  async function save() {
    if (!user) return;
    setStatus("Saving");
    const clean = holdings.filter((h) => h.code).map((h) => ({ code: h.code.toUpperCase(), value: h.value || 0 }));
    const watchlist = watch
      .split(/[\s,]+/)
      .map((c) => c.toUpperCase().replace(/[^A-Z0-9]/g, ""))
      .filter(Boolean);
    const { error } = await sb.from("user_settings").upsert({ user_id: user.id, holdings: clean, watchlist, settings, updated_at: new Date().toISOString() });
    setStatus(error ? `Couldn't save: ${error.message}` : "Saved");
  }

  if (!loaded)
    return (
      <div className="flex justify-center py-20 text-muted">
        <Spinner />
      </div>
    );

  return (
    <div className="pb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Holdings and settings</h1>
      <p className="mt-1 text-sm text-muted">Saved once and used by the dashboard, every Update and every guidance run. CommSec stays your official record; this is just enough for the research to account for what you own.</p>

      <Section title="What I hold" sub="Code and roughly what it's worth today. Update it when it changes.">
        <Card>
          <HoldingsEditor value={holdings} onChange={setHoldings} />
        </Card>
      </Section>

      <Section title="Watchlist" sub="Codes to research on every Update, even if they don't make the top 10.">
        <Card>
          <input value={watch} onChange={(e) => setWatch(e.target.value)} placeholder="e.g. NDQ, WTC, XRO" className="w-full rounded-xl border border-line px-3 py-2.5 uppercase" />
        </Card>
      </Section>

      <Section title="Default settings" sub="How the dashboard ranks options. You can change these for any single guidance run.">
        <Card>
          <SettingsFields value={settings} onChange={setSettings} />
        </Card>
      </Section>

      <div className="sticky bottom-20 mt-6 flex items-center gap-3 md:bottom-4">
        <button onClick={save} className="rounded-xl bg-accent px-5 py-2.5 font-medium text-bg shadow">
          Save
        </button>
        {status && <span className="text-sm text-muted">{status}</span>}
      </div>
    </div>
  );
}
