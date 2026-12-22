// The Moon's relay: the apps can't hold the Cloudflare key (anyone could read it in
// them), so it asks here and this adds the key. Plain fetch code: it runs in the
// local test server (scripts/serve-web.mjs) and in a Cloudflare Worker (worker.mjs).
// It fixes the model, the instructions and the lengths, and keeps and logs no text.
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_CHARS = 40_000; // the Editor sends at most 3,500 words
const OUT = { ask: 600, editor: 1500, deep: 6000 };
const SYSTEM =
  "You are the Moon, a warm writing helper inside a book-writing app for beginner and amateur writers. " +
  "You only suggest; the writer decides and writes their own book. Keep answers short and follow the requested format exactly, with no preamble. " +
  "Always answer in the language of the writer's own text: English text gets an answer in English, Spanish text gets an answer in Spanish. " +
  "Only when you answer in Spanish: write natural Mexican Spanish, never use Spain-only words (say 'agarra' or 'toma', never 'coge'; 'ustedes', never 'vosotros'), and double-check that every word you use is a real word.";

export async function relay(request, { account, token }) {
  if (request.method !== "POST") return new Response("POST only", { status: 405 });
  let kind, prompt;
  try { ({ kind, prompt } = await request.json()); } catch { return new Response("bad request", { status: 400 }); }
  if (!Object.hasOwn(OUT, kind) || typeof prompt !== "string" || !prompt.trim()) return new Response("bad request", { status: 400 });
  if (prompt.length > MAX_CHARS) return new Response("too long", { status: 413 });
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL, stream: true, max_tokens: OUT[kind],
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }],
      // "Read it more deeply" thinks first. Without its thinking step Gemma starts in about 1 s instead of 16 s and uses about a quarter of the allowance (measured 2026-12-21).
      chat_template_kwargs: { enable_thinking: kind === "deep" },
    }),
  });
  if (!res.ok) return new Response("the Moon is not available", { status: res.status === 429 ? 429 : 502 });
  return new Response(res.body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
}
