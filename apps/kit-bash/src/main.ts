import type { CharmIQAPI } from '../../../shared/charmiq';
import { decodeAudioFile, type Recording } from './audio-file';
import { renderNotes } from './bar-voice';
import type { Pause } from './pace';
import { frequencyOf, isOctaveStart, pitchName } from './pitch';
import { createPitchModel, PITCH_MODEL_RESOURCE } from './pitch-model';
import { Player, Heard } from './player';
import { clockOf, RollView, type RollHover } from './roll-view';
import { spectrogramOf } from './spectrogram';
import { frameSeconds, notesOf, readRecording, type Note, type NoteOptions, type ReadWindow, type Reading, DEFAULT_NOTE_OPTIONS, MODEL_SAMPLE_RATE } from './transcription';

// entry point -- takes a recording a person hands the page, shows it, finds its
// notes and lets the two be heard side by side
//
// Data flow
//   a dropped or chosen file
//       -> decodeAudioFile -> Recording (as it plays, and as it is measured)
//       -> spectrogramOf   -> RollView (the picture)
//       -> readRecording   -> Reading (the pitch model's answer, kept)
//   Reading + the knobs' NoteOptions
//       -> notesOf     -> RollView (the notes), the panel's figures
//       -> renderNotes -> Player (the notes as sound, beside the recording)
// ********************************************************************************
// == Constants ===================================================================
// what the stage shows
enum Stage {
  /** nothing opened yet: the place to drop a file */
  Empty = 'empty',
  /** a file is being decoded and measured */
  Working = 'working',
  /** the recording's roll and what was found in it */
  Ready = 'ready'
}

// how long (ms) the knobs rest before the notes are made again
const KNOB_REST_MILLIS = 120/*ms*/;

// == Globals =====================================================================
const charmiqGlobal: CharmIQAPI | undefined = window.charmiq;

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const appEl = element('app');
const fileNameEl = element('fileName');
const transportEl = element('transport');
const playButton = element<HTMLButtonElement>('playButton');
const clockEl = element('clock');
const hearRecordingButton = element<HTMLButtonElement>('hearRecording');
const hearNotesButton = element<HTMLButtonElement>('hearNotes');
const viewToolsEl = element('viewTools');
const noticeEl = element('notice');
const noticeTextEl = element('noticeText');
const noticeRetryButton = element<HTMLButtonElement>('noticeRetry');
const dropEl = element('drop');
const fileInput = element<HTMLInputElement>('fileInput');
const workingEl = element('working');
const workingTextEl = element('workingText');
const workingMeterEl = element('workingMeter');
const workingFillEl = element('workingFill');
const rollPaneEl = element('rollPane');
const panelEl = element('panel');
const noteCountEl = element('noteCount');
const noteRangeEl = element('noteRange');
const onsetKnob = element<HTMLInputElement>('onsetKnob');
const frameKnob = element<HTMLInputElement>('frameKnob');
const lengthKnob = element<HTMLInputElement>('lengthKnob');
const barsEl = element('bars');
const hoverEl = element('hover');
const workEl = element('work');

// == State =======================================================================
// what is open: the recording, and the pitch model's reading of it once it has one
let recording: Recording | null/*nothing opened*/ = null;
let reading: Reading | null/*not read yet*/ = null;
let stage = Stage.Empty;

// counts the files opened and the times notes were made: work begun for an earlier
// one finds the count moved on and stops
let openCount = 0;
let makeCount = 0;

// the pitch model, started when first needed and kept; forgotten when it fails to
// start, so it is started again when next needed
let pitchModel: Promise<ReadWindow> | null/*not started*/ = null;
// what the notice's Try again does
let retry: (() => void) | null/*nothing to try again*/ = null;

let knobTimer: ReturnType<typeof setTimeout> | null/*the knobs are at rest*/ = null;

// == Create Instances ============================================================
const player = new Player(() => showPlaying());
const roll = new RollView(element<HTMLCanvasElement>('roll'), {
  onSeek: seconds => { player.seek(seconds); showPosition(); },
  onHover: hover => showHover(hover)
});

// == Pace ========================================================================
// hands the page back between slices of long work, through a message to itself: a
// timer would be slowed to a crawl while the page is in the background
const pause: Pause = () => new Promise(resolve => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
  channel.port2.postMessage(null/*nothing to say: its arrival is the signal*/);
});

