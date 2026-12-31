// Web backups. Same two files per day as the phone app (src/backup.ts):
// "<title> - YOUR BOOK - <device> - <day>.txt" to read and "<title> - app backup, don't open - <device> - <day>.json" to restore.
// Where they go depends on the browser:
//  - Chrome/Edge on a computer: a folder the writer picks once; automatic backups like the phone app.
//  - Everywhere else (iPhone, iPad, Android browsers): the share sheet (Save to Files, iCloud Drive,
//    Google Drive…) or a download. Browsers don't let a page write there without a tap, so the
//    backup happens when the writer taps; the page reminds them when the book changed.
import { sig, today, wrap, readable, backupName, folderName, sameName, isOwnFolder } from "./bookText.js";
import { parseBackupName } from "./versions.js";
import * as Store from "./store.js";

export const canFolder = typeof window.showDirectoryPicker === "function";
// A browser can't read the computer's name, so the file says "web" and the kind of device.
const DEVICE = "web " + (navigator.userAgentData?.platform || (navigator.userAgent.match(/iPhone|iPad|Android|CrOS|Windows|Macintosh|Linux/) || [""])[0]);
const AUTO_DELAY = 5 * 60_000, MIN_GAP = 120_000;

let state = {}, persist = async () => {}, notify = () => {}, latest = null, dirty = false, timer = null, running = null, handleKey = null;

export function init(saved, book, key, onPersist, onChange) {
  if (timer) { clearTimeout(timer); timer = null; }
  dirty = false; state = { ...(saved || {}), auto: true }; latest = book; handleKey = key;
  persist = onPersist; notify = onChange;
  // Words that never reached the backup last time: try again now (same as src/backup.ts).
  if (state.dir === "folder" && book && (state.last || state.failed) && !unchanged(book)) { dirty = true; schedule(6_000); }
}
export const failing = (s) => !!s?.failed && (!s.last || s.failed > s.last.at);
export const getState = () => state;
export const unchanged = (book) => !!state.sig && sig(book) === state.sig;
async function update(patch) { state = { ...state, ...patch }; notify(state); await persist(state); }

async function folder(ask) {
  const h = await Store.get("dir:" + handleKey) || await Store.get("dir:default");
  if (!h) return null;
  let p = await h.queryPermission({ mode: "readwrite" });
  if (p !== "granted" && ask) p = await h.requestPermission({ mode: "readwrite" });
  return p === "granted" ? h : null;
}

/** Choose where backups go. In share mode there's nothing to pick: the share sheet asks each time. */
export async function chooseFolder() {
  if (!canFolder) {
    await update({ dir: "share", place: shareName(), files: {}, names: {}, sig: undefined, failed: undefined });
    return true;
  }
  let h;
  try { h = await window.showDirectoryPicker({ id: "moonbook", mode: "readwrite" }); } catch { return false; }
  await Store.put("dir:" + handleKey, h);
  // This book's own folder stays its own; any other is the main one, and every book gets a folder inside (src/backup.ts).
  const own = await isOwn(h, latest);
  if (!own) await Store.put("dir:default", h);
  await update({ dir: "folder", own, folderName: undefined, place: h.name, files: {}, names: {}, sig: undefined, failed: undefined });
  return true;
}
async function isOwn(h, book) {
  if (sameName(h.name, folderName(book, handleKey))) return true;
  const names = [];
  try { for await (const n of h.keys()) names.push(n); } catch {}
  return isOwnFolder(names, book);
}
/** This book's folder inside the picked one, found or made; the picked one itself if that fails. */
async function bookDir(h, book) {
  if (state.own ?? await isOwn(h, book)) return { dir: h };
  const name = folderName(book, handleKey);
  try {
    for await (const [n, x] of h.entries()) if (x.kind === "directory" && sameName(n, name)) return { dir: x, folderName: n };
    return { dir: await h.getDirectoryHandle(name, { create: true }), folderName: name };
  } catch { return { dir: h }; }
}
function shareName() {
  return /iPhone|iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document ? "Files" : "Downloads";
}

function files(book) {
  const day = today();
  return [
    new File([wrap(book)], backupName(book, "app", DEVICE, day), { type: "application/json" }),
    new File([readable(book)], backupName(book, "read", DEVICE, day), { type: "text/plain" }),
  ];
}
async function writeFile(dir, f) {
  const h = await dir.getFileHandle(f.name, { create: true });
  const w = await h.createWritable(); await w.write(f); await w.close(); // writes over today's file
  const back = await (await h.getFile()).text();
  if (back !== (await f.text())) throw new Error("backup didn't read back the same");
}
/** The share sheet (phones), else a download. Resolves false if the writer backed out. */
export async function handOver(list, title) {
  if (navigator.canShare && navigator.canShare({ files: list })) {
    try { await navigator.share({ files: list, title }); return true; }
    catch (e) { if (e && e.name === "AbortError") return false; }
  }
  for (const f of list) download(f);
  return true;
}
export function download(f) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(f); a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

