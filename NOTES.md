# Notes — MalaBridge

## Decisions in v0.1.0 (vs the original PRD)

- **Web app (PWA) instead of Flutter.** One codebase installs on Android, Windows, Linux and macOS from the browser, with no SDKs, no app store and no build step. Anyone who knows HTML/JS can read all of it. If native packages are needed later, wrap it with Tauri.
- **Weather is in.** Open-Meteo is free with no key, so it was cheap to add. It's a bottom button, plus a small temperature next to each clock.
- **Flights are in, as deep links + a private fare log.** No live prices: every fare API needs a key, a server or tracking. The links open a search already filled in with your airports and dates.
- **Trending uses Wikipedia reading stats** (real counts per country) plus Google Trends links. Google Trends has no open API.
- **Licence: MIT.**
- **Currency direction:** defaults to "where I live → home" (1 EUR = x BRL), because that's how money is usually sent. One tap swaps it.

- **Mascot is Mala, a suitcase** (v0.2). She rotates tips, holidays, and Wikipedia facts, always with a source link.
- **Headlines come from outlets the user picks at setup.** Most news sites block browser apps from reading their RSS, so the web version asks GDELT's open index for those domains. GDELT is slow (often 12–15 s) and rate-limits to one request every 5 s, so the Android app instead fetches Google News RSS natively (`/__fetch` in `AssetClient.java`, https and GET only). That makes one request per outlet, because an OR of several `site:` filters returns only the first outlet, and then interleaves the outlets. If an outlet isn't indexed, the card says so and links to the site.
- **Name: MalaBridge** (v0.2).
- **Android APK** (v0.2): a minimal WebView shell built without Gradle (`android/build.sh`). It serves the bundled files from a private https origin so ES modules and storage work. No AndroidX, no Play services.

## Daily-use log (two-week trial)

| Date | Opened? | Used most | Annoyances |
|---|---|---|---|
| | | | |

## Ideas parked for v2

- Android/desktop home-screen widget (clock pair + rate)
- Rate alert ("tell me when EUR→BRL passes 6.40"); needs notifications
- UI in Portuguese and Spanish
- Fare price alerts (would need a backend; rethink privacy first)
- More than two places
