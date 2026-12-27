# Release verification

These are reproducible checks on the shipped game. Timings use scripted play at normal simulation speed to compare strategies and identify stalls. A person may spend longer reading, deciding or pausing.

## Reproduce

Run from the root using the [build prerequisites](README.md#build-and-test). The release checks used Linux x86-64, Blood 0.0.24, Node 26.11.1, npm 12.2.1, Chrome 159, Playwright 1.66.1, axe-core 4.14.1, FFmpeg n9.0.2 and ImageMagick 7.1.2-34. Test servers bind to ephemeral loopback ports under the real project prefix. All integration tests use the committed static site.

```sh
npm ci
npm run check
node tests/site.mjs --movie --full
```

Use `CHROME=/absolute/path/to/chrome` to override the default Google Chrome Stable binary. Without an installed Chrome binary the harness tries Playwright’s Chromium. For additional engines, install the Playwright browsers and their operating system dependencies. A browser must be able to decode MP3 and H.264/AAC to run media tests.

```sh
npx playwright install firefox webkit
ENGINE=firefox node tests/controls.mjs keyboard phone
ENGINE=webkit node tests/controls.mjs phone tablet
ENGINE=firefox node tests/web.mjs
ENGINE=webkit node tests/web.mjs
ENGINE=firefox node tests/site.mjs
ENGINE=webkit node tests/site.mjs
```

## Mechanics

- `npm test` runs 133 tests. They check the freestanding ABI and real purchases at campaign prices. Matched railways with and without a part expose changes in fares, routing, engine behaviour, timings, capacity or new commands. There is one effect test per distinct part. Additional cases cover refunds, kits, all tuning levels, the 18 services without deadline assistance, the endings and three replay letters.
- Matching a save requires the correct schema and checksum, followed by a Blood inspection of a temporary state buffer. The suite exercises truncated, damaged and internally inconsistent saves, route history, rolling and manual backups, write quota exhaustion, clock changes, tab conflicts and capped away time. A checksum catches file damage. It does not provide authentication.
- `npm run stress` makes 40,000 deterministic attempts to change routes, policies, parts, schedules and other state on four earned railways. 25,262 changes succeeded. The harness checks rejected commands leave the railway untouched and validates the resulting state after traffic advances.
- `npm run survey` checks opening reach on all 100,000 map numbers. Every station has an earlier neighbour within the initial 280 paces. Numbered layouts can share geometry. The plate test covers the story map and every offset combination at 19 viewports across ten stages, or 46,740 layouts.
- `npm run bench` prints one full timetable per active strategy. [timetable.mjs](tests/timetable.mjs) and [ordinary.mjs](tests/ordinary.mjs) use the shipping commands, queries and clock. They do not grant currency, grow stations or complete objectives directly.

## Pacing

The survey repeats each of seven approaches on the same 16 map numbers for **112 campaigns**. All reached the free railway. In the four managed approaches the first return grew a bud at **2.6 seconds**, the first purchase was made at **16–20 seconds** and the automatic whistle came online at **50–200 seconds**. These runs used the normal service deadlines.

| Approach | Minutes to finish | Loads delivered | Distinct parts fitted |
| --- | ---: | ---: | ---: |
| Short transfers, Swifts and alternating sidings | 14.72–16.22 | 4,692–5,616 | 88 |
| Full-load Bisons and heavy freight | 12.88–13.81 | 3,492–3,679 | 78–81 |
| Porter trains and the rain, pollen, beetle sequence | 12.17–13.71 | 3,918–4,781 | 83–88 |
| Common line with automation and a visit every ten seconds | 19.36–19.87 | 6,904–7,107 | 88 |
| One casual decision every 7–17 seconds | 17.03–23.62 | 4,284–7,196 | 56–85 |
| Sparse purchases, just the first boiler | 25.65–48.88 | 4,062–8,651 | 1 |
| Occasional visits every 44 seconds after the opening | 33.32–36.98 | 7,205–7,546 | 26–31 |

The three slower styles use Best fit and may enable relaxed deadlines after two failed services. Their decision interval shortens for the interactive finale. A separate untended test starts after the first delivery, leaves the railway for a day and earns 3,272–4,148 sap across the sample. The base limit credits two hours at quarter speed. It leaves the first new route and all season choices to the player.

For wider coverage, run `npm run survey -- --all-layouts`. This takes a representative of every combination of the 49-step and 35-step layout offsets, plus map zero, using the same 246 maps for all seven strategies. All **1,722** complete runs reached free build with a valid save. The managed routes finished in 12.07–19.88 minutes and bought their first part in 16–20 seconds. Casual runs took 15.87–24.72 minutes. The one-boiler strategy finished even on its slowest map in 51.22 minutes. This survey covers every geometry, with a sample of the possible cargo rotations and demands.

## Browser coverage

| Suite | What it exercises |
| --- | --- |
| `npm run test:controls` | Seven opening-to-credits runs, then replay and restore. Mouse at 1440 × 900, keyboard at 1024 × 720, simulated gamepad at 1280 × 800, touch at 320 × 568, 375 × 667, 844 × 390 and 768 × 1024. |
| `npm run test:layout` | 100 rendered views and 40 axe scans of the HUD, station plates and dialogs. Use `node tests/layout.mjs --axe` to scan additional sizes. Override `DIMS`, `SEED` or `MODE` for other maps. |
| `npm run test:web` | Gesture unlock, 23 non-silent decoded MP3s, speech ducking, levels, captions, page visibility, paused services, capped recap, download, invalid file, valid import, storage denial, reload and tab conflict. |
| `npm run test:site` | Marketing views from 320 to 1920 pixels, motion preference, gallery, all 88 catalogue entries, voice audition, timetable secret, deep link confirmation, controller focus, disconnect, both video sizes and captions. |
| `npm run media:check` | Full frame decoding, unique frame samples, pixel formats, rate, AAC channels, seek index, image sizes and audio metadata. |

The input harness controls elapsed time through the browser’s animation callbacks. It operates the actual DOM buttons, keyboard listeners, touch targets and Gamepad API polling loop. The build has no test console. Real-time browser cases run separately for sound, video and storage.

Both trailer renditions played to the end in Chrome with 1,629 frames each and 24 English cues. The measured 1080p soundtrack was −17.8 LUFS integrated and −1.8 dB true peak. The independent silent clip has 210 distinct frames. Firefox and WebKit runs also exercised the player and resolution changes.

**Scope** — Touch tests use browser emulation and the standard gamepad is simulated. WebKit and Firefox refer to Playwright browser builds. Physical devices, controller firmware, installed screen readers and mobile operating system audio policies have not been certified. Automated scans cover the tested states only.
