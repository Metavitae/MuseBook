// The Moon online: Gemma 4 26B at Cloudflare, through our relay (relay/moon.mjs), for both the
// phone app and the web app (scripts/build-web.mjs turns this file into plain JavaScript).
// Only called when the writer has turned the Moon on and pressed a ✦ button.
export type MoonKind = "ask" | "editor" | "deep"; // deep = the Editor with Gemma's slow thinking step
export type MoonFail = "resting" | "trouble";
export const MOON_SAYS = {
  offline: "The Moon needs internet. Your writing is still saved here.",
  resting: "The Moon has used up today's free answers. It's back tomorrow.",
  trouble: "The Moon couldn't answer right now. Try again in a moment.",
};

export async function askOnline(
  fetchFn: (url: string, init: any) => Promise<any>, url: string,
  kind: MoonKind, prompt: string, onText: (soFar: string) => void,
): Promise<{ text: string } | { fail: MoonFail }> {
  const stop = new AbortController();
  let text = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), text || kind === "deep" ? 45_000 : 20_000); }; // 20 s without a first word (45 s once it's answering, or thinking slowly) = give up, so the next moon can answer
  let finished = false, cut = false;
  const line = (s: string) => {
    if (!s.startsWith("data:")) return;
    const data = s.slice(5).trim();
    if (data === "[DONE]") { finished = true; return; }
    const c = JSON.parse(data).choices?.[0];
    if (c?.finish_reason === "length") cut = true;
    if (c?.delta?.content) { text += c.delta.content; onText(text); }
  };
  try {
    alive();
    const res = await fetchFn(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, prompt }), signal: stop.signal });
    if (!res.ok || !res.body) return { fail: res.status === 429 ? "resting" : "trouble" };
    const reader = res.body.getReader();
    // Only whole lines are decoded, so an accent split between two pieces never breaks.
    let rest = new Uint8Array(0);
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      alive();
      const all = new Uint8Array(rest.length + value.length);
      all.set(rest); all.set(value, rest.length);
      const end = all.lastIndexOf(10) + 1;
      if (end) new TextDecoder().decode(all.slice(0, end)).split("\n").forEach(line);
      rest = all.slice(end);
    }
  } catch { return { fail: "trouble" }; } finally { clearTimeout(timer); }
  // A cut-off answer isn't passed off as a whole one.
  return finished && !cut && text.trim() ? { text: text.trim() } : { fail: "trouble" };
}
