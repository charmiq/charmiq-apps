// plays a recording and the notes found in it side by side: both run together from
// the same moment, and one of the two is heard, so switching between them compares
// the same passage with nothing lost in between
// ********************************************************************************
// == Constants ===================================================================
/** what of the two is heard */
export enum Heard {
  /** the recording itself */
  Recording = 'recording',
  /** the notes found in it, on the plain bar */
  Notes = 'notes'
}

// how long (seconds) a switch between the two takes: short enough to compare at
// once, long enough that neither clicks
const SWITCH_SECONDS = 0.012/*s*/;
// how far ahead (seconds) of the clock a start is scheduled, so both begin together
const START_AHEAD_SECONDS = 0.03/*s*/;

// == Player ======================================================================
export class Player {
  // the audio clock and output: made at the first play, which a browser lets sound
  // only once a person has pressed something
  private context: AudioContext | null/*not played yet*/ = null;
  private recordingGain: GainNode | null/*not played yet*/ = null;
  private notesGain: GainNode | null/*not played yet*/ = null;

  // what is played
  private recording: AudioBuffer | null/*none loaded*/ = null;
  private notes: Readonly<{ samples: Float32Array; sampleRate: number; }> | null/*none rendered*/ = null;
  private notesBuffer: AudioBuffer | null/*none rendered, or not played since*/ = null;
  private heard: Heard = Heard.Recording;

  // the two sources while playing, and where on the audio clock the recording's
  // start falls
  private sources: ReadonlyArray<AudioBufferSourceNode> = [];
  private clockAtStart = 0;
  // the position (seconds) held while not playing
  private heldPosition = 0;

  // ------------------------------------------------------------------------------
  /** @param onEnded told when playing reaches the recording's end */
  public constructor(private readonly onEnded: () => void) {/*nothing additional*/}

  // == Load ======================================================================
  /** plays `recording` from its start from here on, with no notes until some are
   *  set */
  public load(recording: AudioBuffer): void {
    this.stopSources();
    this.recording = recording;
    this.notes = null/*the previous recording's*/;
    this.notesBuffer = null/*the previous recording's*/;
    this.heldPosition = 0;
  }

  /** the notes heard beside the recording: mono `samples` at `sampleRate`, starting
   *  where the recording starts. playing goes on from where it is */
  public setNotes(samples: Float32Array, sampleRate: number): void {
    const wasPlaying = this.isPlaying();
    const position = this.position();
    this.stopSources();
    this.notes = { samples, sampleRate };
    this.notesBuffer = null/*made of the new samples when next played*/;
    this.heldPosition = position;
    if(wasPlaying) this.play();
  }

  // == Transport =================================================================
  public isPlaying(): boolean { return this.sources.length > 0; }

  /** the recording's length (seconds); 0 while none is loaded */
  public duration(): number { return this.recording?.duration ?? 0; }

  /** where playing is, or where it would start (seconds from the recording's start) */
  public position(): number {
    if(!this.context || !this.isPlaying()) return this.heldPosition;
    return Math.min(this.duration(), Math.max(0, this.context.currentTime - this.clockAtStart));
  }

  /** plays from the held position; from the start when that is the end */
  public play(): void {
    if(!this.recording || this.isPlaying()) return;
    const context = this.ensureContext();
    void context.resume();

    const from = (this.heldPosition >= (this.recording.duration - 0.05)) ? 0 : this.heldPosition;
    const startAt = context.currentTime + START_AHEAD_SECONDS;
    const sources: AudioBufferSourceNode[] = [];

    const recordingSource = context.createBufferSource();
    recordingSource.buffer = this.recording;
    recordingSource.connect(this.recordingGain!);
    recordingSource.onended = () => { if(this.sources.includes(recordingSource)) this.finish(); };
    recordingSource.start(startAt, from);
    sources.push(recordingSource);

    if(this.notes && !this.notesBuffer) {
      this.notesBuffer = context.createBuffer(1, Math.max(1, this.notes.samples.length), this.notes.sampleRate);
      this.notesBuffer.getChannelData(0).set(this.notes.samples);
    } /* else -- no notes to play, or their buffer is already made */
    if(this.notesBuffer && (from < this.notesBuffer.duration)) {
      const notesSource = context.createBufferSource();
      notesSource.buffer = this.notesBuffer;
      notesSource.connect(this.notesGain!);
      notesSource.start(startAt, from);
      sources.push(notesSource);
    } /* else -- nothing of the notes is left to play from here */

    this.sources = sources;
    this.clockAtStart = startAt - from;
  }

  /** stops, holding the position */
  public pause(): void {
    const position = this.position();
    this.stopSources();
    this.heldPosition = position;
  }

  /** moves to `seconds` from the recording's start, playing on if it was playing */
  public seek(seconds: number): void {
    const wasPlaying = this.isPlaying();
    this.stopSources();
    this.heldPosition = Math.min(this.duration(), Math.max(0, seconds));
    if(wasPlaying) this.play();
  }

  // == Heard =====================================================================
  public getHeard(): Heard { return this.heard; }

  /** switches what is heard, at once and without a gap */
  public setHeard(heard: Heard): void {
    this.heard = heard;
    if(!this.context || !this.recordingGain || !this.notesGain) return;/*not played yet: applied when the output is made*/
    const now = this.context.currentTime;
    this.recordingGain.gain.setTargetAtTime((heard === Heard.Recording) ? 1 : 0, now, SWITCH_SECONDS / 3);
    this.notesGain.gain.setTargetAtTime((heard === Heard.Notes) ? 1 : 0, now, SWITCH_SECONDS / 3);
  }

  // == Internal ==================================================================
  private ensureContext(): AudioContext {
    if(this.context) return this.context;
    this.context = new AudioContext();
    this.recordingGain = this.context.createGain();
    this.notesGain = this.context.createGain();
    this.recordingGain.gain.value = (this.heard === Heard.Recording) ? 1 : 0;
    this.notesGain.gain.value = (this.heard === Heard.Notes) ? 1 : 0;
    this.recordingGain.connect(this.context.destination);
    this.notesGain.connect(this.context.destination);
    return this.context;
  }

  private stopSources(): void {
    const sources = this.sources;
    this.sources = []/*cleared first, so a source's ending is not taken for the recording's*/;
    for(const source of sources) {
      try { source.stop(); } catch(error) { /*not started yet: dropping it is enough*/ }
      source.disconnect();
    }
  }

  // the recording played to its end
  private finish(): void {
    this.stopSources();
    this.heldPosition = this.duration();
    this.onEnded();
  }
}
