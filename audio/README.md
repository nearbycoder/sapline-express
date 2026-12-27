# The sound of the railway

These nine lossless 48 kHz stereo FLAC masters were created for Sapline Express with OpenAI Sound. Oren Thimble is a fictional elderly mouse conductor and Pip is a seed. Their performances and the music are original to this project. All game and film audio can be rendered offline from this directory.

| Master | Direction and use |
| --- | --- |
| whistlewood.flac | An intimate plucked folk tune with space for the wheels. Opens the in-game rotation. |
| brass.flac | A brisker railway tune. The film uses its own timed edit of this performance. |
| rings.flac | A gentler turn of the seasons. Closes the rotation. |
| oren.flac | Ten conductor lines. A warm, slightly breathless storyteller who takes his passengers very seriously. |
| pip.flac | Five replies from the ticket punch. A small whistling voice with a great deal to say. |
| yard.flac | Lever clack, whistle, rolling wheels, steam release and bell. |
| trailer-a.flac, trailer-b.flac, trailer-c.flac | The conductor’s separate narration sessions, from the opening journey through the last question. |

[Game dialogue](../site/play/content.js) doubles as captions. The [asset script](../scripts/media.mjs) contains the source in and out points, short fades, loudness treatment and file names. Run the following from the repository root with FFmpeg and libmp3lame.

```sh
node scripts/media.mjs --sound
```

This writes 23 MP3s under [site/sound/](../site/sound/). Music stays stereo. Voices and effects are summed to mono and all files are encoded at 44.1 kHz. The [browser mixer](../site/play/audio.js) streams the score, loads small samples as needed and ducks the music and wheels under dialogue. Hiding the page suspends playback.

For the film, see [the mix session](../trailer/mix.mjs), [the cue sheet](../trailer/text.mjs) and [the transcript](../site/press/transcript.txt). The film edit works from the lossless recordings. Use [Oren’s clean station line](../site/sound/oren-1.mp3) for a short preview.

[Attribution and reuse](../site/licenses/media.txt)
