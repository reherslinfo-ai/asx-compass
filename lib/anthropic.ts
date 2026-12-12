import Anthropic from "@anthropic-ai/sdk";

export const MODELS = {
  // Judgement, scoring and writing
  judge: process.env.JUDGE_MODEL || "claude-opus-5-5",
  // Raw fact gathering from the web (prices, returns, fees, expert views)
  gather: process.env.GATHER_MODEL || "claude-haiku-5-5",
};

let client: Anthropic | null = null;
function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 4 });
  }
  return client;
}

export interface Usage {
  model: string;
  input_tokens: number; // uncached input
  cache_read_tokens: number;
  cache_write_tokens: number;
  output_tokens: number;
  web_search_requests: number;
  web_fetch_requests: number;
  ms: number;
}

export interface AgentOptions {
  model: string;
  system: string;
  prompt: string;
  maxTokens?: number;
  webSearch?: number; // max searches, 0 = off
  webFetch?: number; // max fetches, 0 = off
  blockedDomains?: string[];
}

// Runs one Claude turn with optional server-side web tools, continuing on pause_turn.
export async function runAgent(opts: AgentOptions): Promise<{ text: string; usage: Usage; stopReason: string }> {
  const started = Date.now();
  const tools: Anthropic.Messages.ToolUnion[] = [];
  if (opts.webSearch && opts.webSearch > 0) {
    tools.push({
      type: "web_search_20260209",
      name: "web_search",
      max_uses: opts.webSearch,
      ...(opts.blockedDomains ? { blocked_domains: opts.blockedDomains } : {}),
    } as unknown as Anthropic.Messages.ToolUnion);
  }
  if (opts.webFetch && opts.webFetch > 0) {
    tools.push({
      type: "web_fetch_20260209",
      name: "web_fetch",
      max_uses: opts.webFetch,
      max_content_tokens: 12000,
      ...(opts.blockedDomains ? { blocked_domains: opts.blockedDomains } : {}),
    } as unknown as Anthropic.Messages.ToolUnion);
  }

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: opts.prompt }];
  const usage: Usage = { model: opts.model, input_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, output_tokens: 0, web_search_requests: 0, web_fetch_requests: 0, ms: 0 };
  let finalText = "";
  let stopReason = "";

  for (let turn = 0; turn < 6; turn++) {
    const stream = getClient().messages.stream({
      model: opts.model,
      max_tokens: opts.maxTokens ?? 16000,
      system: opts.system,
      messages,
      ...(tools.length ? { tools } : {}),
    });
    const msg = await stream.finalMessage();
    usage.input_tokens += msg.usage.input_tokens;
    usage.cache_read_tokens += msg.usage.cache_read_input_tokens ?? 0;
    usage.cache_write_tokens += msg.usage.cache_creation_input_tokens ?? 0;
    usage.output_tokens += msg.usage.output_tokens;
    const stu = (msg.usage as unknown as { server_tool_use?: { web_search_requests?: number; web_fetch_requests?: number } }).server_tool_use;
    usage.web_search_requests += stu?.web_search_requests ?? 0;
    usage.web_fetch_requests += stu?.web_fetch_requests ?? 0;

    const text = msg.content
      .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    finalText += text;
    stopReason = msg.stop_reason || "";

    if (msg.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: msg.content as unknown as Anthropic.Messages.ContentBlockParam[] });
      finalText = ""; // the final answer comes in a later turn
      continue;
    }
    break;
  }
  usage.ms = Date.now() - started;
  return { text: finalText, usage, stopReason };
}

function addUsage(a: Usage, b: Usage) {
  (["input_tokens", "cache_read_tokens", "cache_write_tokens", "output_tokens", "web_search_requests", "web_fetch_requests"] as const).forEach((k) => (a[k] += b[k]));
  a.ms += b.ms;
}

// Runs an agent and parses its JSON. If the reply can't be parsed, asks a cheap model to repair it once.
export async function runJson<T>(opts: AgentOptions): Promise<{ data: T; usage: Usage; repairUsage?: Usage }> {
  const r = await runAgent(opts);
  try {
    return { data: extractJson<T>(r.text), usage: r.usage };
  } catch {
    const repair = await runAgent({
      model: MODELS.gather,
      system: "You convert draft answers into valid JSON. Output one JSON value in a ```json code block and nothing else. Keep all content; close any unfinished structures sensibly.",
      prompt: `The draft below was meant to follow this format:\n${opts.prompt.slice(-3500)}\n\nDRAFT (stop reason: ${r.stopReason}):\n${r.text.slice(-60000)}`,
      maxTokens: Math.min(32000, (opts.maxTokens ?? 16000) + 4000),
    });
    try {
      return { data: extractJson<T>(repair.text), usage: r.usage, repairUsage: repair.usage };
    } catch {
      throw new Error(`Could not read JSON from the model reply (stop: ${r.stopReason}, ${r.text.length} chars): ${r.text.slice(0, 160)}`);
    }
  }
}

// Pulls the last JSON object or array out of a model reply.
export function extractJson<T>(text: string): T {
  const fence = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)];
  const candidates: string[] = [];
  if (fence.length) candidates.push(fence[fence.length - 1][1]);
  const firstObj = text.indexOf("{");
  const firstArr = text.indexOf("[");
  const start = firstArr >= 0 && (firstObj < 0 || firstArr < firstObj) ? firstArr : firstObj;
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (start >= 0 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) {
    try {
      return JSON.parse(c.trim()) as T;
    } catch {
      // try next
    }
  }
  throw new Error("Could not read JSON from the model reply");
}

// Rough USD cost for display, using published per-million-token prices.
const PRICES: Record<string, { in: number; out: number }> = {
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-haiku-5-5": { in: 0.3, out: 1.5 }, // blended: $0.10/$0.50 under 100k-token prompts, $0.50/$2.50 above
};
export function estimateCost(u: Usage): number {
  const p = PRICES[u.model] ?? { in: 4, out: 20 };
  return (
    (u.input_tokens / 1e6) * p.in +
    (u.cache_read_tokens / 1e6) * p.in * 0.1 +
    (u.cache_write_tokens / 1e6) * p.in * 1.25 +
    (u.output_tokens / 1e6) * p.out +
    u.web_search_requests * 0.01
  );
}
