"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { GLOSSARY, type GlossaryTerm } from "@/lib/glossary";
import { Card } from "@/components/ui";

export default function GlossaryPage() {
  const { sb } = useAuth();
  const [extra, setExtra] = useState<GlossaryTerm[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    sb.from("research_runs")
      .select("synthesis")
      .eq("status", "complete")
      .order("completed_at", { ascending: false })
      .limit(1)
      .then(({ data }) => setExtra((data?.[0]?.synthesis?.glossary_extra as GlossaryTerm[]) || []));
  }, [sb]);

  const known = new Set(Object.values(GLOSSARY).map((g) => g.term.toLowerCase()));
  const all = [...Object.values(GLOSSARY), ...extra.filter((e) => !known.has(e.term.toLowerCase()))]
    .sort((a, b) => a.term.localeCompare(b.term))
    .filter((g) => !q || (g.term + g.meaning).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="pb-8">
      <h1 className="text-2xl font-semibold tracking-tight">Glossary</h1>
      <p className="mt-1 text-sm text-muted">Plain-English meanings of the terms used in ASX Compass. Tap the small i next to any term in the app for the same note.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms" className="mt-4 w-full rounded-xl border border-line px-3 py-2.5" />
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {all.map((g) => (
          <Card key={g.term}>
            <div className="font-semibold">{g.term}</div>
            <p className="mt-1 text-sm">{g.meaning}</p>
            <p className="mt-1 text-sm text-muted">Example: {g.example}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
