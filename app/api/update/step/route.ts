import { requireUser } from "@/lib/supabase/server";
import { runStep } from "@/lib/pipeline";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const { supabase } = await requireUser();
    const { runId, step } = await req.json();
    if (!runId || !step) return Response.json({ error: "runId and step are required" }, { status: 400 });
    const result = await runStep(supabase, runId, step);
    return Response.json(result);
  } catch (e) {
    if (e instanceof Response) return e;
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
