// "Find my other versions" on the bookshelf (founder, 2026-12-30): what the backup folder holds
// from other devices, compared with the books here. Shared by the phone app and the web app
// (scripts/build-web.mjs), so nothing in this file touches files or the screen.
//
// A backup's own date only says when the copy was made (an old phone can back up old text today),
// so "newest" goes by the day the writer last added words, and the words themselves are compared.
import { sameName, safeTitle } from "./bookText";

export interface Found { name: string; read: () => Promise<string> }
export interface Local { id: string; book: any }
export interface Version { n: number; title: string; device: string; written: string; saved: string; words: number; book: any }
export interface Hunk { t: "same" | "mine" | "theirs"; n: number; p?: string[] }
export interface Part { kind: string; chapter: string; title: string; state: "same" | "changed" | "mine" | "theirs"; mine: number; theirs: number; edited: number; hunks: Hunk[]; extra?: boolean }
export interface Comparison { parts: Part[]; plan: string[]; onlyMine: number; onlyTheirs: number; edited: number; verdict: "same" | "ahead" | "behind" | "both" | "edited" | "plan" }

const APP_FILE = /^(.*?) - (?:app backup, don't open|respaldo de la app, no abrir) - (?:(.+?) - )?(\d{4}-\d{2}-\d{2})(?: \(\d+\))?\.json$/;
/** "My Book - app backup, don't open - Pixel 9 - 2026-12-30.json" → its parts, or null for any other file. */
export function parseBackupName(name: string) {
  const m = APP_FILE.exec(name.normalize("NFC"));
  return m ? { title: m[1], device: m[2] || "", day: m[3] } : null;
}

const count = (t: any) => (String(t || "").match(/\S+/g) || []).length;
export const bookWords = (b: any) => (b?.scenes || []).reduce((n: number, s: any) => n + count(s?.text), 0);
const isBook = (d: any) => !!d && typeof d === "object" && !!d.contract && Array.isArray(d.scenes);

/** Of all the files, the ones worth opening: each device's last day for each title. Files from before
 *  names carried the device count only when no named device has anything as new. */
export function newest(files: Found[]) {
  const by = new Map<string, { title: string; device: string; day: string; files: Found[] }>();
  const seen = new Set<string>();
  for (const f of files) {
    const p = parseBackupName(f.name);
    if (!p || seen.has(f.name)) continue;
    seen.add(f.name);
    const k = p.title.trim().toLowerCase() + "\n" + p.device, had = by.get(k);
    if (!had || p.day > had.day) by.set(k, { ...p, files: [f] });
    else if (p.day === had.day) had.files.push(f); // the same day in two languages: opened, and the last saved wins
  }
  const all = [...by.values()];
  return all.filter((g) => g.device || !all.some((o) => o.device && sameName(o.title, g.title) && o.day >= g.day));
}

/** Opens those files. One that can't be read is counted, never hidden. */
export async function readVersions(files: Found[]) {
  const versions: Version[] = [];
  let unread = 0;
  for (const g of newest(files)) {
    let best: Version | null = null;
    for (const f of g.files) {
      try {
        const book = JSON.parse(await f.read());
        if (!isBook(book)) throw new Error("not a book");
        const saved = String(book._musebook?.saved || g.day);
        delete book._musebook;
        if (best && best.saved >= saved) continue;
        best = { n: 0, title: String(book.contract.title || "").trim(), device: g.device, written: String(book.stats?.lastWrite || g.day), saved, words: bookWords(book), book };
      } catch { unread++; }
    }
    if (best && (best.words || best.book.scenes.length || best.title)) versions.push(best);
  }
  versions.forEach((v, i) => (v.n = i));
  return { versions, unread };
}

/** The page's list: each book with this device's version and the others. A book that is only in the folder has no `id`. */
export function listBooks(versions: Version[], locals: Local[], device: string) {
  const groups: { title: string; id?: string; words?: number; written?: string; versions: any[] }[] = [];
  const nameOf = (b: any) => safeTitle(b);
  for (const l of locals) {
    if (!String(l.book?.contract?.title || "").trim()) continue; // untitled books can't be matched by name
    groups.push({ title: String(l.book.contract.title).trim(), id: l.id, words: bookWords(l.book), written: String(l.book.stats?.lastWrite || ""), versions: [] });
  }
  for (const v of versions) {
    const mine = groups.filter((g) => g.id && sameName(nameOf({ contract: { title: g.title } }), nameOf(v.book)));
    const card = { n: v.n, device: v.device, written: v.written, saved: v.saved, words: v.words };
    if (!mine.length) {
      let g = groups.find((x) => !x.id && sameName(x.title, v.title));
      if (!g) groups.push((g = { title: v.title, versions: [] }));
      g.versions.push(card);
      continue;
    }
    if (v.device && v.device === device) continue; // this device's own copy of a book that is still here
    for (const g of mine) {
      const c = compareBooks(locals.find((l) => l.id === g.id)!.book, v.book);
      g.versions.push({ ...card, verdict: c.verdict, onlyMine: c.onlyMine, onlyTheirs: c.onlyTheirs, edited: c.edited });
    }
  }
  for (const g of groups) g.versions.sort((a, b) => b.written.localeCompare(a.written) || b.words - a.words);
  return groups.filter((g) => g.versions.length);
}

const paras = (s: any) => String(s?.text || "").split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
/** Empty, missing and unset are the same thing: app versions add fields over time. */
function tidy(v: any): any {
  if (Array.isArray(v)) { const a = v.map(tidy).filter((x) => x !== undefined); return a.length ? a : undefined; }
  if (v && typeof v === "object") {
    const o: any = {};
    for (const k of Object.keys(v).sort()) { const x = tidy(v[k]); if (x !== undefined) o[k] = x; }
    return Object.keys(o).length ? o : undefined;
  }
  return v === "" || v === null || v === undefined || v === false ? undefined : v;
}
const same = (a: any, b: any) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
const gameBits = (s: any) => ({ choices: (s?.choices || []).map((c: any) => c?.text), lines: s?.lines });

/** Paragraph by paragraph: what both have, only this device has, only the other has, in reading order. */
export function diff(a: string[], b: string[]): Hunk[] {
  let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const x = a.slice(s, a.length - e), y = b.slice(s, b.length - e), out: Hunk[] = [];
  const push = (t: Hunk["t"], p?: string) => {
    let h = out[out.length - 1];
    if (!h || h.t !== t) out.push((h = t === "same" ? { t, n: 0 } : { t, n: 0, p: [] }));
    h.n++;
    if (p !== undefined && h.p) h.p.push(p);
  };
  for (let i = 0; i < s; i++) push("same");
  if (x.length * y.length > 4_000_000) { // a very long scene, rewritten all over: no need for the finest match
    const inY = new Set(y), inX = new Set(x);
    x.forEach((p) => { if (!inY.has(p)) push("mine", p); });
    y.forEach((p) => (inX.has(p) ? push("same") : push("theirs", p)));
  } else {
    const w = y.length + 1, L = new Uint32Array((x.length + 1) * w);
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
      L[i * w + j] = x[i] === y[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    let i = 0, j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) { push("same"); i++; j++; }
      else if (i < x.length && (j >= y.length || L[(i + 1) * w + j] >= L[i * w + j + 1])) push("mine", x[i++]);
      else push("theirs", y[j++]);
    }
  }
  for (let i = 0; i < e; i++) push("same");
  return out;
}

