import { pacer, type Pause } from './pace';

// finds the notes a recording plays, from a pitch model's reading of it. the model
// (Basic Pitch) hears two seconds of mono audio at a time and answers, for each of 86
// moments a second and each of a piano's 88 keys, how surely the key is sounding and
// how surely it was struck just then. the windows overlap, their answers are joined
// into one reading of the whole recording, and notes are made from that reading:
// each begins where a key was struck and lasts while the key goes on sounding
//
// NOTE: the windows, the joining and the note making follow Basic Pitch's own
//       inference and note creation (Copyright 2022 Spotify AB, Apache License 2.0),
//       so the model is read here as it is read there; pitch bends are left out
// SEE: ../model/basic-pitch/README.md
// ********************************************************************************
// == Constants ===================================================================
// -- Model -----------------------------------------------------------------------
/** the sample rate (Hz) of the mono audio the model hears */
export const MODEL_SAMPLE_RATE = 22050/*Hz*/;
// the samples between one moment the model answers for and the next
const FRAME_SAMPLES = 256/*samples*/;

/** the moments one window is answered for */
export const WINDOW_FRAMES = 172;
/** the samples the model hears at once: two seconds, less one moment */
export const WINDOW_SAMPLES = 43844/*samples*/;

/** the keys the model answers for: a piano's 88 */
export const KEY_COUNT = 88;
/** the lowest key the model answers for: A0 (a MIDI note number) */
export const LOWEST_KEY = 21;

// -- Windows ---------------------------------------------------------------------
// the moments two neighboring windows share. half are dropped from each end of every
// window's answer, where the model heard least of what surrounds them
const OVERLAP_FRAMES = 30;
const OVERLAP_SAMPLES = OVERLAP_FRAMES * FRAME_SAMPLES;
// the samples between one window's start and the next
const WINDOW_HOP_SAMPLES = WINDOW_SAMPLES - OVERLAP_SAMPLES;
// the moments kept of each window's answer
const KEPT_FRAMES = WINDOW_FRAMES - OVERLAP_FRAMES;

// how far (seconds) the model's moments run ahead of the recording over each
// window's worth of them: a window is a moment short of two seconds, and the model
// answers a touch early
const WINDOW_DRIFT_SECONDS = ((FRAME_SAMPLES / MODEL_SAMPLE_RATE) * (WINDOW_FRAMES - (WINDOW_SAMPLES / FRAME_SAMPLES))) + 0.0018;

// -- Notes -----------------------------------------------------------------------
// the moments a key may fall under the sounding threshold before its note has ended
const QUIET_FRAMES = 11;
// how many moments back a key's rise is measured over, to find a strike the model
// did not name
const RISE_FRAMES = 2;

/** the thresholds notes are made with unless others are given */
export const DEFAULT_NOTE_OPTIONS: NoteOptions = { onsetThreshold: 0.5, frameThreshold: 0.3, minimumFrames: 11 };

// == Types =======================================================================
/** the model's answer for one window: for each of {@link WINDOW_FRAMES} moments, each
 *  of {@link KEY_COUNT} keys (`frame * KEY_COUNT + key`), from 0 (surely not) to 1 */
export type WindowReading = Readonly<{
  /** how surely the key is sounding */
  note: Float32Array;
  /** how surely the key was struck at that moment */
  onset: Float32Array;
}>;

/** the model itself: answers for {@link WINDOW_SAMPLES} samples of mono audio at
 *  {@link MODEL_SAMPLE_RATE} */
export type ReadWindow = (samples: Float32Array) => Promise<WindowReading>;

/** the model's answer for a whole recording, as {@link WindowReading} over
 *  {@link frameCount} moments ({@link frameSeconds} gives each one's time) */
export type Reading = Readonly<{
  frameCount: number;
  note: Float32Array;
  onset: Float32Array;
}>;

/** what makes a note of a reading */
export type NoteOptions = Readonly<{
  /** how surely (0 to 1) a key must have been struck to begin a note */
  onsetThreshold: number;
  /** how surely (0 to 1) a key must go on sounding for its note to last */
  frameThreshold: number;
  /** the moments a note must outlast; a shorter one is left out */
  minimumFrames: number;
}>;

