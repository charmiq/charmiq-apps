# Basic Pitch

`nmp.onnx` is the pitch model Kit Bash reads a recording with: [Basic Pitch](https://github.com/spotify/basic-pitch), a small network that hears mono audio and answers which of a piano's 88 keys are sounding, and which were just struck, 86 times a second.

| | |
|---|---|
| Source | `basic_pitch/saved_models/icassp_2022/nmp.onnx` in `spotify/basic-pitch` |
| Commit | `fa5997af0a8210982619003269994a1be25eddf3` |
| SHA-256 | `2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec` |
| License | Apache License 2.0 (`LICENSE`, `NOTICE`), Copyright 2022 Spotify AB |

The file is the one Basic Pitch publishes, unchanged. Kit Bash's `src/transcription.ts` reads it as Basic Pitch's own inference and note creation do (the same windows, the same joining of their answers, the same making of notes), written again in TypeScript, without pitch bends.

`manifest.json` declares the file as the resource `model/basic-pitch`, so it is read when a recording is first opened and never built into the Application.
