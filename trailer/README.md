# Cutting the Sapline Express trailer

[Watch in 1080p](../site/press/trailer.mp4) · [720p](../site/press/trailer-720.mp4) · [English captions](../site/press/trailer.en.vtt) · [Transcript](../site/press/transcript.txt)

The film runs 54.3 seconds at 30 frames per second. Shots are recorded from the public player, using ordinary saves produced by the same Blood game module. The press clip and the screenshots have no added graphics. The film uses camera crops, cuts, a final title, narration, music and a separate synchronized effects mix.

## Recreate the edit

From the repository root, use the [build prerequisites](../README.md#build-and-test), Chrome or Chromium with the DevTools protocol, FFmpeg with libx264, libwebp and AAC, and a few GB of free space. The browser needs the included WOFF2 fonts. Browser versions and rasterization can change individual pixels. All the released media is included for immediate use.

```sh
npm ci
npm run build
npm run screens
npm run clip
npm run trailer
npm run media:check
node tests/site.mjs --movie --full
```

- [takes.mjs](takes.mjs) plays timetables and stages route choices via the command API. It defines the shot list, clicks, camera centres and scale.
- [camera.mjs](camera.mjs) opens an isolated browser context and loads an earned local save. It checks the intended control is visible at the click point, samples a fixed frame clock and captures the actual viewport. The clock lives in the test harness. Shot files stay under `.work/film/`.
- [shoot.mjs](shoot.mjs) records 14 takes. [screens.mjs](screens.mjs) records stills. [press.mjs](press.mjs) makes the separate seven-second [silent reel](../press/gameplay.mp4).
- [mix.mjs](mix.mjs) edits the 48 kHz [Sound masters](../audio/README.md) with 32 effect cues and a music envelope that anticipates Oren’s lines. [text.mjs](text.mjs) writes the 24 English cues and extended visual transcript.
- [edit.mjs](edit.mjs) does the close-ups, joins the intermediate takes, adds the [title](title.html), and encodes both fast-start H.264/AAC files. The poster comes from the lever shot at 5.7 seconds.

To proof individual shots, or replace one shot after a first full render, use its ID. After a change to duration, check all following sound and text cues. The final two commands below reuse the other already-rendered clips.

```sh
node trailer/shoot.mjs --proof lever bridge
node trailer/shoot.mjs bridge
node trailer/edit.mjs bridge
node trailer/edit.mjs --finish
```

## Cue landmarks

| Start in seconds | Take | On screen |
| ---: | --- | --- |
| 0.00 | timber | A branching railway in full motion |
| 4.80 | lever | First switch, arrival and a bud growing into a station, in slow play |
| 17.80 | market | Connect Pippin |
| 20.40 | rain | Rainwell dispatches a train |
| 22.80 | boiler | Compare and fit Copper boiler |
| 25.30 | bridge | A trestle takes the load |
| 28.40 | signals | Switch a siding over to alternating departures |
| 32.20 | passengers | The beetle platform and its Porter |
| 35.20 | tippers | The homeward run |
| 38.00 | ring | Seal the season and open the next ring |
| 42.40 | snow | Winter traffic |
| 44.70 | question | One passenger, one parcel |
| 47.70 | outbound | Last train over the tree |
| 51.50 | last | The winged acorn and play address |

[Media license and attribution](../site/licenses/media.txt)
