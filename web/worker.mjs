// Only for the opening video: Safari (iPhone) plays it only if the server can send pieces of it,
// and Cloudflare's file hosting sends whole files. Everything else is served straight from web/dist.
export default {
  async fetch(request, env) {
    const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("Range") || "");
    const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
    const headers = new Headers(res.headers);
    headers.set("Accept-Ranges", "bytes");
    if (!m || res.status !== 200 || request.method !== "GET") return new Response(res.body, { status: res.status, headers });
    const all = await res.arrayBuffer(), size = all.byteLength;
    const from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    headers.set("Content-Range", `bytes ${from}-${to}/${size}`);
    headers.set("Content-Length", String(to - from + 1));
    return new Response(all.slice(from, to + 1), { status: 206, headers });
  },
};
