// Backups: an extra copy of the book in a folder the writer picks once (on the
// phone or in their own Drive). The book itself stays in books/<id>.json; this never
// replaces it. Moonbook keeps nothing anywhere else and runs no server.
//
// One pair of files per day (the writer's reading copy + the app's restore file).
// Every save that day writes over that day's pair; a new day starts a new pair
// and earlier days are never touched. Deleting and re-creating made Drive add
// "(1)" copies (the old name was still taken), so we write over the file in place.
// Automatic backups only run when the book itself changed since the last one.
import { Directory, File } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import * as Device from "expo-device";
import * as Tester from "./tester";
import { parseBackupName, type Found } from "./versions";
import { MoonbookFolder, type FolderItem } from "../modules/moonbook-folder/src";
import { sig, today, wrap, readable, backupName, deviceMark, folderName, sameName, isOwnFolder } from "./bookText";

export interface BackupState {
  dir?: string; // the folder this book's files go in (content:// uri)
  root?: string; // the main folder the writer picked: this book has its own folder inside it. Not set = dir was picked itself
  folderName?: string; // the name of the book's own folder in root, once it's there
  place?: string; // what to call it on screen
  auto?: boolean; // no longer a choice: automatic backups are always on (founder, 2026-10-29)
  last?: { at: string; place: string }; // last good backup
  failed?: string; // when the last try failed (cleared by a good one)
  files?: Record<string, string>; // "YYYY-MM-DD" → restore file written that day; "YYYY-MM-DD-read" → reading copy
  names?: Record<string, string>; // same keys as files: the name that file was given
  sig?: string; // fingerprint of the book in the last good backup
}

const SAFETY_DIR = FileSystem.documentDirectory + "safety/";
const AUTO_DELAY = 5 * 60_000; // 5 minutes without writing (founder, 2026-10-29)
const RETRY_ON_OPEN = 6_000;
const MIN_GAP = 120_000; // at most once every 2 minutes
// What the owner calls this phone ("OnePlus 8T"), else its brand and model.
const PHONE = Device.deviceName || [Device.brand, Device.modelName].filter(Boolean).join(" ") || "Android";

let state: BackupState = {};
let persist: (s: BackupState) => Promise<void> = async () => {};
let notify: (s: BackupState) => void = () => {};
let bookId = "";
let latest: unknown = null; // the book as last saved
let dirty = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;

export function init(saved: BackupState | undefined, book: unknown, id: string,
  onPersist: (s: BackupState) => Promise<void>, onChange: (s: BackupState) => void) {
  // Each book has its own backups: opening another book starts over with its state.
  if (timer) { clearTimeout(timer); timer = null; }
  dirty = false;
  state = { ...(saved ?? {}), auto: true };
  latest = book; bookId = id;
  persist = onPersist;
  notify = onChange;
  // Words from last time that never reached the backup (it failed, or the app was closed first):
  // try again now, not only after the next edit. (2026-12-21: 188 words sat unsaved for a month.)
  if (state.dir && book && (state.last || state.failed) && !unchanged(book)) { dirty = true; schedule(RETRY_ON_OPEN); }
}
/** The last try failed and nothing has worked since: the writer must be told. */
export const failing = (s: BackupState | undefined) => !!s?.failed && (!s.last || s.failed > s.last.at);
export const getState = () => state;

/** True when this book is exactly what the last backup holds. */
export const unchanged = (book: unknown) => !!state.sig && sig(book) === state.sig;

async function update(patch: Partial<BackupState>) {
  state = { ...state, ...patch };
  notify(state);
  await persist(state);
}

/** A readable name for the folder the writer picked. */
function placeName(uri: string) {
  if (uri.includes("com.google.android.apps.docs")) return "Google Drive";
  const m = decodeURIComponent(uri).match(/\/tree\/[^:]*:(.*?)\/?$/);
  return m && m[1] ? m[1] : "phone";
}

/** Opens Android's folder picker. Returns false if the writer backed out. */
export async function chooseFolder() {
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch {
    return false;
  }
  // A folder that already holds this book is its own; any other is the main one, and the book gets a folder inside.
  let own = false;
  try { own = isOwnFolder((await itemsOf(dir.uri)).map((x) => x.name), latest); } catch {}
  await update({ dir: dir.uri, root: own ? undefined : dir.uri, folderName: undefined, place: placeName(dir.uri), files: {}, names: {}, sig: undefined, failed: undefined }); // a new place gets a first backup
  return true;
}

async function writeVerified(dir: Directory, name: string, text: string, mime = "application/json") {
  const f = dir.createFile(name, mime);
  f.write(text);
  if ((await f.text()) !== text) {
    try { f.delete(); } catch {}
    throw new Error("backup didn't read back the same");
  }
  return f;
}

