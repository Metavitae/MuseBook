// Builds the Moonbook page with its fonts, looks, sounds and texts inlined, so it
// never needs the internet. buildPage() is shared by the phone app (build-www.mjs)
// and the web app (build-web.mjs).
import fs from "node:fs";
import { toQR } from "toqr";
import { WEB_ADDRESS } from "./web-address.mjs";
const root = new URL("../", import.meta.url);
/** The code Apple users scan: dark on white with the full quiet border, so any camera reads it in every look. */
function qrSvg(text) {
  const bits = toQR(text), n = Math.sqrt(bits.length), q = 4;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (bits[y * n + x]) d += `M${x + q} ${y + q}h1v1h-1z`;
  const w = n + q * 2;
  return `<svg viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" style="display:block;width:min(100%,240px);margin:14px auto;border-radius:12px" aria-hidden="true"><rect width="${w}" height="${w}" fill="#fff"/><path d="${d}" fill="#14246b"/></svg>`;
}
/** web: keep the page's own safe-area padding, and play the opening from intro.mp4 beside the page. */
export function buildPage({ web = false } = {}) {
  const fontsDir = new URL("www/fonts/", root);
  let css = fs.readFileSync(new URL("fonts.css", fontsDir), "utf8");
  css = css.replace(/url\((f\d+\.woff2)\)/g, (_, f) =>
    `url(data:font/woff2;base64,${fs.readFileSync(new URL(f, fontsDir)).toString("base64")})`);
  let html = fs.readFileSync(new URL("www/musebook.html", root), "utf8");
  if (!html.includes("/*FONTS*/")) throw new Error("font placeholder missing");
  html = html.replace("/*FONTS*/", () => css);
  // The looks: one stylesheet per look in www/looks, inlined in a fixed order.
  if (!html.includes("/*LOOKS*/")) throw new Error("looks placeholder missing");
  const looks = ["noir", "shore", "city", "celestial", "room"].map((n) => fs.readFileSync(new URL(`www/looks/${n}.css`, root), "utf8")).join("\n");
  html = html.replace("/*LOOKS*/", () => looks);
  // Textures (CC0, shrunk to small webp in www/tex) go inside the page so the
  // looks work offline. Each one is written once as a CSS variable or class.
  html = html.replace(/url\(tex\/([\w-]+\.webp)\)/g, (_, f) =>
    `url(data:image/webp;base64,${fs.readFileSync(new URL(`www/tex/${f}`, root)).toString("base64")})`);
  if (!html.includes("<script>/*I18N*/</script>")) throw new Error("i18n placeholder missing");
  const i18n = fs.readFileSync(new URL("www/i18n.js", root), "utf8");
  html = html.replace("<script>/*I18N*/</script>", () => "<script>" + i18n + "</script>");
  // The Apple card: only in the Android app, and only once the web app has an address.
  if (!/<!--APPLE-->[\s\S]*<!--\/APPLE-->/.test(html)) throw new Error("Apple card placeholder missing");
  if (web || !WEB_ADDRESS) html = html.replace(/<!--APPLE-->[\s\S]*<!--\/APPLE-->\n?/, "");
  else html = html.replace("<!--QR-->", () => qrSvg(WEB_ADDRESS)).replace("<!--WEBADDR-->", () => WEB_ADDRESS.replace(/^https:\/\/|\/$/g, ""));
  // The app pads around the page for the status and nav bars already, so the
  // page's own safe-area padding would double it (a gap above the top bar).
  if (!web) html = html.replace(/env\(safe-area-inset-(top|bottom),0px\)/g, "0px");
  // Sounds: CC0 recordings in www/snd, packed into sound.js as base64 (see sound.js).
  {
    const dir = new URL("www/snd/", root), data = {};
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".ogg")) data[f.slice(0, -4)] = fs.readFileSync(new URL(f, dir)).toString("base64");
    const snd = fs.readFileSync(new URL("www/sound.js", root), "utf8");
    if (!snd.includes("/*SNDDATA*/{}")) throw new Error("sound data placeholder missing");
    const soundBuilt = ( snd.replace("/*SNDDATA*/{}", () => JSON.stringify(data)));
    fs.writeFileSync(new URL("www/.sound.built.js", root), soundBuilt);
  }
  // The opening's Calm still (www/intro), packed into intro.js.
  {
    const b64 = (f) => fs.readFileSync(new URL("www/intro/" + f, root)).toString("base64");
    let intro = fs.readFileSync(new URL("www/intro.js", root), "utf8");
    if (!intro.includes("/*INTROMP4*/") || !intro.includes("/*INTROSTILL*/")) throw new Error("intro placeholders missing");
    // The phone app plays the video itself (src/Intro.tsx), so the page carries only
    // the Calm still; leaving the 2 MB video out lets the page load faster.
    intro = intro.replace("/*INTROMP4*/", () => (web ? "url:intro.mp4" : "")).replace("/*INTROSTILL*/", () => b64("still.webp"));
    fs.writeFileSync(new URL("www/.intro.built.js", root), intro);
  }
  // Guided mode and the file makers, each its own file.
  for (const [ph, f] of [["/*SOUND*/", ".sound.built.js"], ["/*EXPORT*/", "export.js"], ["/*KINDS*/", "kinds.js"], ["/*STEPS*/", "steps.js"], ["/*GUIDED*/", "guided.js"], ["/*GUIDEDCSS*/", "guided.css"], ["/*INTRO*/", ".intro.built.js"], ["/*TESTER*/", "tester.js"], ["/*VERSIONS*/", "versions.js"], ["/*TIDY*/", "tidy.js"]]) {
    if (!html.includes(ph)) throw new Error(ph + " placeholder missing");
    html = html.replace(ph, () => fs.readFileSync(new URL("www/" + f, root), "utf8"));
  }
  if (/https?:\/\/fonts\./.test(html)) throw new Error("page still loads fonts from the internet");
return html;
}

if (import.meta.url === `file://${process.argv[1]}`) {
const html = buildPage();
fs.writeFileSync(new URL("src/www.generated.ts", root),
  "// Generated by scripts/build-www.mjs from www/musebook.html. Don't edit.\n" +
  `export const WWW_HTML = ${JSON.stringify(html)};\n`);
console.log("www.generated.ts:", (html.length / 1024).toFixed(0), "KB");
}
