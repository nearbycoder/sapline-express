# Sapline Express press kit

**Run a tiny railway inside a living tree.**

Flip a carved switch and send one train of golden sap home. A bud appears along the line. Connect it to the railway, fit a bigger boiler and listen for the beetles at the next stop. By winter, a dozen stations are trying to get one very small passenger to the last train out.

[Game site](https://nearbycoder.github.io/sapline-express/) · [Direct play and resume](https://nearbycoder.github.io/sapline-express/play/) · [Source](https://github.com/nearbycoder/sapline-express) · [Support nearbycoder](https://buymeacoffee.com/nearbycoder)

## For an arcade card

- Original single-player incremental railway game. Free in the browser, in English. Local saves, no account or analytics.
- Mouse, keyboard, touch and standard gamepad. Captions, contrast, reduced motion and glow, slow play and untimed services.
- Four seasons, six engine silhouettes, 88 distinct workshop parts, 240 additional tuning levels and 18 special services. Free building, numbered maps, heirlooms and optional replay challenges.
- A player can get a station in seconds. Allow roughly 20–50 minutes for a first timetable. This estimate comes from [scripted runs](VERIFICATION.md). Pauses and time spent exploring the workshop vary.
- Good lead image description — Oren the mouse leans out of a brass locomotive hauling two tanks of glowing sap through a forest of lanterns.
- A spoiler-light clip caption — Inside this tree, the sap takes the train.

The [release manifest](https://nearbycoder.github.io/sapline-express/release.json) uses paths relative to the game site's root. Resolve them against the manifest URL, including when the publication lives on another origin. Keep the slash after `play/`. Linking directly lets returning players use their existing save.

```js
const base = new URL('https://nearbycoder.github.io/sapline-express/release.json')
const release = await (await fetch(base)).json()
const asset = path => new URL(path, base).href
const cover = asset(release.cover)
const play = asset(release.play)
const gallery = release.screenshots.map(asset)
const { upgrades } = await (await fetch(asset(release.upgrades))).json()
```

[upgrades.json](https://nearbycoder.github.io/sapline-express/upgrades.json) contains the game's title and an array of 88 records. Use `id` as the stable key and `branch`, `name` and `description` as display text. These come from Blood source at build time. Repeat levels are separate from that count.

## Images and recordings

| Field | Use |
| --- | --- |
| [cover](https://nearbycoder.github.io/sapline-express/art/departure.webp) | Unlettered 1672 × 941 key illustration |
| [poster](https://nearbycoder.github.io/sapline-express/press/poster.webp) | 1600 × 900 gameplay still for the player |
| [trailer](https://nearbycoder.github.io/sapline-express/press/trailer.mp4) and [trailer720](https://nearbycoder.github.io/sapline-express/press/trailer-720.mp4) | 54.3 seconds, 30 fps, H.264 and stereo AAC, fast start |
| [captions](https://nearbycoder.github.io/sapline-express/press/trailer.en.vtt) and [transcript](https://nearbycoder.github.io/sapline-express/press/transcript.txt) | English WebVTT and a plain-text description with dialogue |
| [voice](https://nearbycoder.github.io/sapline-express/sound/oren-1.mp3) | Oren Thimble, the conductor — “Well, I never. We’ve grown a station!” The manifest has `voiceName` and `voiceText`. |
| [wasm](https://nearbycoder.github.io/sapline-express/play/game.wasm) | Freestanding Blood simulation loaded by the player |

The [clean gameplay reel](press/gameplay.mp4) is a separate file in the source repository. [Download the seven-second MP4](https://raw.githubusercontent.com/nearbycoder/sapline-express/main/press/gameplay.mp4) for editing. One continuous shot of the busy summer line includes a whistle rush. It is silent, 1440 × 810, 30 fps, H.264, with only in-game UI. The first 5.9 seconds are suitable for a narrated montage.

The eight 1920 × 1080 WebP screenshots in `screenshots` are complete game viewports, in this order.

1. [First switch](site/press/first.webp) — Oren greets the first engine between Honeytap and Heartwood.
2. [A new bud](site/press/bud.webp) — a dotted route leads home from a sprouting station.
3. [Workshop](site/press/workshop.webp) — Copper boiler previews a change to the railway.
4. [Summer](site/press/summer.webp) — a branching network with a bridge and six stations. A good first gallery image.
5. [Signals](site/press/signals.webp) — the Sunbell siding alternates between Pippin and Heartwood.
6. [Autumn](site/press/autumn.webp) — the Wild pact line serves nine stops.
7. [Winter](site/press/winter.webp) — a crowded twelve-stop network in the frost.
8. [Lanterns](site/press/lanterns.webp) — the tree prepares for a final collection.

Use the first seven for a gallery that leaves the final journey entirely unseen. The marketing timetable has a secret for curious visitors. Let them discover the order themselves.

**Attribution** — Sapline Express by [nearbycoder](https://github.com/nearbycoder/sapline-express), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) where rights permit. Indicate crops, edits or other changes. See the [media notice](site/licenses/media.txt) for generation credits and the independent font and code licenses. Use the character names for speech credit.
