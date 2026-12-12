"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "./ui";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const IDEAS = ["Where does the brokerage cost come from?", "What does core mean?", "Why is my top pick ranked first?"];

export default function AskChat() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy, open]);

  async function send(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: question }];
    setMsgs(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next, page: path }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not get an answer");
      setMsgs([...next, { role: "assistant", content: json.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Ask a question" className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-bg shadow-lg md:bottom-6">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12Z" />
          </svg>
        </button>
      )}
      {open && (
        <div className="fixed inset-x-3 bottom-20 z-40 flex max-h-[70vh] flex-col rounded-2xl border border-line bg-panel shadow-2xl md:inset-x-auto md:bottom-6 md:right-6 md:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="font-medium">Ask about your data</div>
            <div className="flex gap-3 text-sm text-muted">
              {!!msgs.length && <button onClick={() => setMsgs([])}>Clear</button>}
              <button onClick={() => setOpen(false)} aria-label="Close">
                Close
              </button>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
            {!msgs.length && (
              <div>
                <p className="text-muted">Ask anything about the research, your guidance results or how the app works. Answers come only from your data.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {IDEAS.map((i) => (
                    <button key={i} onClick={() => send(i)} className="rounded-full bg-chip px-3 py-1.5 text-left text-xs">
                      {i}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-8 rounded-xl bg-chip px-3 py-2" : "mr-4 whitespace-pre-wrap"}>
                {m.content}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-muted">
                <Spinner /> Thinking
              </div>
            )}
            {error && <p className="text-bad">{error}</p>}
            <div ref={end} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex gap-2 border-t border-line p-3"
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-base" />
            <button disabled={busy || !text.trim()} className="rounded-xl bg-accent px-4 font-medium text-bg disabled:opacity-50">
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