async function runBackup(book, ask) {
  const list = files(book);
  if (state.dir === "folder") {
    const root = await folder(ask);
    if (!root) throw new Error("no permission for the folder");
    const { dir, folderName: inside } = await bookDir(root, book), day = today();
    await writeFile(dir, list[0]);
    try { await writeFile(dir, list[1]); } catch {} // the reading copy is a bonus
    // Renamed today: today's pair under the old name goes, and its folder if nothing is left in it.
    const w = state.wrote;
    if (w && w.day === day && w.folder && inside && w.folder !== inside) {
      try {
        const old = await root.getDirectoryHandle(w.folder);
        for (const n of w.names) await old.removeEntry(n).catch(() => {});
        if ((await old.keys().next()).done) await root.removeEntry(w.folder);
      } catch {}
    }
    state = { ...state, folderName: inside, wrote: { day, folder: inside, names: list.map((f) => f.name) } };
  } else {
    if (!(await handOver(list, list[1].name))) throw Object.assign(new Error("cancelled"), { cancelled: true });
  }
  await update({ sig: sig(book), last: { at: new Date().toISOString(), place: state.place || "" }, failed: undefined });
}

/** A tap on "Back up now" (ask = true may show the browser's permission question). */
export async function backupNow(book, ask = true) {
  if (book !== undefined) latest = book;
  if (timer) { clearTimeout(timer); timer = null; }
  const run = async () => {
    try { dirty = false; await runBackup(latest, ask); }
    catch (e) {
      dirty = true;
      if (!e.cancelled) await update({ failed: new Date().toISOString() });
      throw e;
    }
  };
  running = (running || Promise.resolve()).then(run, run);
  await running;
  return state;
}
const sinceLast = () => (state.last ? Date.now() - Date.parse(state.last.at) : Infinity);
function schedule(delay) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (!dirty || state.dir !== "folder") return;
    const wait = MIN_GAP - sinceLast();
    if (wait > 0) return schedule(wait);
    backupNow(undefined, false).catch(() => schedule(MIN_GAP));
  }, delay);
}
/** Every save comes through here. Only folder backups can run by themselves. */
export function bookChanged(book) {
  latest = book; dirty = !unchanged(book);
  if (!dirty) { if (timer) { clearTimeout(timer); timer = null; } return; }
  if (state.dir === "folder") schedule(AUTO_DELAY);
}
export function leaving() { if (dirty && state.dir === "folder") backupNow(undefined, false).catch(() => {}); }
export async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (running) await running.catch(() => {});
  if (dirty && state.dir === "folder") await backupNow(undefined, false).catch(() => {});
}

/** Before a restore: a copy of the current book stays in this browser, and in the folder if there is one. */
export async function safetyCopy(book) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await Store.put("safety:" + stamp, wrap(book));
  if (state.dir === "folder") {
    try {
      const dir = await folder(true);
      if (dir) {
        await writeFile((await bookDir(dir, book)).dir, new File([wrap(book)], backupName(book, "before", DEVICE, stamp.slice(0, 16))));
        return state.place || "";
      }
    } catch {}
  }
  return "phone";
}

/** Every file in the backup folders and one level inside them (src/backup.ts). Null: no folder, or no permission. */
export async function listBackups(ids) {
  const handles = [];
  for (const k of ["default", ...ids]) {
    const h = await Store.get("dir:" + k);
    if (!h) continue;
    let same = false;
    for (const x of handles) if (await x.isSameEntry(h)) same = true;
    if (!same) handles.push(h);
  }
  const found = [], add = (n, x) => { if (parseBackupName(n)) found.push({ name: n, read: async () => (await x.getFile()).text() }); };
  let opened = 0, missed = 0;
  for (const h of handles) {
    try {
      let p = await h.queryPermission({ mode: "readwrite" });
      if (p !== "granted") p = await h.requestPermission({ mode: "readwrite" });
      if (p !== "granted") continue;
      for await (const [n, x] of h.entries()) {
        if (x.kind === "file") { add(n, x); continue; }
        try { for await (const [m, y] of x.entries()) if (y.kind === "file") add(m, y); } catch { missed++; }
      }
      opened++;
    } catch { missed++; }
  }
  return opened ? { found, missed } : null;
}
/** The main folder, picked from the shelf (no book is open). */
export async function pickDefault() {
  if (!canFolder) return null;
  let h; try { h = await window.showDirectoryPicker({ id: "moonbook", mode: "readwrite" }); } catch { return null; }
  await Store.put("dir:default", h);
  return { dir: "folder", place: h.name };
}
/** Before another version takes a book's place: the one here stays in this browser. Throws if it can't. */
export async function keepBefore(book, id) {
  const key = "safety:" + id + ":" + Date.now();
  await Store.put(key, wrap(book));
  if (!(await Store.get(key))) throw new Error("safety copy didn't save");
}
export const deviceName = DEVICE;
/** Several backup files picked by hand, for browsers without folders. */
export function pickFiles(doc) {
  return new Promise((res) => {
    const i = doc.createElement("input");
    i.type = "file"; i.multiple = true; i.style.display = "none";
    i.onchange = () => { const l = [...(i.files || [])]; i.remove(); res(l.length ? l.map((f) => ({ name: f.name, read: () => f.text() })) : null); };
    i.addEventListener("cancel", () => { i.remove(); res(null); });
    doc.body.appendChild(i); i.click();
  });
}

/** The browser's file picker, opened inside the page the tap came from. Text, or null. */
export function pickFile(doc) {
  return new Promise((res, rej) => {
    const i = doc.createElement("input");
    i.type = "file"; i.style.display = "none";
    i.onchange = () => {
      const f = i.files && i.files[0]; i.remove();
      if (!f) return res(null);
      if (f.size > 50 * 1024 * 1024) return rej(new Error("too big"));
      f.text().then(res, rej);
    };
    i.addEventListener("cancel", () => { i.remove(); res(null); });
    doc.body.appendChild(i); i.click();
  });
}