/** This book's folder: found or made inside the main folder. If that can't be done the
 *  main folder itself is used: a backup in the wrong place beats no backup. */
async function bookDir(book: unknown): Promise<{ dir: Directory; folderName?: string }> {
  if (!state.root) return { dir: new Directory(state.dir!) };
  const name = folderName(book, bookId);
  if (state.folderName === name && state.dir) {
    try { const d = new Directory(state.dir); if (d.exists) return { dir: d, folderName: name }; } catch {}
  }
  const root = new Directory(state.root);
  try {
    const had = (await itemsOf(root.uri)).find((x) => x.folder && sameName(x.name, name));
    return { dir: had ? new Directory(had.uri) : root.createDirectory(name), folderName: name };
  } catch {
    return { dir: root };
  }
}

/** Today's file by this name: the one we wrote earlier today, else one already in the folder.
 *  In Drive a file's uri is an id, not its name, so names come from the folder listing. */
async function findToday(dir: Directory, name: string, known?: { uri?: string; name?: string }) {
  if (known?.uri && known.name === name) {
    try { const f = new File(known.uri); if (f.exists) return f; } catch {}
  }
  try {
    const x = (await itemsOf(dir.uri)).find((i) => !i.folder && i.name === name);
    if (x) return new File(x.uri);
  } catch {}
  return null;
}
/** Write over today's file if it's there (read back to check), otherwise make it. */
async function writeOver(dir: Directory, name: string, text: string, mime: string, known?: { uri?: string; name?: string }) {
  const old = await findToday(dir, name, known);
  if (old) {
    try {
      old.write(text);
      if ((await old.text()) === text) return old;
    } catch {}
    // Some folders don't shorten a file on write: replace it instead.
    try { old.delete(); } catch {}
  }
  return writeVerified(dir, name, text, mime);
}

async function runBackup(book: unknown) {
  if (!state.dir) throw new Error("no folder");
  const was = state.dir, { dir, folderName: inside } = await bookDir(book);
  const moved = !!state.root && dir.uri !== was; // first backup in its own folder, or the book was renamed
  const day = today();
  // Two files: the one the app restores from (everything: cards, settings, looks),
  // and a clean reading copy of the book for the writer.
  // Names say who each file is for: the writer's copy to read, the app's file to restore.
  const known = (k: string) => moved ? {} : ({ uri: state.files?.[k], name: state.names?.[k] });
  const name = backupName(book, "app", PHONE, day);
  const f = await writeOver(dir, name, wrap(book), "application/json", known(day));
  const files: Record<string, string> = { [day]: f.uri }, names: Record<string, string> = { [day]: name };
  try {
    const readName = backupName(book, "read", PHONE, day);
    const r = await writeOver(dir, readName, readable(book), "text/plain", known(day + "-read"));
    files[day + "-read"] = r.uri;
    names[day + "-read"] = readName;
  } catch {} // the restore file is what matters; the reading copy is a bonus
  // Renamed book or switched language today: the morning's pair had other names. Still one pair per day.
  // Only files with this phone's name: an older one without it may be another phone's.
  for (const [k, uri] of Object.entries(state.files ?? {})) {
    if (k.startsWith(day) && files[k] && uri !== files[k] && (moved || state.names?.[k] !== names[k]) && state.names?.[k]?.includes(deviceMark(PHONE))) { try { new File(uri).delete(); } catch {} }
  }
  // A folder we made for the old name goes too, but only if nothing is left in it.
  if (moved && state.root && state.folderName && was && was !== state.root) {
    try { const old = new Directory(was); if (!(await itemsOf(was)).length) old.delete(); } catch {}
  }
  // Only today's entries are needed; older days' files stay in the folder untouched.
  await update({ dir: dir.uri, folderName: inside, files, names, sig: sig(book), last: { at: new Date().toISOString(), place: state.place || "" }, failed: undefined });
}

/** Back up now. Resolves with the new state; throws if it didn't work. */
export async function backupNow(book?: unknown) {
  if (book !== undefined) latest = book;
  if (timer) { clearTimeout(timer); timer = null; }
  const run = async () => {
    try {
      dirty = false;
      await runBackup(latest);
      Tester.backedUp(true);
    } catch (e) {
      dirty = true;
      Tester.backedUp(false);
      await update({ failed: new Date().toISOString() });
      throw e;
    }
  };
  running = (running ?? Promise.resolve()).then(run, run);
  await running;
  return state;
}

function sinceLast() {
  return state.last ? Date.now() - Date.parse(state.last.at) : Infinity;
}
function schedule(delay: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (!dirty || !state.dir || state.auto === false) return;
    const wait = MIN_GAP - sinceLast();
    if (wait > 0) return schedule(wait);
    backupNow().catch(() => schedule(MIN_GAP)); // retry later; meanwhile the page shows the backup warning
  }, delay);
}