/** a note a recording plays */
export type Note = Readonly<{
  /** when it is struck and when it stops sounding (seconds from the recording's start) */
  start: number;
  end: number;
  /** its key (a MIDI note number) */
  pitch: number;
  /** how surely it sounds, averaged over its length (0 to 1): louder notes are surer */
  amplitude: number;
}>;

// == Reading =====================================================================
/** the time (seconds from the recording's start) of a moment of a {@link Reading} */
export const frameSeconds = (frame: number): number =>
  ((frame * FRAME_SAMPLES) / MODEL_SAMPLE_RATE) - (WINDOW_DRIFT_SECONDS * Math.floor(frame / WINDOW_FRAMES));

/** the model's reading of mono `samples` at {@link MODEL_SAMPLE_RATE}, one window
 *  after another, paced by `pause`. `onProgress` hears how much is read, from 0 to 1 */
export const readRecording = async (samples: Float32Array, readWindow: ReadWindow, pause: Pause, onProgress: (done: number) => void): Promise<Reading> => {
  // the first window starts half an overlap before the recording, so the moments
  // dropped from its start are silence, not music
  const lead = OVERLAP_SAMPLES / 2;
  const windowCount = Math.ceil((samples.length + lead) / WINDOW_HOP_SAMPLES);
  const note = new Float32Array(windowCount * KEPT_FRAMES * KEY_COUNT), onset = new Float32Array(note.length);

  const pace = pacer(pause);
  const dropped = OVERLAP_FRAMES / 2;
  for(let index=0; index<windowCount; index++) {
    const window = new Float32Array(WINDOW_SAMPLES)/*silence past either end*/;
    const from = (index * WINDOW_HOP_SAMPLES) - lead;
    const first = Math.max(0, -from), last = Math.min(WINDOW_SAMPLES, samples.length - from);
    if(last > first) window.set(samples.subarray(from + first, from + last), first);

    const reading = await readWindow(window);
    if((reading.note.length < (WINDOW_FRAMES * KEY_COUNT)) || (reading.onset.length < (WINDOW_FRAMES * KEY_COUNT))) throw new Error(`The pitch model answered ${reading.note.length} values for a window, not ${WINDOW_FRAMES * KEY_COUNT}.`);
    note.set(reading.note.subarray(dropped * KEY_COUNT, (dropped + KEPT_FRAMES) * KEY_COUNT), index * KEPT_FRAMES * KEY_COUNT);
    onset.set(reading.onset.subarray(dropped * KEY_COUNT, (dropped + KEPT_FRAMES) * KEY_COUNT), index * KEPT_FRAMES * KEY_COUNT);

    onProgress((index + 1) / windowCount);
    await pace();
  }

  // the last window runs past the recording: only the moments the recording reaches
  const frameCount = Math.min(windowCount * KEPT_FRAMES, Math.floor((samples.length / WINDOW_HOP_SAMPLES) * KEPT_FRAMES));
  return { frameCount, note: note.subarray(0, frameCount * KEY_COUNT), onset: onset.subarray(0, frameCount * KEY_COUNT) };
};

// == Notes =======================================================================
/** the notes a reading holds, the earliest first and the lowest first among those
 *  struck together */
