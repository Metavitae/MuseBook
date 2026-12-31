import { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { View, AppState, StyleSheet, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { WWW_HTML } from "./src/www.generated";
import { bridgeScript } from "./src/bridge";
import * as Muse from "./src/muse";
import * as Backup from "./src/backup";
import * as Files from "./src/files";
import * as Versions from "./src/versions";
import * as Tester from "./src/tester";
import * as IntentLauncher from "expo-intent-launcher";
import { Intro } from "./src/Intro";
import {
  loadBook, saveBook, saved, loadLibrary, saveLibrary, removeBook, newId, summary, lastWrite,
  loadPrefs, savePrefs, shareFile, type Prefs, type Library,
} from "./src/storage";

const DRIVE_APP = "com.google.android.apps.docs";
// The opening video starts on this near-white, so the moment before the page is up matches it.
const INTRO_WHITE = "#f2f4f4";

interface Boot {
  hasDrive: boolean;
  prefs: Prefs;
  status: Muse.MuseStatus;
}
// A page: one open book, or the bookshelf (id null). A new page loads behind the
// one on screen and takes its place once it has drawn itself (it reports its colors),
// so opening a book never flashes an empty page.
interface Page {
  key: string;
  id: string | null;
  source: { html: string; baseUrl: string };
}

export default function App() {
  // The phone's own text size (Settings > Display), up to 150%: beyond that the buttons no longer fit.
  const textZoom = Math.round(Math.min(1.5, Math.max(0.85, useWindowDimensions().fontScale)) * 100);
  const [boot, setBoot] = useState<Boot | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const pageSeq = useRef(0);
  const lib = useRef<Library>({ books: [] });
  const openId = useRef<string | null>(null);
  // The opening plays as soon as the writer's sound and Calm settings are read;
  // the page waits for it (introWait) before its own opening sound.
  const [intro, setIntro] = useState<{ sound: boolean; calm: boolean } | null>(null);
  const introOver = useRef(false);
  const introWaiting = useRef<{ id: number; key: string }[]>([]);
  const webs = useRef<Record<string, WebView | null>>({});
  const hasDrive = useRef(false);
  const prefs = useRef<Prefs>({});
  // The page reports its atmosphere so the bars around it match.
  const [theme, setTheme] = useState({ bg: INTRO_WHITE, dark: false });

  useEffect(() => {
    (async () => {
      const p = await loadPrefs();
      prefs.current = p;
      // The opening starts on the small prefs file alone (sound and Calm of the last book),
      // before the shelf or any book is read.
      if (p.introUi) setIntro(p.introUi);
      lib.current = await loadLibrary(p.backup);
      if (!p.introUi) {
        const lastId = lib.current.last ?? lib.current.books[0]?.id;
        const last = lastId ? await loadBook(lastId) : null;
        setIntro(introUi(last));
      }
      await Muse.init(!!p.moonOnline);
      await Tester.init();
      hasDrive.current = await IntentLauncher.getApplicationIconAsync(DRIVE_APP).then(() => true, () => false);
      setBoot({ prefs: p, status: Muse.getStatus(), hasDrive: hasDrive.current });
      // Every open starts at the bookshelf; with no books yet, straight into a new one.
      if (lib.current.books.length) showPage(null, null);
      else await openBook(addBook());
    })();
  }, []);

  function introUi(book: unknown) {
    const ui = (book as { ui?: { sound?: boolean; calm?: boolean } } | null)?.ui ?? {};
    return { sound: ui.sound !== false, calm: !!ui.calm };
  }

  /** Loads a page for this book (or the shelf) behind the one on screen. */
  function showPage(id: string | null, book: object | null) {
    freshTries.current = 0;
    const key = (id ?? "shelf") + ":" + ++pageSeq.current;
    const injected = bridgeScript(book, Muse.getStatus(), !!prefs.current.moonOnlineSeen, Backup.getState(), hasDrive.current,
      id, id ? null : shelfData(), pageSeq.current > 1, testerInfo());
    setPages((ps) => [...ps, { key, id, source: pageSource(injected) }]);
    // If a page never reports in, show it anyway.
    setTimeout(() => pageReady(key), 6000);
  }
  /** The page with the link to the phone written into it as its first script. Handing it in
   *  from outside (injectedJavaScriptBeforeContentLoaded) runs only once Android says the page
   *  has started, and on the 8T the page's own scripts often ran first: no Moon, no saving to
   *  the book's file. Made once per page, so the WebView never sees a new source and reloads. */
  function pageSource(injected: string) {
    const safe = injected.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
    const html = WWW_HTML.replace("<head>", () => "<head><script>(function(){\n" + safe + "\n})();</script>");
    return { html, baseUrl: "https://musebook.local/" };
  }
  /** A page started without the link to the phone: put a new page in its place (a few tries). */
  const freshTries = useRef(0);
  function freshPage(key: string) {
    if (++freshTries.current > 3) return run("window.__mbGiveUp && window.__mbGiveUp()", key);
    const next = key.split(":")[0] + ":" + ++pageSeq.current;
    delete webs.current[key];
    setPages((ps) => ps.map((p) => (p.key === key ? { ...p, key: next } : p)));
    setTimeout(() => pageReady(next), 6000);
  }
  /** The newest page has drawn itself: it takes over the screen and the older ones close. */
  function pageReady(key: string) {
    setPages((ps) => {
      const i = ps.findIndex((p) => p.key === key);
      if (i <= 0) return ps;
      for (const p of ps.slice(0, i)) delete webs.current[p.key];
      return ps.slice(i);
    });
  }

  /** A new, empty book on the shelf. Its file is written on its first save. */
  function addBook() {
    const id = newId();
    lib.current.books.push({ id, title: "", author: "", words: 0, updated: new Date().toISOString() });
    return id;
  }

  async function openBook(id: string) {
    const book = await loadBook(id);
    const own = lib.current.books.find((b) => b.id === id)?.backup;
    const folder = prefs.current.backupFolder;
    Backup.init(own?.dir || !folder ? own : { ...own, dir: folder.dir, root: folder.dir, place: folder.place }, book, id, async (b) => {
      const entry = lib.current.books.find((x) => x.id === id);
      if (entry) entry.backup = b;
      await saveLibrary(lib.current);
    }, (b) => run(`window.__mb.backup(${JSON.stringify(b)})`));
    lib.current.last = id;
    await saveLibrary(lib.current);
    const ui = introUi(book);
    if (ui.sound !== prefs.current.introUi?.sound || ui.calm !== prefs.current.introUi?.calm) {
      prefs.current = { ...prefs.current, introUi: ui };
      savePrefs(prefs.current);
    }
    openId.current = id;
    showPage(id, book);
  }

  const others = useRef<Versions.Version[]>([]); // what "Find my other versions" last found
  async function localBooks() {
    const out: Versions.Local[] = [];
    for (const b of lib.current.books) { const book = await loadBook(b.id); if (book) out.push({ id: b.id, book }); }
    return out;
  }
  /** Another device's version: "replace" the one here (kept first), or a new book: "both" beside it, "add" when it isn't here. */
  async function useVersion(n: number, how: string, bookId: string | null) {
    const v = others.current[n];
    if (!v) throw new Error("not found");
    await saved();
    if (how === "replace") {
      const entry = lib.current.books.find((b) => b.id === bookId), mine = bookId && (await loadBook(bookId));
      if (!entry || !mine) throw new Error("not found");
      await Backup.keepBefore(mine, entry.id, entry.backup, prefs.current.backupFolder?.dir);
      const book = Versions.bringHere(v.book, mine);
      await saveBook(entry.id, book);
      if (JSON.stringify(await loadBook(entry.id)) !== JSON.stringify(book)) { await saveBook(entry.id, mine); throw new Error("book didn't save"); }
      Object.assign(entry, summary(book), { updated: lastWrite(book) ?? new Date().toISOString() });
    } else {
      const book = how === "both" ? Versions.besideIt(v.book, v.device, lib.current.books.map((b) => b.title)) : Versions.bringHere(v.book);
      let newOne = newId();
      while (lib.current.books.some((b) => b.id === newOne)) newOne += "x";
      await saveBook(newOne, book);
      if (JSON.stringify(await loadBook(newOne)) !== JSON.stringify(book)) throw new Error("book didn't save");
      lib.current.books.push({ id: newOne, ...summary(book), updated: lastWrite(book) ?? new Date().toISOString() });
    }
    await saveLibrary(lib.current);
  }

  /** Moonbook Test's state for the page, and whether the backup folder is picked (null in Moonbook). */
  function testerInfo() {
    const t = Tester.pageInfo();
    return t && { ...t, folder: !!prefs.current.backupFolder || !!(openId.current && Backup.getState().dir) };
  }

  function rememberFolder(f: { dir: string; place: string }) {
    prefs.current = { ...prefs.current, backupFolder: f };
    savePrefs(prefs.current);
  }

  /** Back to the bookshelf: everything written is on disk and backed up first. */
  async function showShelf() {
    await saved();
    await Backup.flush();
    openId.current = null;
    showPage(null, null);
  }

  /** What the page needs to draw the shelf (no backup details). */
  function shelfData() {
    const last = lib.current.books.find((b) => b.id === lib.current.last);
    return {
      books: [...lib.current.books]
        .sort((a, b) => b.updated.localeCompare(a.updated))
        .map(({ backup, ...b }) => ({ ...b, unsafe: Backup.failing(backup), backedUp: backup?.last?.at })),
      mood: last?.mood,
      lang: last?.lang,
    };
  }

  useEffect(() => {
    if (!boot) return;
    const off = Muse.onStatus((s) => Object.keys(webs.current).forEach((k) => run(`window.__mb.status(${JSON.stringify(s)})`, k)));
    // Warm Muse up shortly after start so the first request answers quickly.
    // The online Moon needs no warming up; the downloaded one then wakes only if it has to step in.
    const warm = setTimeout(() => { if (!Muse.getStatus().on) Muse.load(); }, 4000);
    // Moonbook Test: the daily report, once the Moon has had its chance to wake.
    const daily = setTimeout(() => Tester.maybeDaily(lib.current, Muse.getStatus()), 30000);
    return () => {
      off();
      clearTimeout(warm);
      clearTimeout(daily);
    };
  }, [boot]);

  // A download can't continue in the background; pause cleanly so it resumes.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background" && Muse.getStatus().state === "downloading") Muse.pause();
      if (s === "background" && openId.current) Backup.leaving();
      Tester.shown(s === "active");
      if (s === "background") Tester.maybeDaily(lib.current, Muse.getStatus());
    });
    return () => sub.remove();
  }, []);

  /** Runs in a page: the one named, else the newest (the open book or the shelf). */
  function run(js: string, key?: string) {
    const k = key ?? Object.keys(webs.current).pop();
    if (k) webs.current[k]?.injectJavaScript(js + "; true;");
  }

  function introEnded() {
    introOver.current = true;
    introWaiting.current.splice(0).forEach((w) => run(`window.__mb.reply(${w.id}, true, null)`, w.key));
  }

  async function onMessage(e: WebViewMessageEvent, key: string) {
    const reply = (id: number, ok: boolean, v: unknown) =>
      run(`window.__mb.reply(${id}, ${ok}, ${JSON.stringify(v ?? null)})`, key);
    let msg: { id: number; m: string; a: unknown[] };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    const { id, m, a } = msg;
    if (m === "noBridge") return freshPage(key);
    try {
      switch (m) {
        case "save": {
          const bookId = openId.current;
          if (!bookId) return reply(id, true, null); // the shelf has no book to save
          await saveBook(bookId, a[0]);
          Backup.bookChanged(a[0]);
          const entry = lib.current.books.find((b) => b.id === bookId);
          if (entry) {
            const s = summary(a[0]);
            // "Last written" moves only when the writing or the name changed, not on opening a screen.
            const same = s.words === entry.words && s.title === entry.title && s.author === entry.author;
            Object.assign(entry, same ? { ...s, updated: entry.updated } : s);
            saveLibrary(lib.current);
          }
          return reply(id, true, null);
        }
        case "shelfOpen":
          reply(id, true, null);
          return openBook(String(a[0]));
        case "shelfNew":
          reply(id, true, null);
          return openBook(addBook());
        case "shelfShow":
          reply(id, true, null);
          return showShelf();
        case "shelfRemove": {
          const gone = lib.current.books.find((b) => b.id === String(a[0]));
          if (gone) {
            await removeBook(gone.id, gone.title);
            lib.current.books = lib.current.books.filter((b) => b !== gone);
            if (lib.current.last === gone.id) lib.current.last = lib.current.books[0]?.id;
            await saveLibrary(lib.current);
          }
          return reply(id, true, shelfData().books);
        }
        case "versions": {
          const b = lib.current.books;
          const roots = [prefs.current.backupFolder?.dir, ...b.map((x) => x.backup?.root ?? x.backup?.dir)].filter((x): x is string => !!x);
          if (!roots.length) return reply(id, true, { folder: false });
          const { found, missed } = await Backup.listBackups([...new Set(roots)]);
          const { versions, unread } = await Versions.readVersions(found);
          others.current = versions;
          return reply(id, true, { folder: true, books: Versions.listBooks(versions, await localBooks(), Backup.deviceName), unread: unread + missed });
        }
        case "versionsPick":
          return reply(id, true, null); // the phone app looks in the folder
        case "versionCompare": {
          const v = others.current[Number(a[0])], mine = await loadBook(String(a[1]));
          if (!v || !mine) throw new Error("not found");
          return reply(id, true, { ...Versions.compareBooks(mine, v.book), kind: (v.book.contract ?? {}).kind });
        }
        case "versionUse": {
          await useVersion(Number(a[0]), String(a[1]), a[2] ? String(a[2]) : null);
          return reply(id, true, shelfData().books);
        }
        case "backupChoose": {
          const ok = await Backup.chooseFolder();
          const s = Backup.getState();
          if (ok && s.root) rememberFolder({ dir: s.root, place: s.place ?? "" }); // new books get their own folder in it
          return reply(id, true, ok);
        }
        case "backupDefault": {
          // Moonbook Test's first open: one folder for every book's backups.
          const f = await Backup.pickDefault();
          if (f) {
            rememberFolder(f);
            if (openId.current) await Backup.useFolder(f);
          }
          return reply(id, true, f ? f.place : null);
        }
        case "backupNow":
          return reply(id, true, await Backup.backupNow(a[0]));
        case "backupSame":
          return reply(id, true, Backup.unchanged(a[0]));
        case "backupAuto":
          await Backup.setAuto(!!a[0]);
          return reply(id, true, null);
        case "backupSafety":
          return reply(id, true, await Backup.safetyCopy(a[0]));
        case "introWait":
          if (introOver.current) return reply(id, true, null);
          introWaiting.current.push({ id, key });
          return;
        case "openDrive":
          // Opening the Drive app refreshes the list Android's file picker shows.
          IntentLauncher.openApplication(DRIVE_APP);
          return reply(id, true, null);
        case "backupPick":
          return reply(id, true, await Backup.pickBackupFile());
        case "share": {
          const o = a[0] as { filename: string; data: string };
          await shareFile(o.filename, o.data);
          return reply(id, true, null);
        }
        case "fileMake":
          return reply(id, true, await Files.make(a[0] as Parameters<typeof Files.make>[0]));
        case "filePdf":
          return reply(id, true, await Files.pdf(a[0] as { filename: string; html: string }));
        case "fileShare":
          await Files.share(a[0] as Files.FileOut);
          return reply(id, true, null);
        case "fileSave":
          return reply(id, true, await Files.saveToFolder(a[0] as Files.FileOut));
        case "museDownload":
          reply(id, true, null);
          return Muse.download();
        case "museOnline":
          Muse.setOn(!!a[0]);
          prefs.current = { ...prefs.current, moonOnline: !!a[0] };
          await savePrefs(prefs.current);
          return reply(id, true, null);
        case "musePause":
          await Muse.pause();
          return reply(id, true, null);
        case "museDelete":
          await Muse.remove();
          return reply(id, true, null);
        case "firstRunSeen":
          prefs.current = { ...prefs.current, firstRunSeen: true, moonOnlineSeen: true };
          await savePrefs(prefs.current);
          return reply(id, true, null);
        case "theme":
          setTheme({ bg: String(a[0]) || "#f6f2e9", dark: !!a[1] });
          pageReady(key); // the page reports its colors once it has drawn itself
          return reply(id, true, null);
        case "museAsk":
        case "museEditor":
        case "museDeep": {
          const kind = m === "museAsk" ? "ask" : m === "museEditor" ? "editor" : "deep";
          const t0 = Date.now();
          const text = await Muse.answer(kind, String(a[0]), (t) => run(`window.__mb.stream(${id}, ${JSON.stringify(t)})`, key));
          Tester.moonAnswered((Date.now() - t0) / 1000, !!text, kind !== "ask");
          return reply(id, true, text);
        }
        case "testerClaim":
          return reply(id, true, await Tester.claim(String(a[0] ?? "")));
        case "testerReports":
          await Tester.setReports(!!a[0]);
          // The first report goes as soon as the tester says yes, so the Circle sees the phone.
          if (a[0]) Tester.maybeDaily(lib.current, Muse.getStatus());
          return reply(id, true, Tester.pageInfo());
        case "testerFeedback":
          return reply(id, true, await Tester.send("feedback", String(a[0] ?? ""), lib.current, Muse.getStatus()));
        case "testerError":
          Tester.error("page", String(a[0] ?? ""));
          return reply(id, true, null);
        default:
          return reply(id, false, "unknown call " + m);
      }
    } catch (err) {
      Tester.error(m, String((err as Error)?.message ?? err));
      reply(id, false, String((err as Error)?.message ?? err));
    }
  }


  const opening = intro && (
    <Intro sound={intro.sound} calm={intro.calm} onEnd={introEnded} onBars={(bg, dark) => setTheme({ bg, dark })} />
  );
  if (!boot || !pages.length) return <View style={{ flex: 1, backgroundColor: INTRO_WHITE }}>{opening}</View>;

  return (
    <View style={{ flex: 1, backgroundColor: INTRO_WHITE }}>
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={["top", "bottom"]}>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <View style={{ flex: 1 }}>
      {pages.map((p, i) => (
      <WebView
        key={p.key} // a new page for each book, so nothing from one book stays in the next
        ref={(w) => { if (w) webs.current[p.key] = w; }}
        originWhitelist={["*"]}
        source={p.source}
        onMessage={(e) => onMessage(e, p.key)}
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        textZoom={textZoom}
        overScrollMode="never"
        // The page on screen is drawn last (on top); a loading page waits underneath it.
        style={[{ backgroundColor: "transparent" }, StyleSheet.absoluteFill, { zIndex: i === 0 ? 1 : 0 }]}
      />
      ))}
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
    {opening}
    </View>
  );
}
