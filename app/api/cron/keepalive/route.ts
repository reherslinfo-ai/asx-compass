import { supabaseAnon } from "@/lib/supabase/server";

// Daily ping so the free Supabase project doesn't pause from inactivity.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }
  const { data, error } = await supabaseAnon().rpc("ping");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true, pinged_at: data });
}