const bare = (t: string) => (t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || []);
/** Words that are really on one side only. A paragraph whose words are mostly on the other side too, in the
 *  same place, was reworded, split or joined: that is an edit, not something missing. */
function weigh(hunks: Hunk[]) {
  let mine = 0, theirs = 0, edited = 0;
  const lone = (ps: string[], other: string[]) => {
    const bag = new Map<string, number>();
    for (const w of bare(other.join(" "))) bag.set(w, (bag.get(w) || 0) + 1);
    let words = 0, kept = 0;
    for (const p of ps) {
      const ws = bare(p);
      let hit = 0;
      for (const w of ws) { const n = bag.get(w) || 0; if (n) { hit++; bag.set(w, n - 1); } }
      if (hit >= ws.length * (ws.length < 5 ? 1 : 0.6)) kept++; else words += count(p);
    }
    return { words, kept };
  };
  for (let i = 0; i < hunks.length;) {
    if (hunks[i].t === "same") { i++; continue; }
    const m: string[] = [], t: string[] = [];
    for (; i < hunks.length && hunks[i].t !== "same"; i++) (hunks[i].t === "mine" ? m : t).push(...hunks[i].p!);
    const a = lone(m, t), b = lone(t, m);
    mine += a.words; theirs += b.words; edited += Math.max(a.kept, b.kept);
  }
  return { mine, theirs, edited };
}

