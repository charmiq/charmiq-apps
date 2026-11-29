import { MODEL_SAMPLE_RATE } from './transcription';

// an audio file a person hands the page, decoded by the browser where it is: its
// bytes are read in the page and sent nowhere
// ********************************************************************************
// == Constants ===================================================================
// the largest file (bytes) decoded, and the longest recording (seconds) kept. a
// decoded recording is held whole in memory, a few hundred megabytes at this length
const FILE_BYTES_MAX = 400_000_000/*bytes*/;
const RECORDING_SECONDS_MAX = 20 * 60/*s*/;

// the sample rate (Hz) a file is decoded at, for playing
const PLAYBACK_SAMPLE_RATE = 44100/*Hz*/;

// == Types =======================================================================
/** a decoded audio file */
export type Recording = Readonly<{
  /** the file's name, as the person's machine names it */
  name: string;
  /** its length (seconds) */
  seconds: number;
  /** the recording as it plays: every channel, at the rate it was decoded at */
  audio: AudioBuffer;
  /** the recording as it is measured: its channels mixed to one, at
   *  {@link MODEL_SAMPLE_RATE} */
  samples: Float32Array;
}>;

// == Decode ======================================================================
/** the recording a file holds. rejects, saying why in a sentence a person can act
 *  on, when the file is too large, too long or not audio the browser can decode */
export const decodeAudioFile = async (file: File): Promise<Recording> => {
  if(file.size > FILE_BYTES_MAX) throw new Error(`"${file.name}" is ${Math.round(file.size / 1_000_000)} MB. The largest file read is ${FILE_BYTES_MAX / 1_000_000} MB.`);

  let audio: AudioBuffer;
  try { audio = await new OfflineAudioContext(1, 1, PLAYBACK_SAMPLE_RATE).decodeAudioData(await file.arrayBuffer()); }
  catch(error) { throw new Error(`"${file.name}" is not audio this browser can decode (${(error as Error).message || 'no reason given'}). FLAC, WAV, MP3 and AAC files usually are.`); }
  if(audio.duration > RECORDING_SECONDS_MAX) throw new Error(`"${file.name}" is ${Math.round(audio.duration / 60)} minutes long. The longest recording read is ${RECORDING_SECONDS_MAX / 60} minutes.`);

  // the browser mixes the channels to one and resamples, as it does when it plays
  const mixer = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * MODEL_SAMPLE_RATE)), MODEL_SAMPLE_RATE);
  const source = mixer.createBufferSource();
  source.buffer = audio;
  source.connect(mixer.destination);
  source.start();
  const mixed = await mixer.startRendering();

  return { name: file.name, seconds: audio.duration, audio, samples: mixed.getChannelData(0) };
};
