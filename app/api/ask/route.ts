import { requireUser } from "@/lib/supabase/server";
import { runAsk, type ChatMsg } from "@/lib/ask";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const body = (await req.json()) as { messages?: ChatMsg[]; page?: string };
    const messages = (body.messages || []).filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content);
    if (!messages.length || messages[messages.length - 1].role !== "user") return Response.json({ error: "Ask a question first." }, { status: 400 });
    return Response.json(await runAsk(supabase, user.id, messages, String(body.page || "/")));
  } catch (e) {
    if (e instanceof Response) return e;
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