export function compareBooks(mine: any, theirs: any): Comparison {
  const A: any[] = mine?.scenes || [], B: any[] = theirs?.scenes || [], pair = new Map<any, any>(), left = new Set(A);
  const link = (b: any, a: any) => { pair.set(b, a); left.delete(a); };
  const key = (s: any) => [s.kind || "", String(s.chapter || "").trim(), String(s.title || "").trim().toLowerCase()].join("\n");
  const where = (s: any) => [s.kind || "", String(s.chapter || "").trim()].join("\n");
  // The same scene: same name and place first, then the most paragraphs in common, then alone in the same chapter.
  for (const b of B) { const a = [...left].find((x) => key(x) === key(b)); if (a) link(b, a); }
  for (const b of B) {
    if (pair.has(b)) continue;
    const P = new Set(paras(b));
    let best: any = null, most = 0;
    for (const a of left) { const n = paras(a).filter((p) => p.length > 20 && P.has(p)).length; if (n > most) { most = n; best = a; } }
    if (best) link(b, best);
  }
  for (const b of B) {
    if (pair.has(b)) continue;
    const as = [...left].filter((x) => where(x) === where(b)), bs = B.filter((x) => !pair.has(x) && where(x) === where(b));
    if (as.length === 1 && bs.length === 1) link(b, as[0]);
  }
  const parts: Part[] = [];
  let onlyMine = 0, onlyTheirs = 0, edited = 0, notes = false;
  const add = (a: any, b: any) => {
    const s = b || a, hunks = diff(paras(a), paras(b));
    const { mine: m, theirs: t, edited: e } = weigh(hunks), extra = !!a && !!b && !same(gameBits(a), gameBits(b));
    onlyMine += m; onlyTheirs += t; edited += e;
    if (extra || ((!a || !b) && !paras(s).length)) notes = true; // a new chapter shows below; an empty card wouldn't
    if (a && b && ["title", "chapter", "kind", "pov", "goal", "conflict", "outcome"].some((k) => !same(a[k], b[k]))) notes = true;
    parts.push({ kind: s.kind || "", chapter: String(s.chapter || ""), title: String(s.title || ""), mine: m, theirs: t, edited: e, hunks, extra,
      state: !a ? "theirs" : !b ? "mine" : m || t || e || extra ? "changed" : "same" });
  };
  for (const b of B) add(pair.get(b), b);
  for (const a of left) add(a, undefined);
  const moon = (b: any) => [b?.moon, (b?.scenes || []).map((s: any) => s.moon)];
  const plan = ([
    ["contract", same(mine?.contract, theirs?.contract)], ["premise", same(mine?.premise, theirs?.premise)],
    ["bible", same(mine?.bible, theirs?.bible)], ["beats", same(mine?.beats, theirs?.beats)],
    ["scenes", !notes], ["ideas", same(mine?.ideas, theirs?.ideas)], ["moon", same(moon(mine), moon(theirs))],
  ] as [string, boolean][]).filter(([, eq]) => !eq).map(([k]) => k);
  const verdict = onlyMine && onlyTheirs ? "both" : onlyTheirs ? "ahead" : onlyMine ? "behind" : edited ? "edited" : plan.length ? "plan" : "same";
  return { parts, plan, onlyMine, onlyTheirs, edited, verdict };
}

/** The other version, ready to be this device's book: how the app looks here stays as it was. */
export function bringHere(theirs: any, mine?: any) {
  const b = JSON.parse(JSON.stringify(theirs));
  if (mine) b.ui = { ...(b.ui || {}), ...(mine.ui || {}) };
  b.ui = { ...(b.ui || {}), scene: 0 };
  return b;
}
/** A second book beside the first, named after its device so their backups never share a folder. */
export function besideIt(theirs: any, device: string, taken: string[]) {
  const b = bringHere(theirs), t = String(b.contract.title || "").trim() || "Moonbook", base = `${t} (${device || "2"})`;
  let name = base;
  for (let i = 2; taken.some((x) => sameName(x, name)); i++) name = `${base} ${i}`;
  b.contract.title = name;
  return b;
}