// == Stage =======================================================================
const showStage = (next: Stage): void => {
  stage = next;
  dropEl.hidden = (next !== Stage.Empty);
  workingEl.hidden = (next !== Stage.Working);
  rollPaneEl.hidden = (next !== Stage.Ready);
  panelEl.hidden = (next !== Stage.Ready);
  transportEl.hidden = (next !== Stage.Ready);
  viewToolsEl.hidden = (next !== Stage.Ready);
};

// what is being decoded or measured, and how far along (0 to 1) it is, where that
// can be told
const showWorking = (text: string, done: number | null/*cannot be told*/): void => {
  workingTextEl.textContent = text;
  workingMeterEl.hidden = (done === null);
  if(done === null) return;
  const percent = Math.round(done * 100);
  if(workingMeterEl.getAttribute('aria-valuenow') === String(percent)) return;/*already shown*/
  workingMeterEl.setAttribute('aria-valuenow', String(percent));
  workingFillEl.style.width = `${percent}%`;
};

// what is being worked on while the roll is already shown; empty when nothing is
const showWork = (text: string): void => { if(workEl.textContent !== text) workEl.textContent = text; };

// == Notice ======================================================================
/** says why something could not be done; `again`, when given, is offered as Try
 *  again */
const showNotice = (text: string, again: (() => void) | null/*nothing to try again*/): void => {
  noticeTextEl.textContent = text;
  retry = again;
  noticeRetryButton.hidden = (again === null);
  noticeEl.hidden = false;
};

const hideNotice = (): void => { noticeEl.hidden = true; retry = null/*dismissed with the notice*/; };

// == Open ========================================================================
/** opens a file as the recording: decodes it, draws it, then finds its notes. a
 *  file that cannot be opened leaves what was open as it was */
const open = async (file: File): Promise<void> => {
  const opening = ++openCount;
  const stageBefore = stage;
  hideNotice();
  player.pause();
  showPlaying();
  showStage(Stage.Working);
  showWorking(`Decoding ${file.name}…`, null/*the browser does not say how far along it is*/);

  let decoded: Recording;
  try { decoded = await decodeAudioFile(file); }
  catch(error) {
    if(opening !== openCount) return;/*another file was opened since*/
    showStage(stageBefore);
    showNotice((error as Error).message, null/*the same file would fail the same way*/);
    return;
  }
  if(opening !== openCount) return;/*another file was opened since*/

  recording = decoded;
  reading = null/*the previous recording's*/;
  makeCount++/*notes being made for the previous recording stop*/;
  player.load(decoded.audio);
  player.setHeard(Heard.Recording);
  roll.setRecording(decoded.seconds);
  fileNameEl.textContent = decoded.name;
  fileNameEl.title = decoded.name;
  fileNameEl.hidden = false;
  showHeard();
  showNotes([]);
  showPosition();

  showWorking('Measuring the recording…', 0);
  const spectrogram = await spectrogramOf(decoded.samples, MODEL_SAMPLE_RATE, pause, done => showWorking('Measuring the recording…', done));
  if(opening !== openCount) return;/*another file was opened since*/
  showStage(Stage.Ready);
  roll.setSpectrogram(spectrogram);

  await listen(opening);
};

/** reads the open recording with the pitch model, then makes its notes */
const listen = async (opening: number): Promise<void> => {
  if(!recording) return;
  const samples = recording.samples;

  showWork('Starting the pitch model…');
  let readWindow: ReadWindow;
  try { readWindow = await startPitchModel(); }
  catch(error) {
    if(opening !== openCount) return;/*another file was opened since*/
    showWork('');
    showNotice(`The pitch model could not start, so no notes are found: ${(error as Error).message}`, () => { void listen(opening); });
    return;
  }
  if(opening !== openCount) return;/*another file was opened since*/

  let read: Reading;
  try { read = await readRecording(samples, readWindow, pause, done => showWork(`Listening for notes… ${Math.round(done * 100)}%`)); }
  catch(error) {
    if(opening !== openCount) return;/*another file was opened since*/
    showWork('');
    showNotice(`The pitch model stopped while listening, so no notes are found: ${(error as Error).message}`, () => { void listen(opening); });
    return;
  }
  if(opening !== openCount) return;/*another file was opened since*/

  reading = read;
  await makeNotes();
};

