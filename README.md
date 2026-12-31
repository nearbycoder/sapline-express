# Sapline Express

**Run a tiny railway inside a living tree.**

[Play in your browser](https://nearbycoder.github.io/sapline-express/play/) · [Visit the station](https://nearbycoder.github.io/sapline-express/) · [Watch the trailer](https://nearbycoder.github.io/sapline-express/press/trailer-720.mp4) · [Read the transcript](site/press/transcript.txt)

[![A little brass train at the edge of a tree full of golden lights](site/art/departure.webp)](https://nearbycoder.github.io/sapline-express/play/)

Oren Thimble has punched tickets for forty springs. Today his railway is exactly one train long. Flip the red switch, bring the golden sap home and watch what sprouts where the engine passes.

Sapline Express is an original single-player railway game. It runs locally in a browser, with the simulation compiled from [Blood](https://blood-lang.org/) to freestanding WebAssembly. There’s no account, server-side save, tracking or purchase.

## Your first timetable

1. **Flip the switch.** Select the new bud and then a connected station to lay rail. Best fit suggests a neighbour. The illustrated ticket at the bottom always leads to your next task.
2. **Watch the platforms.** Lit pips are waiting loads. A full queue upstream can mean that a station farther along the line needs a larger train. Select a station or open Routes to inspect it. Undo a change or lay a new route over the old one.
3. **Visit the Workshop.** Start with Copper boiler. Compare the next 30 seconds of traffic with and without a part. Kits buy several parts together at their usual prices. Return a part for a full refund, including dependent parts shown in the preview.
4. **Try a speciality.** Feed fast Swifts with short transfers. Run full Bisons over trestles. Or use the Porter and bring rain, pollen and beetles home in sequence. A siding can follow a clock, alternate departures or respond to queues.
5. **Seal a growth ring.** Connect the stops, finish a service and fill the gauge. The busiest line gains space and the entire fleet gains speed. Your tracks, switches and trains stay in place.
6. **Listen to the ticket punch.** After four seasons, each of the twelve stops has something to send on the final journey. What should ride in the last carriage?

[![A summer timetable with six stations feeding Heartwood](site/press/summer.webp)](https://nearbycoder.github.io/sapline-express/play/)

There are **88 distinct parts** in eight branches and another **240 tuning levels**. The [catalogue](site/upgrades.json) comes from the same annotations as the Workshop. Fit a second track, see ghost departures, build a graft tunnel, automate whistles or let the yardmaster assign engines. Inspect the [full list of effects and prerequisites](sim/workshop.blood).

Play through the credits to keep building, take on six gold services, choose an earned heirloom or try one of Pip’s three letters. A letter adds a rule to every season of a new timetable. Put it away at any time to continue on the same map. There are 18 services in all.

## Controls

| Input | Navigation and play |
| --- | --- |
| Mouse or touch | Select a stop, then a destination. Every action works with clicks or taps. Use Routes to find any stop. Drag or pinch the wood to move or zoom, or use the zoom buttons. |
| Keyboard | Tab, Shift+Tab or arrows move focus. Enter or Space selects. Escape backs out. U opens Workshop, R Routes, T Services and J Journal. B whistles, Z undoes, M mutes and P pauses. Use + and − to zoom and 0 to fit. |
| Standard gamepad | D-pad or left stick moves focus. A selects, B backs out, X whistles, Y opens Workshop and Start pauses. The shoulder buttons step through all controls. Left and right adjust sliders and seed numbers. Press a button after reconnecting. |

Sound begins with your first gesture. Some browsers require a click, tap or key to enable audio when playing with a controller. **Pause → Sound & assistance** has individual music, rail and voice levels, mute, voice captions, station labels, high contrast, reduced motion and glow, 55% play speed and optional untimed services. All rewards are available with assistance. Replay heard lines in the Journal.

## Keep a copy

The browser saves after edits and every eight seconds. **Pause → Save & resume** exports a JSON ticket or imports one after validation and confirmation. Imports open paused. Restarting or importing keeps a backup. A second tab that detects a conflicting save stops writing. If local saving is unavailable, you can still play, restore a backup within the tab and export your file. Export before clearing site data, changing browsers or leaving private browsing.

Active trains earn at 25% speed for up to two hours away. Night mail doubles that rate and Long rest extends the cap to four hours. The return ticket shows the time credited and earnings. Paused games, timed services and the last journey wait for you.

**Pause → New timetable** starts again. Map 0 is the story map. To share a numbered layout, use a link like [map 315](https://nearbycoder.github.io/sapline-express/play/?seed=315). A seed selects a layout and demand sequence. It carries no personal save data. Existing players get a choice before replacing their line.

## Run the committed release

The whole static site is in [site/](site/). Use an HTTP server so the browser can load modules and WebAssembly. With Node installed, the following command needs no packages or compiler.

```sh
node scripts/serve.mjs
```

Open [the local station](http://127.0.0.1:43172/sapline-express/) or [play directly](http://127.0.0.1:43172/sapline-express/play/). Set `PORT` to use another loopback port. To publish a mirror, serve the contents of `site/` together under one directory. Keep the trailing slash on `play/`, the local fonts and license notices. Serve WASM as `application/wasm`, captions as `text/vtt` and videos with byte ranges.

## Build and test

The original release was built with Blood **0.0.24**, Node 26 and Bash on Linux. For the current build, use [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) at `~/.blood/toolchains/v0.0.28/blood`, put `blood` on PATH or set `BLOOD` to the executable’s absolute path. The compiler needs its wasm32 backend and linker. The build keeps caches under `.work/cache` by default.

```sh
npm ci
npm run build
npm test
npm run bench
```

The build runs `blood build sim --emit cdylib --target wasm32-unknown-unknown` from [sim/](sim/), then generates [bindings.js](site/play/bindings.js) and [upgrades.json](site/upgrades.json). The WASM module has no imports. The JS interface supplies an integer state buffer and calls the exported commands, queries and validators.

| Source | Responsibility |
| --- | --- |
| [sim/railway.blood](sim/railway.blood) and [model.blood](sim/model.blood) | Command boundary, 20 Hz clock, state layout, away time and read-only queries |
| [routes](sim/routes.blood), [traffic](sim/traffic.blood) and [workshop](sim/workshop.blood) | Legal routes, loads by origin, movement, market, dispatch, purchases, returns and projections |
| [seasons](sim/seasons.blood), [charters](sim/charters.blood) and [post](sim/post.blood) | Growth, special services, narrative, replay rules and rewards |
| [verify.blood](sim/verify.blood) and [store.js](site/play/store.js) | Invariant checks, file format, local storage and recovery |
| [site/play/](site/play/) | Browser input, labelled controls, accessible route book, canvas renderer, procedural wood grain, sound and presentation |
| [art](art/PROMPTS.md), [audio](audio/README.md) and [trailer](trailer/README.md) | Source illustrations, lossless recordings, editable capture, mix and edit scripts |

For the complete suite, install FFmpeg with FFprobe and provide Google Chrome Stable or set `CHROME` to an absolute Chromium executable with H.264/AAC playback. The tests also support Playwright’s browser installations. See [verification and pacing](VERIFICATION.md) for browser and stress tests.

```sh
npm run check
```

The release contains its rendered media. Regenerating art and sound also needs ImageMagick 7 and an FFmpeg build with libmp3lame. Film production uses libx264, AAC and several GB of working space.

```sh
npm run media
npm run screens
npm run clip
npm run trailer
npm run media:check
```

## Credits and reuse

A game by [nearbycoder](https://github.com/nearbycoder), made with Codex and Blood. Original artwork was generated with OpenAI ImageGen. OpenAI Sound provided the original instrumental music, fictional voices, narration and railway effects. The game draws the moving railway and its surroundings at runtime.

- Game code, tests and production scripts are under the [MIT License](LICENSE).
- Original media is offered under [CC BY 4.0 where rights permit](site/licenses/media.txt). Credit **Sapline Express by nearbycoder**, link the license and indicate edits.
- The [Blood license and notices](site/licenses/blood/) accompany the runtime.
- Local Latin WOFF2 subsets are from Fontsource. [Rye](site/fonts/rye-OFL.txt) 400, [Fraunces](site/fonts/fraunces-OFL.txt) 700/900 and [Barlow Semi Condensed](site/fonts/barlow-semi-condensed-OFL.txt) 500/700 retain their SIL Open Font License 1.1 notices.

[Press and integration guide](INTEGRATION.md) · [Release manifest](https://nearbycoder.github.io/sapline-express/release.json) · [Buy me a coffee](https://buymeacoffee.com/nearbycoder)
