// pitches as MIDI note numbers (69 is A4, 440 Hz; 60 is C4): their frequencies and
// their names
// ********************************************************************************
// == Constants ===================================================================
/** the MIDI note number of A4, the pitch the scale is tuned from */
const TUNING_MIDI = 69;
/** A4's frequency (Hz) */
const TUNING_HZ = 440;

export const SEMITONES_PER_OCTAVE = 12;

// the name of each pitch class, from C
const PITCH_CLASS_NAMES: ReadonlyArray<string> = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

// == Frequency ===================================================================
/** the frequency (Hz) of a pitch; a fractional pitch lies between two keys */
export const frequencyOf = (midi: number): number => TUNING_HZ * Math.pow(2, (midi - TUNING_MIDI) / SEMITONES_PER_OCTAVE);

/** the pitch a frequency (Hz) sounds at, fractional between two keys */
export const midiOf = (frequency: number): number => TUNING_MIDI + (SEMITONES_PER_OCTAVE * Math.log2(frequency / TUNING_HZ));

// == Name ========================================================================
/** whether a key is a C, the first of its octave */
export const isOctaveStart = (midi: number): boolean => (((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE) < 1;

/** a key's name with its octave, `C4` for 60 */
export const pitchName = (midi: number): string => {
  const key = Math.round(midi);
  const pitchClass = ((key % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  return `${PITCH_CLASS_NAMES[pitchClass]}${Math.floor(key / SEMITONES_PER_OCTAVE) - 1}`;
};
