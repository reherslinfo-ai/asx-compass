import { createClient } from "@supabase/supabase-js";
import { runStep, startRun } from "@/lib/pipeline";
import { runGuidance } from "@/lib/guidance";

// Temporary end-to-end test hook. Inert unless SELFTEST_EMAIL/SELFTEST_PASSWORD are set.
export const maxDuration = 300;

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!process.env.SELFTEST_EMAIL || u.searchParams.get("secret") !== process.env.CRON_SECRET) {
    return Response.json({ error: "Not available" }, { status: 404 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_KEY!;
  const anon = createClient(url, key, { auth: { persistSession: false } });
  const { data: auth, error: authErr } = await anon.auth.signInWithPassword({ email: process.env.SELFTEST_EMAIL!, password: process.env.SELFTEST_PASSWORD! });
  if (authErr || !auth.session) return Response.json({ error: authErr?.message || "no session" }, { status: 500 });
  const sb = createClient(url, key, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${auth.session.access_token}` } } });
  try {
    const action = u.searchParams.get("action");
    if (action === "start") return Response.json(await startRun(sb, auth.user.id, true));
    if (action === "guidance") {
      const g = await runGuidance(sb, auth.user.id, {
        amount: Number(u.searchParams.get("amount") || 750),
        holdings: [{ code: "CBA", value: 1200 }, { code: "VGS", value: 1200 }, { code: "VAS", value: 1200 }],
      });
      return Response.json(g);
    }
    const runId = u.searchParams.get("run")!;
    if (action === "step") {
      const step = u.searchParams.get("step")!;
      const t = Date.now();
      const out = await runStep(sb, runId, step);
      return Response.json({ ...out, secs: (Date.now() - t) / 1000 });
    }
    const { data: run } = await sb.from("research_runs").select("status, steps, usage").eq("id", runId).single();
    return Response.json(run);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
