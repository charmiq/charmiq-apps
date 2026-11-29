# Kit Bash

*Take a recording apart to play with what it is made of. Drop in an audio file, see it as a piano roll, and hear the notes found in it beside the recording itself.*

<iframe-app height="600px" width="100%" style="border: 1px solid lightgrey;" src="charmiq://.">
</iframe-app>


## What This Is

Kit Bash opens a recording and finds the notes it plays. The recording is drawn as a spectrogram, time across and pitch up, with each found note outlined over it. Two things can then be heard from the same moment: the recording, and the found notes played on a plain struck bar. Switching between them while they play is how the finding is judged, by ear.

It suits music whose notes are struck and ring: mallet percussion, piano, plucked strings. A dense mix with voices gives notes that are much less sure.

**The recording stays on your machine.** The file is decoded and measured in the page. Nothing of it is uploaded or saved.


## In Practice

**Opening** — Drop an audio file anywhere on the Application, or press *Choose a file*. FLAC, WAV, MP3 and AAC files open; a lossless file keeps the strikes sharpest. *Open…* replaces the recording with another. A recording up to 20 minutes long is read.

**Looking** — Drag to move about the roll. Scroll to move; scroll with Control or Command to zoom the time, with Option to zoom the pitches. The *Time* and *Pitch* buttons zoom too, and *Fit* shows the whole recording. The line under the roll names the moment, the key and the frequency under the pointer.

**Listening** — Press a moment on the roll to play from there. Space plays and pauses. *Recording* and *Found notes* switch what is heard without losing the place; `S` switches too.

**Tuning the finding** — Three knobs decide what counts as a note, and the roll and the sound follow them:

| Knob | What it sets |
|---|---|
| Strike | How sure a strike must be to begin a note. Lower finds more, and more that are not there. |
| Ring | How sure a key must stay for its note to go on. |
| Shortest note | Anything shorter is left out. Lower it for fast passages. |

*Bars struck* shows how many of the notes fell on each key, from the lowest found to the highest.


## How It Works

| File | |
|---|---|
| `src/audio-file.ts` | decodes the file with the browser, as it plays and mixed to one channel for measuring |
| `src/spectrogram.ts`, `src/fft.ts` | the picture: how loud each pitch is at each moment, three rows to a key |
| `src/transcription.ts` | reads the recording with the pitch model in overlapping two-second windows, and makes notes of its answer |
| `src/pitch-model.ts` | runs the pitch model in the page on ONNX Runtime's WebAssembly build |
| `src/bar-voice.ts` | the plain struck bar the found notes are heard through |
| `src/player.ts` | plays the recording and the notes together, one of them heard |
| `src/roll-view.ts` | draws the roll |
| `model/basic-pitch/` | the pitch model, Basic Pitch, with its license |

The measuring modules (`fft`, `spectrogram`, `transcription`, `bar-voice`) touch no page: they take samples and give back numbers, in slices so the page keeps answering while they run.

The pitch model's file is a declared resource, read through `window.charmiq.resources` when a recording is first opened. Its runtime is fetched from a public CDN at the same moment. Neither request carries anything of the recording.
