import { createFft } from './fft';
import { pacer, type Pause } from './pace';
import { frequencyOf, midiOf } from './pitch';

// a recording as a picture: how loud each pitch sounds at each moment. its rows are
// pitches, a few to each key of a piano and on above the piano's top, so a bar's
// overtones show beside its note; its columns are moments a few hundredths of a
// second apart
// ********************************************************************************
// == Constants ===================================================================
// the samples each column is measured over. long enough to tell two low keys apart,
// so a strike is smeared over about this long
const WINDOW_SIZE = 4096/*samples*/;
// the samples between one column and the next
const HOP_SIZE = 512/*samples*/;

// the lowest key drawn: A0, a piano's lowest
const LOWEST_MIDI = 21;
const ROWS_PER_SEMITONE = 3;
// how much of the frequencies a recording can hold is drawn: the top is left off,
// where resampling has already thinned it
const HIGHEST_FRACTION = 0.95;

// the quietest level told apart (dB under a full-scale tone); anything quieter is
// the same silence
const FLOOR_DB = -90/*dB*/;
/** the loudest value of {@link Spectrogram.levels}: a full-scale tone */
export const LEVEL_MAX = 255;

// == Types =======================================================================
/** how loud each pitch sounds at each moment of a recording */
export type Spectrogram = Readonly<{
  /** the columns: moments {@link frameSeconds} apart, the first at the recording's
   *  start */
  frameCount: number;
  /** the seconds between one column and the next */
  frameSeconds: number;

  /** the rows: pitches {@link rowsPerSemitone} to a key, the lowest first */
  rowCount: number;
  rowsPerSemitone: number;
  /** the key the lowest rows are centered on (a MIDI note number) */
  lowestMidi: number;

  /** each column's rows, one column after another (`frame * rowCount + row`): 0 is
   *  silence, {@link LEVEL_MAX} a full-scale tone, evenly spaced in decibels between */
  levels: Uint8Array;
}>;

// == Rows ========================================================================
/** the pitch a row is centered on, fractional between two keys */
export const rowMidi = (spectrogram: Pick<Spectrogram, 'lowestMidi' | 'rowsPerSemitone'>, row: number): number =>
  spectrogram.lowestMidi + ((row - ((spectrogram.rowsPerSemitone - 1) / 2)) / spectrogram.rowsPerSemitone);

/** the row a pitch falls on, fractional between two rows */
export const midiRow = (spectrogram: Pick<Spectrogram, 'lowestMidi' | 'rowsPerSemitone'>, midi: number): number =>
  ((midi - spectrogram.lowestMidi) * spectrogram.rowsPerSemitone) + ((spectrogram.rowsPerSemitone - 1) / 2);

// == Spectrogram =================================================================
/** the picture of mono `samples` at `sampleRate`, measured in slices paced by
 *  `pause`. `onProgress` hears how much is measured, from 0 to 1 */
export const spectrogramOf = async (samples: Float32Array, sampleRate: number, pause: Pause, onProgress: (done: number) => void): Promise<Spectrogram> => {
  const geometry = { lowestMidi: LOWEST_MIDI, rowsPerSemitone: ROWS_PER_SEMITONE };
  const highestMidi = Math.floor(midiOf((sampleRate / 2) * HIGHEST_FRACTION));
  const rowCount = Math.max(1, ((highestMidi - LOWEST_MIDI) + 1) * ROWS_PER_SEMITONE);
  const frameCount = Math.ceil(samples.length / HOP_SIZE);

  // the transform's bins each row reads: every bin its band holds, or where the band
  // is narrower than a bin, the two bins about its center and how far between them
  const binHz = sampleRate / WINDOW_SIZE;
  const firstBin = new Uint16Array(rowCount), lastBin = new Uint16Array(rowCount);
  const between = new Float32Array(rowCount);
  for(let row=0; row<rowCount; row++) {
    const center = rowMidi(geometry, row);
    const halfBand = 1 / (2 * ROWS_PER_SEMITONE);
    const lowest = Math.ceil(frequencyOf(center - halfBand) / binHz), highest = Math.floor(frequencyOf(center + halfBand) / binHz);
    if(highest >= lowest) { firstBin[row] = lowest; lastBin[row] = highest; between[row] = -1/*reads whole bins*/; continue; }

    const position = frequencyOf(center) / binHz;
    firstBin[row] = Math.floor(position); lastBin[row] = Math.floor(position) + 1; between[row] = position - Math.floor(position);
  }

  // a window that fades each block in and out, so its edges add no frequencies of
  // their own
  const fade = new Float32Array(WINDOW_SIZE);
  for(let i=0; i<WINDOW_SIZE; i++) fade[i] = 0.5 - (0.5 * Math.cos((2 * Math.PI * i) / WINDOW_SIZE));
  // the power a full-scale tone measures under that window
  const fullScalePower = Math.pow(WINDOW_SIZE / 4, 2);

  const fft = createFft(WINDOW_SIZE);
  const real = new Float32Array(WINDOW_SIZE), imaginary = new Float32Array(WINDOW_SIZE);
  const power = new Float32Array((WINDOW_SIZE / 2) + 1);
  const levels = new Uint8Array(frameCount * rowCount);
  const pace = pacer(pause);
  for(let frame=0; frame<frameCount; frame++) {
    // the block is centered on the column's moment; past either end it reads silence
    const blockStart = (frame * HOP_SIZE) - (WINDOW_SIZE / 2);
    for(let i=0; i<WINDOW_SIZE; i++) {
      const index = blockStart + i;
      real[i] = ((index >= 0) && (index < samples.length)) ? samples[index] * fade[i] : 0;
      imaginary[i] = 0;
    }
    fft.transform(real, imaginary);
    for(let bin=0; bin<power.length; bin++) power[bin] = (real[bin] * real[bin]) + (imaginary[bin] * imaginary[bin]);

    const columnStart = frame * rowCount;
    for(let row=0; row<rowCount; row++) {
      let loudest = 0;
      if(between[row] < 0) { for(let bin=firstBin[row]; bin<=lastBin[row]; bin++) { if(power[bin] > loudest) loudest = power[bin]; } }
      else loudest = power[firstBin[row]] + ((power[lastBin[row]] - power[firstBin[row]]) * between[row]);

      const decibels = (loudest > 0) ? 10 * Math.log10(loudest / fullScalePower) : FLOOR_DB;
      levels[columnStart + row] = Math.round(LEVEL_MAX * Math.min(1, Math.max(0, (decibels - FLOOR_DB) / -FLOOR_DB)));
    }

    onProgress((frame + 1) / frameCount);
    await pace();
  }

  return { frameCount, frameSeconds: HOP_SIZE / sampleRate, rowCount, rowsPerSemitone: ROWS_PER_SEMITONE, lowestMidi: LOWEST_MIDI, levels };
};
