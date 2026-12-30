// Where the web app lives, for the "On an iPhone or iPad" code in the Android app's Settings.
// Printed codes and old installs keep pointing here, so it must never change once released.
// Empty = not published yet: the card stays out of the app.
export const WEB_ADDRESS = process.env.MB_WEB_ADDRESS || "";
