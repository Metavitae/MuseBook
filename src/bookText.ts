// The book as text: the backup files' names and contents, the shelf's summary and the
// fingerprint that tells whether a book changed. Plain code with no phone parts, so the
// phone app (backup.ts, storage.ts) and the web app (web/, via build-web.mjs) share it.

/** A fingerprint of what's in the book: the writing, cards and plan. Which screen
 *  is open or today's word count (ui, stats) don't make it a different book. */
export function sig(book: any) {
  if (!book) return "";
  const { ui, stats, ...rest } = book;
  const text = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return text.length + ":" + (h >>> 0).toString(36);
}
// The phone's own date (toISOString is UTC: in Mexico every evening backup was dated tomorrow).
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function safeTitle(book: any) {
  const t = String(book?.contract?.title || "").trim() || "libro";
  return t.replace(/[\\/:*?"<>|\n\r]+/g, "-").slice(0, 60);
}
/** Every book has its own backup folder, named after it (founder, 2026-12-30). A book without a
 *  title yet gets its id too, so two of them never share a folder. */
export function folderName(book: any, id: string) {
  if (String(book?.contract?.title || "").trim()) return safeTitle(book).replace(/[.\s]+$/, "") || "libro";
  return (spanish(book) ? "Libro sin título " : "Untitled book ") + String(id || "").slice(-5);
}
export const sameName = (a: string, b: string) => a.normalize("NFC").trim().toLowerCase() === b.normalize("NFC").trim().toLowerCase();
/** Is a picked folder already this book's own? True when most backups in it are this book's. */
export function isOwnFolder(names: string[], book: any) {
  if (!String(book?.contract?.title || "").trim()) return false;
  const backups = names.filter((n) => / - (app backup|respaldo de la app|YOUR BOOK|TU LIBRO)/.test(n));
  const mine = backups.filter((n) => n.toLowerCase().startsWith(safeTitle(book).toLowerCase() + " - "));
  return mine.length > 0 && mine.length * 2 > backups.length;
}
/** A backup file's name. It carries the phone's name: two phones can share one Drive folder,
 *  and with the same name one phone's book would replace the other's (found 2026-12-21). */
export function backupName(book: any, kind: "app" | "read" | "before", device: string, stamp: string) {
  const what = {
    app: ["app backup, don't open", "respaldo de la app, no abrir"],
    read: ["YOUR BOOK", "TU LIBRO"],
    before: ["app backup before restoring, don't open", "respaldo de la app antes de restaurar, no abrir"],
  }[kind][spanish(book) ? 1 : 0];
  return `${safeTitle(book)} - ${what}${deviceMark(device)}${stamp}.${kind === "read" ? "txt" : "json"}`;
}
/** The part of the name that says which phone wrote the file: " - OnePlus 8T - ". */
export function deviceMark(device: string) {
  const d = String(device || "").replace(/[\\/:*?"<>|\s]+/g, " ").trim().slice(0, 40).trim();
  return d ? ` - ${d} - ` : " - ";
}
/** The backup file: the book plus a small header so restore can recognise it. */
export function wrap(book: unknown) {
  return JSON.stringify({ _musebook: { app: "Moonbook", format: 1, saved: new Date().toISOString() }, ...(book as object) }, null, 1);
}

/** The writer's language: their choice in the app, else the phone's. */
export function spanish(book: any) {
  const l = book?.ui?.lang || book?.ui?.shownLang; // chosen in the app, else what the app shows
  if (l) return l === "es";
  try { return /^es/i.test(Intl.DateTimeFormat().resolvedOptions().locale); } catch { return false; }
}
/** What a big part is called, for the kinds the writer can pick (www/kinds.js). */
function partWord(book: any, es: boolean) {
  const W: Record<string, [string, string]> = { play: ["Act", "Acto"], screen: ["Sequence", "Secuencia"], kids: ["Page", "Página"], game: ["Quest", "Misión"] };
  return (W[book?.contract?.kind] || ["Chapter", "Capítulo"])[es ? 1 : 0];
}
/** Writing for games: a scene's choices (and where each leads) and its character lines. */
function gameLines(s: any, book: any, es: boolean): string[] {
  if (book?.contract?.kind !== "game") return [];
  const has = (v: any) => !!String(v || "").trim(), out: string[] = [];
  const to = (id: string) => {
    if (id === "end") return es ? "el juego termina" : "the game ends";
    const x = id && (book.scenes || []).find((q: any) => q.id === id);
    if (!x) return es ? "sin decidir" : "not decided yet";
    return [has(x.chapter) ? partWord(book, es) + " " + x.chapter : "", String(x.title || "").trim()].filter(Boolean).join(" · ") || (es ? "otra escena" : "another scene");
  };
  const cs = (s.choices || []).filter((c: any) => has(c.text)), ls = (s.lines || []).filter((l: any) => has(l.text));
  if (cs.length) out.push(es ? "Decisiones de quien juega:" : "Player choices:", ...cs.map((c: any) => `→ ${c.text.trim()} (${to(c.to)})`));
  if (ls.length) out.push(...(cs.length ? [""] : []), es ? "Frases de personajes:" : "Character lines:", ...ls.map((l: any) => `${String(l.who || "").trim() || "?"}${has(l.when) ? ` (${l.when.trim()})` : ""}: ${l.text.trim()}`));
  return out;
}
/** The reading copy: just the book, in reading order, as plain text anyone can open.
 *  Dedication, prologue, chapters by number, epilogue; scenes in their order. */
export function readable(book: any) {
  const es = spanish(book), c = book?.contract || {};
  const KIND: Record<string, [string, string]> = { dedication: ["Dedication", "Dedicatoria"], prologue: ["Prologue", "Prólogo"], epilogue: ["Epilogue", "Epílogo"] };
  const key = (s: any) => (KIND[s.kind] ? "#" + s.kind : String(s.chapter || "").trim() || "—");
  const rank = (k: string) => (k === "#dedication" ? 0 : k === "#prologue" ? 1 : k === "#epilogue" ? 3 : 2);
  const scenes: any[] = (book?.scenes || []).filter((s: any) => String(s.text || "").trim() || gameLines(s, book, es).length);
  const keys = [...new Set(scenes.map(key))].sort((a, b) => {
    const r = rank(a) - rank(b); if (r) return r;
    const na = parseFloat(a), nb = parseFloat(b);
    return !isNaN(na) && !isNaN(nb) ? na - nb : a.localeCompare(b);
  });
  const clean = (t: string) => String(t || "").trim().replace(/[.\s]+$/, "");
  const same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const out: string[] = [];
  const title = String(c.title || "").trim() || (es ? "Mi libro" : "My book");
  out.push(title.toUpperCase());
  if (String(c.subtitle || "").trim()) out.push(String(c.subtitle).trim());
  if (String(c.author || "").trim()) out.push((es ? "por " : "by ") + String(c.author).trim());
  const words = scenes.reduce((n, s) => n + (String(s.text).trim().match(/\S+/g) || []).length, 0);
  out.push("", (es ? "Copia para leer · " : "Reading copy · ") + new Date().toLocaleDateString(es ? "es-MX" : "en-US", { day: "numeric", month: "long", year: "numeric" }) + " · " + words.toLocaleString("en-US") + (es ? " palabras" : " words"), "");
  keys.forEach((k) => {
    const group = scenes.filter((s) => key(s) === k);
    const head = k[0] === "#" ? KIND[k.slice(1)][es ? 1 : 0] : partWord(book, es) + " " + k;
    out.push("", "", head.toUpperCase(), "");
    group.forEach((s, i) => {
      const t = clean(s.title);
      let text = String(s.text).trim();
      // The writer often starts the text with the same heading ("Prólogo", "Nora."): print it once.
      const first = text.split("\n")[0];
      const repeats = first.length < 60 && (same(first, head) || (t && same(first, t)));
      if (repeats) text = text.slice(first.length).trim();
      if (t && !/^(scene|escena)\s*\d+$/i.test(t) && !same(t, head)) out.push(t, "");
      else if (group.length > 1) out.push((es ? "Escena " : "Scene ") + (i + 1), "");
      out.push(text.replace(/\n{3,}/g, "\n\n"), "");
      const extra = gameLines(s, book, es);
      if (extra.length) out.push(...extra, "");
      if (i < group.length - 1) out.push("* * *", "");
    });
  });
  return out.join("\n").replace(/\n{4,}/g, "\n\n\n") + "\n";
}

/** What the bookshelf shows for a book (storage.ts ShelfBook without id and backup). */
export interface BookSummary { title: string; author: string; words: number; updated: string; mood?: string; lang?: string }
export function summary(book: any): BookSummary {
  const ui = book?.ui || {};
  const c = book?.contract || {};
  const words = (book?.scenes || []).reduce((n: number, s: any) =>
    n + (String(s?.text || "").replace(/<[^>]*>/g, " ").match(/\S+/g) || []).length, 0);
  return { title: String(c.title || "").trim(), author: String(c.author || "").trim(), words, updated: new Date().toISOString(), mood: ui.mood, lang: ui.lang || ui.shownLang };
}

