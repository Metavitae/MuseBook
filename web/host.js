// Moonbook on the web: the same writing page as the phone app, with the browser
// standing in for the phone. This file is the web twin of App.tsx: it keeps the
// bookshelf, opens each book as its own page (an iframe, like the app's WebViews),
// and answers the page's calls (save, backups, files, the Moon) the same way.
import { WEB_HTML } from "./page.js";
import { bridgeScript } from "./bridge.js";
import { summary } from "./bookText.js";
import * as Store from "./store.js";
import * as Backup from "./backup.js";
import * as Moon from "./moon.js";
import * as Versions from "./versions.js";

const WHITE = "#f2f4f4";
const newId = () => "b" + Date.now().toString(36);
let lib = { books: [] }, prefs = {}, openId = null, seq = 0;
const pages = []; // { key, id, frame }

const loadBook = (id) => Store.get("book:" + id).then((b) => b ?? null);
const saveLibrary = () => Store.queue(() => Store.put("library", lib));
const savePrefs = () => Store.put("prefs", prefs);

async function boot() {
  prefs = (await Store.get("prefs")) || {};
  lib = (await Store.get("library")) || { books: [], datesFixed: true };
  Store.keep();
  await Moon.init();
  if (lib.books.length) showPage(null, null);
  else await openBook(addBook());
  Moon.onStatus((s) => pages.forEach((p) => run(`window.__mb.status(${JSON.stringify(s)})`, p)));
  // Leaving the tab (or closing it): back up if the book changed and a folder allows it.
  document.addEventListener("visibilitychange", () => { if (document.hidden && openId) Backup.leaving(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

function addBook() {
  const id = newId();
  lib.books.push({ id, title: "", author: "", words: 0, updated: new Date().toISOString() });
  return id;
}

async function openBook(id) {
  const book = await loadBook(id);
  const own = lib.books.find((b) => b.id === id)?.backup;
  const folder = prefs.backupFolder;
  Backup.init(own?.dir || !folder ? own : { ...own, dir: folder.dir, place: folder.place }, book, id, async (b) => {
    const e = lib.books.find((x) => x.id === id);
    if (e) e.backup = b;
    await saveLibrary();
  }, (b) => run(`window.__mb.backup(${JSON.stringify(b)})`));
  lib.last = id;
  await saveLibrary();
  openId = id;
  showPage(id, book);
}

async function showShelf() {
  await Store.saved();
  await Backup.flush();
  openId = null;
  showPage(null, null);
}

function shelfData() {
  const last = lib.books.find((b) => b.id === lib.last);
  return {
    books: [...lib.books].sort((a, b) => b.updated.localeCompare(a.updated)).map(({ backup, ...b }) => ({ ...b, unsafe: Backup.failing(backup), backedUp: backup?.last?.at })),
    mood: last?.mood, lang: last?.lang,
  };
}

/** A new page (book or shelf) loads behind the one on screen and takes over once it has drawn itself. */
function showPage(id, book) {
  const key = (id ?? "shelf") + ":" + ++seq;
  const injected = bridgeScript(book, Moon.getStatus(), !!prefs.firstRunSeen, Backup.getState(), false,
    id, id ? null : shelfData(), seq > 1, null);
  const link = "window.ReactNativeWebView={postMessage:function(s){parent.__mbHost(" + JSON.stringify(key) + ",s);}};";
  const safe = (link + injected).replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  const frame = document.createElement("iframe");
  frame.title = "Moonbook";
  frame.setAttribute("allow", "clipboard-write; web-share");
  frame.srcdoc = WEB_HTML.replace("<head>", () => "<head><script>(function(){\n" + safe + "\n})();</script>");
  frame.className = "page behind";
  const p = { key, id, frame };
  pages.push(p);
  document.getElementById("pages").appendChild(frame);
  setTimeout(() => pageReady(key), 6000);
}
function pageReady(key) {
  const i = pages.findIndex((p) => p.key === key);
  if (i < 0) return;
  pages[i].frame.classList.remove("behind");
  pages.splice(0, i).forEach((p) => p.frame.remove());
}
function run(js, p) {
  p = p ?? pages[pages.length - 1];
  try { p && p.frame.contentWindow && p.frame.contentWindow.eval(js); } catch {}
}
function theme(bg) {
  document.querySelector('meta[name="theme-color"]').content = bg;
  document.body.style.background = bg;
}

// Every call from a page arrives here, the same calls the phone app answers in App.tsx.
window.__mbHost = function (key, raw) {
  const p = pages.find((x) => x.key === key);
  if (!p) return;
  let msg; try { msg = JSON.parse(raw); } catch { return; }
  const { id, m, a = [] } = msg;
  const reply = (ok, v) => run(`window.__mb.reply(${id}, ${ok}, ${JSON.stringify(v ?? null)})`, p);
  if (m === "noBridge") return;
  handle(p, id, m, a).then((v) => { if (v !== NO_REPLY) reply(true, v); }, (e) => reply(false, String(e?.message ?? e)));
};
let others = []; // what "Find my other versions" last found
async function versionList(found, missed) {
  const { versions, unread } = await Versions.readVersions(found), locals = [];
  others = versions;
  for (const b of lib.books) { const book = await loadBook(b.id); if (book) locals.push({ id: b.id, book }); }
  return { folder: true, books: Versions.listBooks(versions, locals, Backup.deviceName), unread: unread + missed };
}
/** The day of the last writing, for the shelf (src/storage.ts lastWrite). */
const wroteOn = (b) => /^\d{4}-\d{2}-\d{2}$/.test(b?.stats?.lastWrite || "") ? new Date(b.stats.lastWrite + "T12:00:00").toISOString() : new Date().toISOString();
/** The web twin of App.tsx useVersion. */
async function useVersion(n, how, bookId) {
  const v = others[n];
  if (!v) throw new Error("not found");
  await Store.saved();
  if (how === "replace") {
    const e = lib.books.find((b) => b.id === bookId), mine = e && await loadBook(e.id);
    if (!mine) throw new Error("not found");
    await Backup.keepBefore(mine, e.id);
    const book = Versions.bringHere(v.book, mine);
    await Store.queue(() => Store.put("book:" + e.id, book));
    Object.assign(e, summary(book), { updated: wroteOn(book) });
  } else {
    const book = how === "both" ? Versions.besideIt(v.book, v.device, lib.books.map((b) => b.title)) : Versions.bringHere(v.book);
    let id = newId();
    while (lib.books.some((b) => b.id === id)) id += "x";
    await Store.queue(() => Store.put("book:" + id, book));
    lib.books.push({ id, ...summary(book), updated: wroteOn(book) });
  }
  await saveLibrary();
}
const NO_REPLY = Symbol("later");
const fileStore = new Map(); // made files, kept until shared or saved

async function handle(p, id, m, a) {
  switch (m) {
    case "save": {
      const bookId = openId;
      if (!bookId) return null;
      await Store.queue(() => Store.put("book:" + bookId, a[0]));
      Backup.bookChanged(a[0]);
      const e = lib.books.find((b) => b.id === bookId);
      if (e) {
        const s = summary(a[0]);
        const same = s.words === e.words && s.title === e.title && s.author === e.author;
        Object.assign(e, same ? { ...s, updated: e.updated } : s);
        saveLibrary();
      }
      return null;
    }
    case "shelfOpen": setTimeout(() => openBook(String(a[0]))); return null;
    case "shelfNew": setTimeout(() => openBook(addBook())); return null;
    case "shelfShow": setTimeout(() => showShelf()); return null;
    case "shelfRemove": {
      const gone = lib.books.find((b) => b.id === String(a[0]));
      if (gone) {
        // Taking a book off the shelf keeps it in this browser's safety copies; nothing is erased.
        const data = await loadBook(gone.id);
        if (data) await Store.put("removed:" + gone.id + ":" + Date.now(), data);
        await Store.del("book:" + gone.id);
        lib.books = lib.books.filter((b) => b !== gone);
        if (lib.last === gone.id) lib.last = lib.books[0]?.id;
        await saveLibrary();
      }
      return shelfData().books;
    }
    case "backupChoose": {
      const ok = await Backup.chooseFolder();
      const s = Backup.getState();
      if (ok && s.dir) { prefs.backupFolder = { dir: s.dir, place: s.place ?? "" }; savePrefs(); }
      return ok;
    }
    case "backupDefault": {
      const f = await Backup.pickDefault();
      if (f) { prefs.backupFolder = f; await savePrefs(); }
      return f ? f.place : null;
    }
    case "versions": {
      const r = Backup.canFolder ? await Backup.listBackups(lib.books.map((b) => b.id)) : null;
      return r ? versionList(r.found, r.missed) : { folder: false, pick: true, canFolder: Backup.canFolder };
    }
    case "versionsPick": {
      const l = await Backup.pickFiles(p.frame.contentDocument);
      return l ? versionList(l, l.filter((f) => !Versions.parseBackupName(f.name)).length) : null;
    }
    case "versionCompare": {
      const v = others[a[0]], mine = await loadBook(String(a[1]));
      if (!v || !mine) throw new Error("not found");
      return { ...Versions.compareBooks(mine, v.book), kind: (v.book.contract || {}).kind };
    }
    case "versionUse": await useVersion(a[0], a[1], a[2]); return shelfData().books;
    case "backupNow": return Backup.backupNow(a[0]);
    case "backupSame": return Backup.unchanged(a[0]);
    case "backupAuto": return null;
    case "backupSafety": return Backup.safetyCopy(a[0]);
    case "backupPick": return Backup.pickFile(p.frame.contentDocument);
    case "introWait": return null; // the web page plays the opening itself
    case "openDrive": return null;
    case "share": { // the page's own "send a copy" (a backup file)
      const o = a[0];
      await Backup.handOver([new File([o.data], o.filename, { type: o.filename.endsWith(".json") ? "application/json" : "text/markdown" })], o.filename);
      return null;
    }
    case "fileMake": {
      const o = a[0];
      const body = o.base64 != null ? Uint8Array.from(atob(o.base64), (c) => c.charCodeAt(0)) : (o.text ?? "");
      const uri = "mbfile:" + id;
      fileStore.set(uri, new File([body], o.filename.replace(/[\\/:*?"<>|\n\r]+/g, "-").slice(0, 120), { type: o.mime }));
      return { uri, filename: fileStore.get(uri).name, mime: o.mime };
    }
    case "filePdf": {
      // The browser's own printing makes the PDF: "Save as PDF" in the print screen.
      printHtml(a[0].html);
      return { uri: "printed", filename: a[0].filename, mime: "application/pdf", printed: true };
    }
    case "fileShare":
    case "fileSave": {
      const f = fileStore.get(a[0]?.uri);
      if (!f) return m === "fileSave" ? false : null; // a PDF went to the print screen already
      if (m === "fileShare") await Backup.handOver([f], f.name); else Backup.download(f);
      return m === "fileSave" ? "Downloads" : null;
    }
    case "museDownload": return null;
    case "musePause": return null;
    case "museDelete": return null;
    case "museOnline": Moon.setOn(!!a[0]); return null;
    case "firstRunSeen": prefs.firstRunSeen = true; await savePrefs(); return null;
    case "theme": theme(String(a[0]) || "#f6f2e9"); pageReady(p.key); return null;
    case "museAsk":
    case "museEditor":
    case "museDeep": {
      return Moon.ask(m === "museAsk" ? "ask" : m === "museEditor" ? "editor" : "deep", String(a[0]), (t) => run(`window.__mb.stream(${id}, ${JSON.stringify(t)})`, p));
    }
    case "testerClaim": case "testerReports": case "testerFeedback": case "testerError": return null;
    default: throw new Error("unknown call " + m);
  }
}

function printHtml(html) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  f.srcdoc = html;
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch {} setTimeout(() => f.remove(), 60_000); };
  document.body.appendChild(f);
}

boot();
