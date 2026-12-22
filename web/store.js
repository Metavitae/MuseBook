// The web app's storage: one IndexedDB database in this browser. Books, the shelf,
// settings and safety copies live here; nothing leaves the browser.
// (The phone app keeps the same things as files: src/storage.ts.)
const DB_NAME = "moonbook", STORE = "kv";
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => res(r && "result" in r ? r.result : undefined);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}
export const get = (k) => tx("readonly", (s) => s.get(k));
export const put = (k, v) => tx("readwrite", (s) => s.put(v, k));
export const del = (k) => tx("readwrite", (s) => s.delete(k));

// Ask the browser to keep this site's data even when space runs low
// (Safari also stops its 7-day clean-up for apps added to the Home Screen).
export async function keep() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; }
}

// Saves run one after another, so the last one written is always the newest.
let writing = Promise.resolve();
export const queue = (job) => (writing = writing.then(job, job));
export const saved = () => writing;
