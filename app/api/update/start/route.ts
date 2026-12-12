import { requireUser } from "@/lib/supabase/server";
import { startRun } from "@/lib/pipeline";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const body = await req.json().catch(() => ({}));
    const result = await startRun(supabase, user.id, !!body.force);
    if ("error" in result) return Response.json({ error: result.error, capped: true }, { status: 409 });
    return Response.json(result);
  } catch (e) {
    if (e instanceof Response) return e;
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
