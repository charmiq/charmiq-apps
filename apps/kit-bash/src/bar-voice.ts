import { pacer, type Pause } from './pace';
import { frequencyOf } from './pitch';
import type { Note } from './transcription';

// a plain struck bar: the sound found notes are heard through, so they can be
// judged against the recording by ear. it is no instrument of the recording's: every
// bar has the same few overtones, tuned as a marimba's are, and rings longer the
// lower it is
// ********************************************************************************
// == Constants ===================================================================
// a bar's tones, the note itself first: its frequency as a multiple of the note's,
// its loudness beside the note's, and how long it rings beside the note
const PARTIALS: ReadonlyArray<Readonly<{ ratio: number; level: number; ring: number; }>> = [
  { ratio:  1, level: 1.00, ring: 1.00 },
  { ratio:  4, level: 0.30, ring: 0.35 },
  { ratio: 10, level: 0.08, ring: 0.18 }
];

// how long (seconds) middle C rings before it has faded to silence, and the keys
// over which a bar's ring halves, going up
const MIDDLE_C = 60;
const MIDDLE_C_RING_SECONDS = 1.6/*s*/;
const RING_HALVING_SEMITONES = 24;
// the shortest and longest (seconds) any bar rings
const RING_RANGE_SECONDS: Readonly<{ min: number; max: number; }> = { min: 0.15, max: 4 };

// how far a tone has faded when it counts as silent: a thousandth of its loudness
const SILENT_FRACTION = 0.001;
// the loudest sample of a rendering
const PEAK = 0.7;

// == Render ======================================================================
/** `notes` played on the plain bar: `seconds` of mono audio at `sampleRate`, its
 *  loudest moment at a fixed level however many notes sound. rendered in slices paced
 *  by `pause` */
export const renderNotes = async (notes: ReadonlyArray<Note>, sampleRate: number, seconds: number, pause: Pause): Promise<Float32Array> => {
  const samples = new Float32Array(Math.max(0, Math.ceil(seconds * sampleRate)));
  const pace = pacer(pause);
  for(const note of notes) {
    const start = Math.round(note.start * sampleRate);
    if((start < 0) || (start >= samples.length)) continue;/*struck outside the rendering*/

    const ring = Math.min(RING_RANGE_SECONDS.max, Math.max(RING_RANGE_SECONDS.min, MIDDLE_C_RING_SECONDS * Math.pow(2, (MIDDLE_C - note.pitch) / RING_HALVING_SEMITONES)));
    for(const partial of PARTIALS) {
      const frequency = frequencyOf(note.pitch) * partial.ratio;
      if(frequency >= (sampleRate / 2)) continue;/*too high for the rendering to hold*/

      // a point turning about a circle and falling toward its center: its height is
      // the tone, fading by the same fraction every sample
      const length = Math.min(samples.length - start, Math.ceil(ring * partial.ring * sampleRate));
      const fade = Math.pow(SILENT_FRACTION, 1 / (ring * partial.ring * sampleRate));
      const angle = (2 * Math.PI * frequency) / sampleRate;
      const turnX = fade * Math.cos(angle), turnY = fade * Math.sin(angle);
      let x = note.amplitude * partial.level, y = 0;
      for(let i=0; i<length; i++) {
        samples[start + i] += y;
        const nextX = (x * turnX) - (y * turnY);
        y = (x * turnY) + (y * turnX);
        x = nextX;
      }
    }
    await pace();
  }

  let loudest = 0;
  for(let i=0; i<samples.length; i++) { const level = Math.abs(samples[i]); if(level > loudest) loudest = level; }
  if(loudest <= 0) return samples/*silence: no note sounds*/;
  const gain = PEAK / loudest;
  for(let i=0; i<samples.length; i++) samples[i] *= gain;
  return samples;
};
