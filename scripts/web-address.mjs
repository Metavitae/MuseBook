// Where the web app lives, for the "On an iPhone or iPad" code in the Android app's Settings.
// Free for now; moonbookapp.com later (founder 2026-12-30). Installed apps keep this address,
// so when we move, this one must stay up and forward to the new one.
// Empty = not published yet: the card stays out of the app.
export const WEB_ADDRESS = process.env.MB_WEB_ADDRESS || "https://moonbook.metavitae.workers.dev/";
