// Bring-your-own-key LLM calls. Keys live only in the browser's localStorage
// and are sent directly to the provider the user picked — never to our server.

import type { ScoredChunk } from "./rag";

export type Provider = "groq" | "gemini" | "openai" | "anthropic";

export const PROVIDERS: Record<Provider, { label: string; defaultModel: string; keyHint: string; freeNote: string }> = {
  groq: { label: "Groq", defaultModel: "llama-3.3-70b-versatile", keyHint: "gsk_…", freeNote: "Free tier, no card needed" },
  gemini: { label: "Google Gemini", defaultModel: "gemini-2.0-flash", keyHint: "AIza…", freeNote: "Free tier via AI Studio" },
  openai: { label: "OpenAI", defaultModel: "gpt-4o-mini", keyHint: "sk-…", freeNote: "Paid API, small per-token cost" },
  anthropic: { label: "Anthropic", defaultModel: "claude-3-5-haiku-latest", keyHint: "sk-ant-…", freeNote: "Paid API, small per-token cost" },
};

function buildPrompt(question: string, hits: ScoredChunk[]): string {
  const context = hits
    .map((h, i) => `[${i + 1}] (${h.docTitle} — ${h.heading})\n${h.text}`)
    .join("\n\n");
  return [
    "You are Retrieva, a careful research assistant. Answer the question using ONLY the numbered sources below.",
    "Cite every claim with its source number like [1] or [2]. If the sources do not contain the answer, say so plainly.",
    "Keep it to a short paragraph or two. Do not invent numbers, dates or names.",
    "",
    "SOURCES:",
    context,
    "",
    `QUESTION: ${question}`,
  ].join("\n");
}

export async function askProvider(
  provider: Provider,
  apiKey: string,
  model: string,
  question: string,
  hits: ScoredChunk[]
): Promise<string> {
  const prompt = buildPrompt(question, hits);
  const m = model.trim() || PROVIDERS[provider].defaultModel;

  if (provider === "groq" || provider === "openai") {
    const url = provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: m, temperature: 0.2, messages: [{ role: "user", content: prompt }] }),
    });
    if (!res.ok) throw new Error(`${PROVIDERS[provider].label} returned ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty response from provider");
    return text as string;
  }

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2 } }),
      }
    );
    if (!res.ok) throw new Error(`Gemini returned ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("");
    if (!text) throw new Error("Empty response from Gemini");
    return text as string;
  }

  // anthropic
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({ model: m, max_tokens: 700, temperature: 0.2, messages: [{ role: "user", content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic returned ${res.status}`);
  const data = await res.json();
  const text = (data?.content || []).map((c: { text?: string }) => c.text || "").join("");
  if (!text) throw new Error("Empty response from Anthropic");
  return text as string;
}

/**
 * Live free AI via Pollinations — keyless, CORS-enabled public API.
 * Anonymous tier is rate-limited (roughly 1 request / 45s per network), so callers must
 * handle 429/timeout and fall back honestly. No key, no account, no cost.
 */
export async function askPollinations(question: string, hits: ScoredChunk[]): Promise<string> {
  const prompt = buildPrompt(question, hits);
  const url = `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai-fast`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (res.status === 429) throw new Error("free tier rate limit (429) — wait ~15s between questions");
    if (!res.ok) throw new Error(`Pollinations returned ${res.status}`);
    const text = (await res.text()).trim();
    if (!text || text.length < 10) throw new Error("Empty response from Pollinations");
    // The anonymous tier sometimes answers 200 with a rate-limit notice instead of a completion.
    if (text.startsWith("{") && /"success"\s*:\s*false/.test(text.slice(0, 120))) {
      throw new Error("Pollinations API error — free service degraded");
    }
    if (/free limit reached|rate limit|too many requests/i.test(text.slice(0, 200))) {
      throw new Error("free tier rate limit — wait ~45s between questions");
    }
    return text;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Pollinations timed out after 30s");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
