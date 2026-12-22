// The relay as a Cloudflare Worker (moonbook-moon). The phone app sends no Origin; a web page
// always does, so only our own web address may call it from a browser (set ALLOW_ORIGIN when it's published).
// LIMIT: 10 questions a minute per connection. The account's free daily allowance is the outer limit.
import { relay } from "./moon.mjs";
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (origin && origin !== env.ALLOW_ORIGIN) return new Response("not allowed", { status: 403 });
    const cors = origin ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" } : {};
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const { success } = await env.LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "?" });
    if (!success) return new Response("slow down", { status: 503, headers: cors });
    const res = await relay(request, { account: env.MOON_ACCOUNT, token: env.MOON_TOKEN });
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
