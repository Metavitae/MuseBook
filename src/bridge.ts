// Runs inside the WebView before the page loads. It gives the prototype the
// same `window.claude.use(...)` API it had as an artifact, backed by the phone:
// db → a file on this phone, downloads → the share sheet, sample → Muse.
import type { MuseStatus } from "./muse";
import type { BackupState } from "./backup";

export function bridgeScript(book: any, status: MuseStatus, firstRunSeen: boolean, backup: BackupState, hasDrive: boolean,
  bookId: string | null, shelf: object | null, quick: boolean, tester: object | null) {
  return `(function(){
  // After the first page the opening has already played: no title card while a book loads.
  ${quick ? 'document.documentElement.classList.add("mb-quick");' : ""}
  var pending = {}, streams = {}, seq = 0, listeners = [];
  var status = ${JSON.stringify(status)};
  var book = ${JSON.stringify(book ?? null)};
  var backup = ${JSON.stringify(backup)}, backupListeners = [];
  function call(m, a, onStream){
    return new Promise(function(res, rej){
      var id = ++seq; pending[id] = {res: res, rej: rej};
      if (onStream) streams[id] = onStream;
      window.ReactNativeWebView.postMessage(JSON.stringify({id: id, m: m, a: a || []}));
    });
  }
  window.__mb = {
    reply: function(id, ok, v){ var p = pending[id]; delete pending[id]; delete streams[id]; if (p) ok ? p.res(v) : p.rej(new Error(v)); },
    stream: function(id, text){ var s = streams[id]; if (s) s(text); },
    status: function(s){ status = s; listeners.forEach(function(f){ try { f(s); } catch (e) {} }); },
    backup: function(b){ backup = b; backupListeners.forEach(function(f){ try { f(b); } catch (e) {} }); }
  };
  // Backups to a folder the writer picks (phone or their own Drive). See src/backup.ts.
  window.MuseBackup = {
    get state(){ return backup; },
    onState: function(f){ backupListeners.push(f); f(backup); },
    choose: function(){ return call("backupChoose"); },
    now: function(d){ return call("backupNow", [d]); },
    same: function(d){ return call("backupSame", [d]); }, // nothing changed since the last backup?
    setAuto: function(on){ return call("backupAuto", [!!on]); },
    safetyCopy: function(d){ return call("backupSafety", [d]); },
    pick: function(){ return call("backupPick"); }
  };
  // Files made from the book (Word, eBook, PDF, text). See src/files.ts.
  window.MuseFiles = {
    make: function(o){ return call("fileMake", [o]); },
    pdf: function(o){ return call("filePdf", [o]); },
    share: function(f){ return call("fileShare", [f]); },
    save: function(f){ return call("fileSave", [f]); }
  };
  window.MuseNative = {
    firstRunSeen: ${firstRunSeen ? "true" : "false"},
    bootUi: (book && book.ui) || {}, // sound and Calm, so the opening can start before the page has the book
    hasDrive: ${hasDrive ? "true" : "false"},
    nativeIntro: true, // the app plays the opening itself (src/Intro.tsx)
    // The bookshelf: each book is its own page. bookId names the open book; shelf is
    // set (and bookId null) when the page is the shelf itself.
    bookId: ${JSON.stringify(bookId)},
    shelf: ${JSON.stringify(shelf)},
    openBook: function(id){ return call("shelfOpen", [id]); },
    newBook: function(){ return call("shelfNew"); },
    toShelf: function(){ return call("shelfShow"); },
    removeBook: function(id){ return call("shelfRemove", [id]); },
    // "Find my other versions": the backup folder's books from other devices. See src/versions.ts.
    versions: function(){ return call("versions"); },
    versionsPick: function(){ return call("versionsPick"); },
    versionCompare: function(n, id){ return call("versionCompare", [n, id]); },
    versionUse: function(n, how, id){ return call("versionUse", [n, how, id || null]); },
    introWait: function(){ return call("introWait"); },
    openDrive: function(){ return call("openDrive"); },
    get status(){ return status; },
    onStatus: function(f){ listeners.push(f); f(status); },
    download: function(){ return call("museDownload"); },
    setOnline: function(on){ return call("museOnline", [!!on]); }, // the online Moon, on or off
    pause: function(){ return call("musePause"); },
    remove: function(){ return call("museDelete"); },
    markFirstRunSeen: function(){ this.firstRunSeen = true; return call("firstRunSeen"); },
    theme: function(bg, dark){ return call("theme", [bg, !!dark]); },
    // Moonbook Test only (null in Moonbook): invite code, reports choice, "Tell us what you think". See src/tester.ts.
    tester: ${JSON.stringify(tester)},
    testerClaim: function(code){ return call("testerClaim", [code]); },
    backupFolder: function(){ return call("backupDefault"); },
    testerReports: function(on){ return call("testerReports", [!!on]); },
    testerFeedback: function(note){ return call("testerFeedback", [note]); },
    testerError: function(msg){ return call("testerError", [msg]); }
  };
  var doc = {
    get: function(){ return Promise.resolve({data: book}); },
    set: function(d){ book = d; return call("save", [d]); },
    onSnapshot: function(){ return function(){}; }
  };
  window.claude = { use: function(name){
    if (name === "user") return Promise.resolve({ id: function(){ return Promise.resolve("this-phone"); } });
    if (name === "db") return Promise.resolve({ collection: function(){ return { doc: function(){ return doc; } }; } });
    if (name === "downloads") return Promise.resolve({ save: function(o){ return call("share", [o]); } });
    if (name === "sample") return Promise.resolve(function(prompt, opts){
      opts = opts || {};
      var s = status.state;
      if (!status.on && s !== "ready" && s !== "loading" && s !== "loaded") return Promise.resolve({text: "", lite: true});
      return call(opts.kind === "editor" ? "museEditor" : opts.kind === "deep" ? "museDeep" : "museAsk", [prompt], function(t){ if (opts.onText) opts.onText({text: t}); })
        .then(function(t){ return t ? {text: t} : {text: "", lite: true}; });
    });
    return Promise.resolve(null);
  }};
})(); true;`;
}