/** Every save of the book comes through here. */
export function bookChanged(book: unknown) {
  latest = book;
  dirty = !unchanged(book);
  if (!dirty) { if (timer) { clearTimeout(timer); timer = null; } return; }
  if (state.dir && state.auto !== false) schedule(AUTO_DELAY);
}

/** The app is going to the background or closing: back up now if anything changed
 *  (even if the last backup was a moment ago; a timer may never run once it's closed). */
export function leaving() {
  if (!dirty || !state.dir) return;
  backupNow().catch(() => schedule(MIN_GAP));
}

/** The folder new books back up to (picked once): a book with no folder of its own starts using it. */
export async function pickDefault() {
  try {
    const dir = await Directory.pickDirectoryAsync();
    return { dir: dir.uri, place: placeName(dir.uri) };
  } catch {
    return null;
  }
}
export async function useFolder(f: { dir: string; place: string }) {
  if (state.dir) return;
  await update({ dir: f.dir, root: f.dir, folderName: undefined, place: f.place, files: {}, names: {}, sig: undefined, failed: undefined });
  if (latest) { dirty = true; schedule(AUTO_DELAY); }
}

/** Closing this book (back to the bookshelf): back up first if anything changed. */
export async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (running) await running.catch(() => {});
  if (!dirty || !state.dir || state.auto === false) return;
  await backupNow().catch(() => {});
}

export async function setAuto(on: boolean) {
  await update({ auto: on });
  if (on && dirty) schedule(AUTO_DELAY);
}

/** Before a restore: keep the current book in the app's private storage, and in the folder if there is one. */
export async function safetyCopy(book: unknown) {
  const text = wrap(book);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await FileSystem.makeDirectoryAsync(SAFETY_DIR, { intermediates: true }).catch(() => {});
  await FileSystem.writeAsStringAsync(SAFETY_DIR + `antes-de-restaurar-${stamp}.json`, text);
  if (state.dir) {
    try {
      await writeVerified((await bookDir(book)).dir, backupName(book, "before", PHONE, stamp.slice(0, 16)), text);
      return state.place || "";
    } catch {}
  }
  return "phone";
}

const LIST_WAIT = 8000; // how long Drive gets to bring its newest list of one folder
/** A folder's items with their names, in one question to the storage app. */
async function itemsOf(uri: string): Promise<FolderItem[]> {
  if (MoonbookFolder) {
    const { items } = await MoonbookFolder.list(uri, LIST_WAIT);
    return items;
  }
  const dir = new Directory(uri), names = dir.info().files ?? [], items = dir.list();
  if (items.length !== names.length) throw new Error("folder changed while reading");
  return items.map((x, i) => ({ uri: x.uri, name: names[i], folder: x instanceof Directory }));
}

/** Every backup in the folders and one level inside them: what "Find my other versions" looks through. */
export async function listBackups(roots: string[]) {
  const found: Found[] = [];
  let opened = 0, missed = 0;
  const look = async (uri: string) => {
    try {
      const items = await itemsOf(uri);
      opened++;
      for (const x of items) if (!x.folder && parseBackupName(x.name)) found.push({ name: x.name, read: () => new File(x.uri).text() });
      return items.filter((x) => x.folder).map((x) => x.uri);
    } catch { missed++; return []; }
  };
  const inside = (await Promise.all(roots.map(look))).flat();
  await Promise.all([...new Set(inside)].map(look));
  if (!opened) throw new Error("couldn't open the folder");
  return { found, missed };
}

/** Before another version takes a book's place: the one here is kept in the app's private storage
 *  (that must work, or nothing is replaced) and in the book's folder if it can be. */
export async function keepBefore(book: unknown, id: string, saved: BackupState | undefined, folder?: string) {
  const text = wrap(book), stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const uri = SAFETY_DIR + `antes-de-traer-${id}-${stamp}.json`;
  await FileSystem.makeDirectoryAsync(SAFETY_DIR, { intermediates: true }).catch(() => {});
  await FileSystem.writeAsStringAsync(uri, text);
  if ((await FileSystem.readAsStringAsync(uri)) !== text) throw new Error("safety copy didn't read back the same");
  try {
    const dir = saved?.dir ?? folder;
    if (dir && dir !== saved?.root) await writeVerified(new Directory(dir), backupName(book, "before", PHONE, stamp.slice(0, 16)), text);
  } catch {}
}
export const deviceName = PHONE;

/** Opens Android's file picker. Returns the file's text, or null if the writer backed out. */
export async function pickBackupFile(): Promise<string | null> {
  // No type filter: Drive often labels .json files as plain binary.
  const r = (await File.pickFileAsync({})) as { canceled: boolean; result: File | null };
  if (r.canceled || !r.result) return null;
  const f = r.result;
  if ((f.size ?? 0) > 50 * 1024 * 1024) throw new Error("too big");
  return await f.text();
}
