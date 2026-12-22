// Tries the web app on this computer only: serves web/dist and answers /moon with the relay.
// Run: MOON_ACCOUNT=... MOON_TOKEN=... node scripts/serve-web.mjs [port]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { relay } from "../relay/moon.mjs";
const dist = fileURLToPath(new URL("../web/dist/", import.meta.url));
const port = Number(process.argv[2] || 8766);
const { MOON_ACCOUNT: account, MOON_TOKEN: token } = process.env;
if (!account || !token) throw new Error("MOON_ACCOUNT and MOON_TOKEN are needed");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json" };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (url.pathname === "/moon") {
      if (req.headers.origin && req.headers.origin !== url.origin) { res.writeHead(403).end(); return; }
      const r = await relay(new Request(url, { method: req.method, headers: { "Content-Type": "application/json" }, ...(req.method === "POST" ? { body: Readable.toWeb(req), duplex: "half" } : {}) }), { account, token });
      res.writeHead(r.status, Object.fromEntries(r.headers));
      Readable.fromWeb(r.body).on("error", () => res.destroy()).pipe(res);
      return;
    }
    const file = path.join(dist, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(String(e?.message || e)); if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(port, "127.0.0.1", () => console.log(`Moonbook web on http://localhost:${port}`));