// the pitch model, started on the first call and shared by every later one
const startPitchModel = (): Promise<ReadWindow> => {
  if(pitchModel) return pitchModel;
  const starting = (async () => {
    if(!charmiqGlobal?.resources) throw new Error('Kit Bash reads its pitch model through CharmIQ. Open it in a CharmIQ document.');
    return createPitchModel(await charmiqGlobal.resources.bytes(PITCH_MODEL_RESOURCE));
  })();
  pitchModel = starting;
  starting.catch(() => { if(pitchModel === starting) pitchModel = null/*started again when next needed*/; });
  return starting;
};

// == Notes =======================================================================
// the thresholds the knobs are set to
const knobOptions = (): NoteOptions => ({ onsetThreshold: Number(onsetKnob.value), frameThreshold: Number(frameKnob.value), minimumFrames: Number(lengthKnob.value) });

const showKnobs = (): void => {
  element('onsetValue').textContent = Number(onsetKnob.value).toFixed(2);
  element('frameValue').textContent = Number(frameKnob.value).toFixed(2);
  element('lengthValue').textContent = `${Math.round(frameSeconds(Number(lengthKnob.value)) * 1000)} ms`;
};

/** makes the notes of the open recording's reading with the knobs' thresholds, shows
 *  them, and renders them to be heard */
const makeNotes = async (): Promise<void> => {
  if(!recording || !reading) return;/*nothing read to make notes of*/
  const making = ++makeCount;
  const seconds = recording.seconds;

  const notes = notesOf(reading, knobOptions());
  roll.setNotes(notes);
  showNotes(notes);

  showWork('Rendering the found notes…');
  const samples = await renderNotes(notes, MODEL_SAMPLE_RATE, seconds, pause);
  if(making !== makeCount) return;/*notes were made again since, or another file opened*/
  player.setNotes(samples, MODEL_SAMPLE_RATE);
  hearNotesButton.disabled = false;
  showWork('');
  showPlaying();
};

// how many notes were found, the keys they span and how many fell on each key
const showNotes = (notes: ReadonlyArray<Note>): void => {
  barsEl.replaceChildren();
  element('barsLowest').textContent = '';
  element('barsHighest').textContent = '';
  if(notes.length < 1) {
    noteCountEl.textContent = '—';
    noteRangeEl.textContent = reading ? 'No notes with these settings.' : 'Not listened to yet.';
    return;
  } /* else -- there are notes to count */

  let lowest = Infinity, highest = -Infinity;
  const counts = new Map<number, number>();
  for(const note of notes) {
    lowest = Math.min(lowest, note.pitch);
    highest = Math.max(highest, note.pitch);
    counts.set(note.pitch, (counts.get(note.pitch) ?? 0) + 1);
  }
  noteCountEl.textContent = notes.length.toLocaleString();
  noteRangeEl.textContent = `on ${counts.size} keys, ${pitchName(lowest)} to ${pitchName(highest)}`;

  const most = Math.max(...counts.values());
  for(let pitch=lowest; pitch<=highest; pitch++) {
    const count = counts.get(pitch) ?? 0;
    const bar = document.createElement('span');
    bar.className = isOctaveStart(pitch) ? 'bar-count is-octave' : 'bar-count';
    bar.style.height = `${(count / most) * 100}%`;
    bar.title = `${pitchName(pitch)}: ${count.toLocaleString()} ${count === 1 ? 'note' : 'notes'}`;
    barsEl.append(bar);
  }
  element('barsLowest').textContent = pitchName(lowest);
  element('barsHighest').textContent = pitchName(highest);
};

// == Transport ===================================================================
// the play button and the clock as playing is now, and the roll's position while it
// goes on
const showPlaying = (): void => {
  const playing = player.isPlaying();
  playButton.querySelector('.icon-play')!.toggleAttribute('hidden', playing);
  playButton.querySelector('.icon-pause')!.toggleAttribute('hidden', !playing);
  playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  showPosition();
  if(playing) requestAnimationFrame(followPlaying);
};

