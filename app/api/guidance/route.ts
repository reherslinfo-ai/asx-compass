import { requireUser } from "@/lib/supabase/server";
import { GuidanceError, runGuidance } from "@/lib/guidance";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const saved = await runGuidance(supabase, user.id, await req.json());
    return Response.json(saved);
  } catch (e) {
    if (e instanceof Response) return e;
    if (e instanceof GuidanceError) return Response.json({ error: e.message }, { status: 400 });
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
