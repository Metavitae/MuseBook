// The Moon in the web app: online only (founder 2026-12-21, nothing to download).
// Off until the writer turns it on, because that is when text starts leaving the device.
// Status: { online: true, on, state: "none", message? } (state is the phone app's downloaded Moon).
import { askOnline, MOON_SAYS } from "./moonOnline.js";
// On this computer (scripts/serve-web.mjs) the relay answers beside the page; published, it's the same one the phone app uses.
const RELAY = ["localhost", "127.0.0.1"].includes(location.hostname) ? "moon" : "https://moonbook-moon.metavitae.workers.dev/";
const KEY = "mb.moonOnline";
let status = { online: true, on: false, state: "none", progress: 0 };
const listeners = [];
let queue = Promise.resolve();
function set(next) { status = { ...status, ...next }; listeners.forEach((l) => { try { l(status); } catch {} }); }
export const getStatus = () => status;
export function onStatus(l) { listeners.push(l); l(status); }
export async function init() { set({ on: localStorage.getItem(KEY) === "on" }); }
export function setOn(on) { on ? localStorage.setItem(KEY, "on") : localStorage.removeItem(KEY); set({ on, message: undefined }); }

/** Resolves to the answer, or null (the page then shows Moonlight, with status.message as the reason). */
async function answer(kind, prompt, onText) {
  if (!status.on) return null;
  const r = navigator.onLine ? await askOnline((u, o) => fetch(u, o), RELAY, kind, prompt, onText) : { fail: "offline" };
  if (r.fail) { set({ message: MOON_SAYS[navigator.onLine ? r.fail : "offline"] }); return null; }
  if (status.message) set({ message: undefined });
  return r.text;
}
export function ask(kind, prompt, onText) {
  const job = () => answer(kind, prompt, onText);
  const p = queue.then(job, job); queue = p.catch(() => {}); return p;
}
