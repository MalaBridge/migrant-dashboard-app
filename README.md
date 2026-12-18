# ~/malabridge

**A one-screen companion for people living between two countries.**
Both clocks, the exchange rate, flights home, headlines from the outlets you trust in both countries, and (one tap away) the weather and what each country is reading.

Free. Open source (MIT). No accounts, no ads, no analytics. Your settings never leave your device.

Mascot: **Mala** (Portuguese for suitcase), a small sticker-covered suitcase with a friendly face. Anti-algorithm, pro-you. Tap her for quick tips, upcoming public holidays, and "on this day" and "did you know" facts about your two places from Wikipedia. Every fact links to its source.

## What's on the screen

| Top (daily use) | Bottom buttons (when you need them) |
|---|---|
| **Time**: both clocks, the gap (DST-aware), "good time to call home?", a 24-hour overlap bar, and the next clock change | **Weather**: now + 5 days for both cities |
| **Money**: rate, weekly change, 30-day chart, converter, swap direction | **News from home / News here**: headlines from your chosen outlets (Google News in the Android app, the GDELT open index on the web), plus your own RSS feeds |
| **Flights**: your route with dates, one tap to Google Flights / Skyscanner / Kayak / Momondo, plus a private fare log | **Trending**: what each country is reading most on Wikipedia, plus Google Trends links |
| **Headlines**: the newest stories from the newspapers/sites you picked at setup (e.g. g1 + RTÉ), side by side | |

Setup asks three things: where you're from, where you live, and which news outlets you read (presets for many countries, or type any site).

Everything is customisable in **Customise**: news sources, card order, which cards and buttons to show, 12/24-hour clock, theme, airports, news feeds.

## Install it (Android, Windows, Linux, macOS)

MalaBridge is a Progressive Web App: one codebase, installed from the browser, works offline.

1. Open the hosted app: https://malabridge.github.io/migrant-dashboard-app/ (once GitHub Pages is on: Settings → Pages → Source: GitHub Actions).
2. **Android (Chrome):** menu ⋮ → *Add to Home screen* / *Install app*.
   **Windows / Linux (Chrome, Edge, Chromium, Brave):** the install icon in the address bar, or the *Install app* link at the bottom of the page.
3. It opens in its own window with its own icon, and works offline with the last data it saved.

## Android APK

Prefer a real app file? Download `MalaBridge-<version>.apk` from the Releases page (or build it, below) and open it on your phone. Android asks you to allow installs from your browser or file manager, once.

The APK is the same web app inside a tiny native shell (`android/`): three Java files, no libraries, no Google services. The only permission is internet access. The app's files are packed into the APK, so it opens offline. Links (news, flights, Wikipedia) open in your normal browser, and the back button closes panels first.

Build it yourself (JDK 17+, Android SDK with `build-tools;34.0.0` and `platforms;android-34`):

```bash
ANDROID_HOME=~/Android/Sdk KEYSTORE_PASS='choose-a-password' R8_JAR=/path/to/r8.jar ./android/build.sh
```

`R8_JAR` is optional: a newer D8 from Google Maven (`com.android.tools:r8`). The D8 bundled in build-tools 34 crashes on classes built by recent JDKs. The first build creates `android/release.keystore` (git-ignored). Keep it safe: updates must be signed with the same key.

**Releases.** Push a version tag (`git tag v0.2.2 && git push origin v0.2.2`) and the *Build Android APK* workflow builds the APK and attaches it to a GitHub release. It does this only when the repo secrets `KEYSTORE_B64` (`base64 -w0 android/release.keystore`) and `KEYSTORE_PASS` are set. Without them it builds with a throwaway key and keeps the APK as a workflow artifact only, so a release never carries an APK that can't update the installed app. Bump `VERSION` in `js/app.js` first: it becomes the APK's version.

## Run it locally

No build step and no dependencies.

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## Tests

```bash
node --test tests/time.test.mjs
```

Covers time zones and DST: Brazil ↔ Ireland in January and July, Manaus, India/Nepal half-hour offsets, the next Irish clock change, and a 2018 date from when Brazil still had DST.

```bash
python3 -m http.server 8765 & node tests/e2e.cjs
```

A real-browser run (Playwright) of setup, every card and panel, settings, offline with saved data, and offline with no data. The APIs are mocked, so it runs anywhere.

## Data sources (all public, no keys)

| What | Source | Notes |
|---|---|---|
| Time zones | Your device's IANA database (`Intl`) | Offline, follows DST rules automatically |
| Exchange rates | [Frankfurter](https://frankfurter.app) (European Central Bank) | Fallback: open.er-api.com for currencies the ECB doesn't publish |
| Weather, city search | [Open-Meteo](https://open-meteo.com) | |
| Headlines | Android app: Google News RSS, one `site:` search per chosen outlet (or the country's top stories), fetched by the app itself. Web: [GDELT](https://www.gdeltproject.org) DOC API filtered to your outlets (`domain:`) | Newest first, not ranked by engagement. Small outlets may not be indexed. RSS feeds can be added too |
| Mala's facts | Wikipedia REST API (on this day, page summaries) | English Wikipedia; events picked when they mention your countries or cities |
| Public holidays | [Nager.Date](https://date.nager.at) | |
| Trending | Wikimedia pageviews, top articles per country | Real reading counts, usually one or two days behind |
| Flights | Deep links only | Live fare data needs paid APIs and tracking, so it's deliberately left out |

## Code map

```
index.html            shell + dialog
css/app.css           glass theme (dark/light, reduced motion/transparency, high contrast)
js/time.js            time-zone maths (pure; unit-tested)
js/services.js        API calls + localStorage cache + offline fallback
js/data.js            countries→currency/language, offline city list, airports
js/mascot.js          Mala (SVG) and how her notes are mixed
js/app.js             UI: setup, cards, panels, settings
sw.js                 offline app shell
```

## Ideas for later (see NOTES.md)

Home-screen widgets · native packages via Tauri (`.deb`, `.AppImage`, `.msi`, `.apk`) · Portuguese/Spanish UI · fare alerts.