export const notesOf = (reading: Reading, options: NoteOptions): ReadonlyArray<Note> => {
  const { frameCount, note } = reading;
  const { onsetThreshold, frameThreshold, minimumFrames } = options;
  if(frameCount < 3) return []/*too short to hold a note*/;

  const strikes = strikesOf(reading);
  // what of each key's sounding no note has claimed yet
  const unclaimed = new Float32Array(note);
  const claim = (frame: number, key: number): void => {
    unclaimed[(frame * KEY_COUNT) + key] = 0;
    if(key < (KEY_COUNT - 1)) unclaimed[(frame * KEY_COUNT) + key + 1] = 0;
    if(key > 0) unclaimed[(frame * KEY_COUNT) + key - 1] = 0;
  };

  const notes: Note[] = [];
  const add = (startFrame: number, endFrame: number, key: number): void => {
    if((endFrame - startFrame) <= minimumFrames) return;/*too short to be a note*/
    let sum = 0;
    for(let frame=startFrame; frame<endFrame; frame++) sum += note[(frame * KEY_COUNT) + key];
    notes.push({ start: frameSeconds(startFrame), end: frameSeconds(endFrame), pitch: key + LOWEST_KEY, amplitude: sum / (endFrame - startFrame) });
  };

  // -- Struck Notes --------------------------------------------------------------
  // every strike that stands out from the moments beside it, the latest first: its
  // note lasts until its key has stayed quiet for a while
  for(let start=frameCount - 2; start>=1; start--) {
    for(let key=KEY_COUNT - 1; key>=0; key--) {
      const strike = strikes[(start * KEY_COUNT) + key];
      if((strike < onsetThreshold) || (strike <= strikes[((start - 1) * KEY_COUNT) + key]) || (strike <= strikes[((start + 1) * KEY_COUNT) + key])) continue;

      let frame = start + 1, quiet = 0;
      while((frame < (frameCount - 1)) && (quiet < QUIET_FRAMES)) {
        if(unclaimed[(frame * KEY_COUNT) + key] < frameThreshold) quiet++;
        else quiet = 0;
        frame++;
      }
      const end = frame - quiet;
      if((end - start) <= minimumFrames) continue;/*too short: its sounding stays unclaimed*/

      for(let claimed=start; claimed<end; claimed++) claim(claimed, key);
      add(start, end, key);
    }
  }

  // -- Unstruck Notes ------------------------------------------------------------
  // what still sounds with no strike found for it, the surest moment first: its note
  // spreads both ways from that moment until its key has stayed quiet for a while
  //
  // NOTE: claiming only ever silences a moment, so the surest unclaimed moment is
  //       always the next one of this order that is still unclaimed
  const sounding: number[] = [];
  for(let index=0; index<unclaimed.length; index++) { if(unclaimed[index] > frameThreshold) sounding.push(index); }
  sounding.sort((a, b) => (unclaimed[b] - unclaimed[a]) || (a - b));
  for(const index of sounding) {
    if(unclaimed[index] <= frameThreshold) continue;/*claimed since*/
    const middle = Math.floor(index / KEY_COUNT), key = index % KEY_COUNT;
    unclaimed[index] = 0;

    let frame = middle + 1, quiet = 0;
    while((frame < (frameCount - 1)) && (quiet < QUIET_FRAMES)) {
      if(unclaimed[(frame * KEY_COUNT) + key] < frameThreshold) quiet++;
      else quiet = 0;
      claim(frame, key);
      frame++;
    }
    const end = frame - 1 - quiet;

    frame = middle - 1; quiet = 0;
    while((frame > 0) && (quiet < QUIET_FRAMES)) {
      if(unclaimed[(frame * KEY_COUNT) + key] < frameThreshold) quiet++;
      else quiet = 0;
      claim(frame, key);
      frame--;
    }
    const start = frame + 1 + quiet;

    add(start, end, key);
  }

  return notes.sort((a, b) => (a.start - b.start) || (a.pitch - b.pitch));
};

// how surely each key was struck at each moment: the model's own answer, or where it
// is surer, how sharply the key's sounding rose over the moments before
const strikesOf = (reading: Reading): Float32Array => {
  const { frameCount, note, onset } = reading;
  let surestOnset = 0;
  for(let index=0; index<onset.length; index++) { if(onset[index] > surestOnset) surestOnset = onset[index]; }

  const rise = new Float32Array(note.length);
  let sharpestRise = 0;
  for(let frame=RISE_FRAMES; frame<frameCount; frame++) {
    for(let key=0; key<KEY_COUNT; key++) {
      const index = (frame * KEY_COUNT) + key;
      let least = Infinity;
      for(let back=1; back<=RISE_FRAMES; back++) least = Math.min(least, note[index] - note[index - (back * KEY_COUNT)]);
      if(least <= 0) continue;/*not rising*/
      rise[index] = least;
      if(least > sharpestRise) sharpestRise = least;
    }
  }

  const strikes = new Float32Array(onset);
  if(sharpestRise <= 0) return strikes/*no key rises: the model's answer alone*/;
  // the rises are scaled so the sharpest counts as the model's surest strike
  for(let index=0; index<strikes.length; index++) strikes[index] = Math.max(strikes[index], (surestOnset * rise[index]) / sharpestRise);
  return strikes;
};