const followPlaying = (): void => {
  if(!player.isPlaying()) return;/*paused or ended: the last position stays shown*/
  showPosition();
  requestAnimationFrame(followPlaying);
};

const showPosition = (): void => {
  const position = player.position();
  roll.setPlayhead(position, player.isPlaying());
  const clock = `${clockOf(position, false)} / ${clockOf(player.duration(), false)}`;
  if(clockEl.textContent !== clock) clockEl.textContent = clock;
};

const togglePlaying = (): void => {
  if(stage !== Stage.Ready) return;
  if(player.isPlaying()) player.pause();
  else player.play();
  showPlaying();
};

const showHeard = (): void => {
  hearRecordingButton.setAttribute('aria-checked', String(player.getHeard() === Heard.Recording));
  hearNotesButton.setAttribute('aria-checked', String(player.getHeard() === Heard.Notes));
};

const hear = (heard: Heard): void => {
  if((heard === Heard.Notes) && hearNotesButton.disabled) return;/*no notes rendered to hear*/
  player.setHeard(heard);
  showHeard();
};

// == Hover =======================================================================
// the moment and the pitch under the pointer
const showHover = (hover: RollHover | null/*the pointer is not over the roll*/): void => {
  hoverEl.textContent = hover ? `${clockOf(hover.seconds, true)}   ${pitchName(hover.midi)}   ${Math.round(frequencyOf(hover.midi))} Hz` : '';
};

// == Wire ========================================================================
// -- Files -----------------------------------------------------------------------
element('chooseButton').addEventListener('click', () => fileInput.click());
element('openButton').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  fileInput.value = ''/*so choosing the same file again is a change*/;
  if(file) void open(file);
});

appEl.addEventListener('dragover', event => { event.preventDefault(); appEl.classList.add('is-dropping'); });
appEl.addEventListener('dragleave', event => { if(event.target === appEl) appEl.classList.remove('is-dropping'); });
appEl.addEventListener('drop', event => {
  event.preventDefault();
  appEl.classList.remove('is-dropping');
  const file = event.dataTransfer?.files?.[0];
  if(file) void open(file);
});

// -- Notice ----------------------------------------------------------------------
element('noticeDismiss').addEventListener('click', hideNotice);
noticeRetryButton.addEventListener('click', () => { const again = retry; hideNotice(); again?.(); });

// -- Transport -------------------------------------------------------------------
playButton.addEventListener('click', togglePlaying);
hearRecordingButton.addEventListener('click', () => hear(Heard.Recording));
hearNotesButton.addEventListener('click', () => hear(Heard.Notes));

document.addEventListener('keydown', event => {
  if((event.target instanceof HTMLInputElement) || event.metaKey || event.ctrlKey || event.altKey) return;/*a knob's own keys, or a shortcut of the browser's*/
  if(event.key === ' ') { event.preventDefault(); togglePlaying(); }
  else if((event.key === 's') || (event.key === 'S')) hear((player.getHeard() === Heard.Recording) ? Heard.Notes : Heard.Recording);
});

// -- View ------------------------------------------------------------------------
element('timeOut').addEventListener('click', () => roll.zoomTime(1.5));
element('timeIn').addEventListener('click', () => roll.zoomTime(1 / 1.5));
element('pitchOut').addEventListener('click', () => roll.zoomPitch(1.5));
element('pitchIn').addEventListener('click', () => roll.zoomPitch(1 / 1.5));
element('fitButton').addEventListener('click', () => roll.fit());
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => roll.refreshPalette());

// -- Knobs -----------------------------------------------------------------------
// the notes are made again once the knobs have rested a moment
for(const knob of [onsetKnob, frameKnob, lengthKnob]) {
  knob.addEventListener('input', () => {
    showKnobs();
    if(knobTimer) clearTimeout(knobTimer);
    knobTimer = setTimeout(() => { knobTimer = null/*at rest*/; void makeNotes(); }, KNOB_REST_MILLIS);
  });
}

// == Init ========================================================================
onsetKnob.value = String(DEFAULT_NOTE_OPTIONS.onsetThreshold);
frameKnob.value = String(DEFAULT_NOTE_OPTIONS.frameThreshold);
lengthKnob.value = String(DEFAULT_NOTE_OPTIONS.minimumFrames);
showKnobs();
showStage(Stage.Empty);
