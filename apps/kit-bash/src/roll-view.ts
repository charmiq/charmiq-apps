import { isOctaveStart, pitchName } from './pitch';
import { midiRow, rowMidi, type Spectrogram, LEVEL_MAX } from './spectrogram';
import type { Note } from './transcription';

// the recording drawn as a piano roll: its spectrogram (time across, pitch up) with
// the found notes over it as outlined bars and the playing position as a line. a
// person drags to move about it, scrolls to move or zoom, and presses a moment to
// play from there
// ********************************************************************************
// == Constants ===================================================================
// -- Layout (CSS pixels) ---------------------------------------------------------
// the strip of key names down the left, and of times along the bottom
const GUTTER_WIDTH = 40/*px*/;
const RULER_HEIGHT = 20/*px*/;
// the least a time label's tick stands from the next
const TICK_GAP_MIN = 72/*px*/;
// how far a press may move and still be a press, not a drag
const PRESS_SLOP = 4/*px*/;

// -- View ------------------------------------------------------------------------
// the seconds across the view when a recording is first shown
const INITIAL_VIEW_SECONDS = 20/*s*/;
// the closest the view zooms in: the seconds across it, and the keys up it
const VIEW_SECONDS_MIN = 1/*s*/;
const VIEW_SEMITONES_MIN = 12;
// where across the view (a fraction of its width) the playing position is set when
// the view turns a page to follow it, and the fraction past which it turns
const FOLLOW_LEAD = 0.1;
const FOLLOW_TURN = 0.9;

// the times a ruler tick may stand apart (seconds), the finest first
const TICK_SECONDS: ReadonlyArray<number> = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 120, 300];

// -- Spectrogram -----------------------------------------------------------------
// the columns one cached piece of the spectrogram's picture holds
const TILE_FRAMES = 1024;
// the levels drawn as the ground's color and as full ink: quieter and louder levels
// are drawn as those, so a recording's own range fills the picture
const LEVEL_GROUND = Math.round(LEVEL_MAX * (20 / 90));
const LEVEL_INK = Math.round(LEVEL_MAX * (80 / 90));

// == Types =======================================================================
/** what lies under the pointer */
export type RollHover = Readonly<{
  /** seconds from the recording's start */
  seconds: number;
  /** the pitch (a MIDI note number, fractional between two keys) */
  midi: number;
}>;

/** what the roll tells its owner */
export type RollEvents = Readonly<{
  /** a person pressed a moment (seconds from the recording's start) to play from */
  onSeek: (seconds: number) => void;
  /** the pointer moved over the roll, or left it (`null`) */
  onHover: (hover: RollHover | null) => void;
}>;

// the colors the roll is drawn in, read from the canvas's own CSS custom properties
type Palette = Readonly<{
  ground: Rgb; ink: Rgb;
  note: string; noteFill: string; playhead: string; rule: string; label: string;
}>;
type Rgb = Readonly<[number, number, number]>;

// == View ========================================================================
export class RollView {
  private readonly context: CanvasRenderingContext2D;
  private palette: Palette;

  // what is drawn
  private seconds = 0/*no recording*/;
  private spectrogram: Spectrogram | null/*not measured yet*/ = null;
  private notes: ReadonlyArray<Note> = [];
  // the longest note (seconds): how far before the view a note may start and still
  // reach into it
  private longestNote = 0;
  private playhead = 0;

  // the view: the time at its left edge and the seconds across it; the row at its
  // bottom edge and the rows up it
  private viewStart = 0;
  private viewSeconds = INITIAL_VIEW_SECONDS;
  private viewLowRow = 0;
  private viewRows = 1;

  // the pieces of the spectrogram's picture made so far, by their index
  private tiles = new Map<number, HTMLCanvasElement>();

  // the canvas's size (CSS pixels), and whether a redraw already waits for a frame
  private width = 0;
  private height = 0;
  private drawWaiting = false;

  // a press in progress: where it began, the view it began on, and whether it has
  // become a drag
  private press: Readonly<{ x: number; y: number; viewStart: number; viewLowRow: number; }> | null/*no button down*/ = null;
  private dragging = false;

  // ------------------------------------------------------------------------------
  public constructor(private readonly canvas: HTMLCanvasElement, private readonly events: RollEvents) {
    const context = canvas.getContext('2d');
    if(!context) throw new Error('This browser gives the roll no canvas to draw on.');
    this.context = context;
    this.palette = this.readPalette();

    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
    canvas.addEventListener('pointermove', event => this.onPointerMove(event));
    canvas.addEventListener('pointerup', event => this.onPointerUp(event));
    canvas.addEventListener('pointercancel', () => { this.press = null/*abandoned*/; this.dragging = false; });
    canvas.addEventListener('pointerleave', () => this.events.onHover(null/*left the roll*/));
    canvas.addEventListener('wheel', event => this.onWheel(event), { passive: false });
    this.resize();
  }

  // == Content ===================================================================
  /** shows a recording `seconds` long from its start, with nothing measured yet */
  public setRecording(seconds: number): void {
    this.seconds = seconds;
    this.spectrogram = null/*the previous recording's*/;
    this.notes = [];
    this.longestNote = 0;
    this.playhead = 0;
    this.tiles.clear();
    this.viewStart = 0;
    this.viewSeconds = Math.min(INITIAL_VIEW_SECONDS, Math.max(VIEW_SECONDS_MIN, seconds));
    this.invalidate();
  }

  /** draws the recording's spectrogram, the whole range of pitches in view */
  public setSpectrogram(spectrogram: Spectrogram): void {
    this.spectrogram = spectrogram;
    this.tiles.clear();
    this.viewLowRow = 0;
    this.viewRows = spectrogram.rowCount;
    this.invalidate();
  }

  /** draws `notes` (the earliest first) over the spectrogram */
  public setNotes(notes: ReadonlyArray<Note>): void {
    this.notes = notes;
    this.longestNote = notes.reduce((longest, note) => Math.max(longest, note.end - note.start), 0);
    this.invalidate();
  }

  /** moves the playing position; with `follow`, the view turns a page when the
   *  position runs off it */
  public setPlayhead(seconds: number, follow: boolean): void {
    this.playhead = seconds;
    if(follow && !this.press && ((seconds < this.viewStart) || (seconds > (this.viewStart + (this.viewSeconds * FOLLOW_TURN))))) {
      this.viewStart = seconds - (this.viewSeconds * FOLLOW_LEAD);
      this.clampView();
    } /* else -- the position is in view, or a person is holding the view */
    this.invalidate();
  }

  /** reads the colors again, after the page's color scheme changed */
  public refreshPalette(): void {
    this.palette = this.readPalette();
    this.tiles.clear();
    this.invalidate();
  }

  // == Zoom ======================================================================
  /** widens (`factor` above 1) or narrows the time in view, about the playing
   *  position while that is in view and about the view's middle otherwise */
  public zoomTime(factor: number): void {
    const playheadInView = (this.playhead >= this.viewStart) && (this.playhead <= (this.viewStart + this.viewSeconds));
    this.zoomTimeAbout(factor, playheadInView ? this.playhead : this.viewStart + (this.viewSeconds / 2));
  }

  /** widens (`factor` above 1) or narrows the pitches in view, about their middle */
  public zoomPitch(factor: number): void { this.zoomPitchAbout(factor, this.viewLowRow + (this.viewRows / 2)); }

  /** shows the whole recording and every pitch */
  public fit(): void {
    this.viewStart = 0;
    this.viewSeconds = Math.max(VIEW_SECONDS_MIN, this.seconds);
    this.viewLowRow = 0;
    this.viewRows = this.spectrogram?.rowCount ?? 1;
    this.invalidate();
  }

  // == Geometry ==================================================================
  private plotWidth(): number { return Math.max(1, this.width - GUTTER_WIDTH); }
  private plotHeight(): number { return Math.max(1, this.height - RULER_HEIGHT); }

  private xOf(seconds: number): number { return GUTTER_WIDTH + (((seconds - this.viewStart) / this.viewSeconds) * this.plotWidth()); }
  private secondsAt(x: number): number { return this.viewStart + (((x - GUTTER_WIDTH) / this.plotWidth()) * this.viewSeconds); }
  // the y of a row's lower edge; rows run up the plot
  private yOf(row: number): number { return this.plotHeight() - (((row - this.viewLowRow) / this.viewRows) * this.plotHeight()); }
  private rowAt(y: number): number { return this.viewLowRow + (((this.plotHeight() - y) / this.plotHeight()) * this.viewRows); }

  private clampView(): void {
    this.viewSeconds = Math.min(Math.max(VIEW_SECONDS_MIN, this.seconds), Math.max(VIEW_SECONDS_MIN, this.viewSeconds));
    this.viewStart = Math.min(Math.max(0, this.seconds - this.viewSeconds), Math.max(0, this.viewStart));
    const rowCount = this.spectrogram?.rowCount ?? 1;
    const rowsMin = Math.min(rowCount, VIEW_SEMITONES_MIN * (this.spectrogram?.rowsPerSemitone ?? 1));
    this.viewRows = Math.min(rowCount, Math.max(rowsMin, this.viewRows));
    this.viewLowRow = Math.min(rowCount - this.viewRows, Math.max(0, this.viewLowRow));
  }

  private zoomTimeAbout(factor: number, seconds: number): void {
    const before = this.viewSeconds;
    this.viewSeconds = before * factor;
    this.clampView();
    this.viewStart = seconds - ((seconds - this.viewStart) * (this.viewSeconds / before));
    this.clampView();
    this.invalidate();
  }

  private zoomPitchAbout(factor: number, row: number): void {
    const before = this.viewRows;
    this.viewRows = before * factor;
    this.clampView();
    this.viewLowRow = row - ((row - this.viewLowRow) * (this.viewRows / before));
    this.clampView();
    this.invalidate();
  }

  // == Pointer ===================================================================
  private onPointerDown(event: PointerEvent): void {
    if(event.button !== 0) return;/*only the main button moves or presses*/
    this.canvas.setPointerCapture(event.pointerId);
    this.press = { x: event.offsetX, y: event.offsetY, viewStart: this.viewStart, viewLowRow: this.viewLowRow };
    this.dragging = false;
  }

  private onPointerMove(event: PointerEvent): void {
    if(this.press) {
      const movedX = event.offsetX - this.press.x, movedY = event.offsetY - this.press.y;
      if(!this.dragging && (Math.hypot(movedX, movedY) < PRESS_SLOP)) return;/*still a press*/
      this.dragging = true;
      this.viewStart = this.press.viewStart - ((movedX / this.plotWidth()) * this.viewSeconds);
      this.viewLowRow = this.press.viewLowRow + ((movedY / this.plotHeight()) * this.viewRows);
      this.clampView();
      this.invalidate();
      return;
    } /* else -- no button down: the pointer only looks */

    const inPlot = (event.offsetX >= GUTTER_WIDTH) && (event.offsetY < this.plotHeight());
    if(!inPlot || !this.spectrogram) { this.events.onHover(null/*over the gutter or the ruler, or nothing measured*/); return; }
    this.events.onHover({ seconds: this.secondsAt(event.offsetX), midi: rowMidi(this.spectrogram, this.rowAt(event.offsetY) - 0.5) });
  }

  private onPointerUp(event: PointerEvent): void {
    const press = this.press;
    this.press = null/*released*/;
    if(!press || this.dragging) { this.dragging = false; return; }
    if(event.offsetX < GUTTER_WIDTH) return;/*a press on the key names moves nothing*/
    this.events.onSeek(Math.min(this.seconds, Math.max(0, this.secondsAt(event.offsetX))));
  }

  // scrolling moves the view; with Control or Command it zooms the time, with
  // Option the pitches, about the pointer
  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    if(event.ctrlKey || event.metaKey) { this.zoomTimeAbout(Math.exp(event.deltaY * 0.003), this.secondsAt(event.offsetX)); return; }
    if(event.altKey) { this.zoomPitchAbout(Math.exp(event.deltaY * 0.003), this.rowAt(event.offsetY)); return; }

    const acrossTime = event.shiftKey ? (event.deltaX + event.deltaY) : event.deltaX;
    this.viewStart += (acrossTime / this.plotWidth()) * this.viewSeconds;
    if(!event.shiftKey) this.viewLowRow -= (event.deltaY / this.plotHeight()) * this.viewRows;
    this.clampView();
    this.invalidate();
  }

  // == Draw ======================================================================
  private resize(): void {
    const bounds = this.canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    this.width = bounds.width;
    this.height = bounds.height;
    this.canvas.width = Math.max(1, Math.round(bounds.width * scale));
    this.canvas.height = Math.max(1, Math.round(bounds.height * scale));
    this.context.setTransform(scale, 0, 0, scale, 0, 0);
    this.invalidate();
  }

  // draws on the next frame, however many changes ask before it
  private invalidate(): void {
    if(this.drawWaiting) return;
    this.drawWaiting = true;
    requestAnimationFrame(() => { this.drawWaiting = false; this.draw(); });
  }

  private draw(): void {
    const { context, palette } = this;
    context.fillStyle = `rgb(${palette.ground.join(' ')})`;
    context.fillRect(0, 0, this.width, this.height);
    if(this.seconds <= 0) return;/*no recording to draw*/

    context.save();
    context.beginPath();
    context.rect(GUTTER_WIDTH, 0, this.plotWidth(), this.plotHeight());
    context.clip();
    this.drawSpectrogram();
    this.drawKeyLines();
    this.drawNotes();
    this.drawPlayhead();
    context.restore();

    this.drawKeyNames();
    this.drawRuler();
  }

  // .. Spectrogram ...............................................................
  private drawSpectrogram(): void {
    const spectrogram = this.spectrogram;
    if(!spectrogram) return;/*not measured yet*/

    const firstFrame = Math.max(0, Math.floor(this.viewStart / spectrogram.frameSeconds));
    const lastFrame = Math.min(spectrogram.frameCount, Math.ceil((this.viewStart + this.viewSeconds) / spectrogram.frameSeconds));
    // a tile's picture has the highest row at its top
    const sourceY = spectrogram.rowCount - (this.viewLowRow + this.viewRows);
    this.context.imageSmoothingEnabled = true;
    for(let tile=Math.floor(firstFrame / TILE_FRAMES); (tile * TILE_FRAMES)<lastFrame; tile++) {
      const picture = this.tileOf(spectrogram, tile);
      const tileStart = tile * TILE_FRAMES;
      const from = Math.max(firstFrame, tileStart), to = Math.min(lastFrame, tileStart + picture.width);
      if(to <= from) continue;/*none of this tile is in view*/
      // a column is drawn centered on its moment
      const left = this.xOf((from - 0.5) * spectrogram.frameSeconds), right = this.xOf((to - 0.5) * spectrogram.frameSeconds);
      this.context.drawImage(picture, from - tileStart, sourceY, to - from, this.viewRows, left, 0, right - left, this.plotHeight());
    }
  }

  // one piece of the spectrogram's picture: a pixel to each column and row, from the
  // ground's color at silence to full ink at the loudest
  private tileOf(spectrogram: Spectrogram, tile: number): HTMLCanvasElement {
    const made = this.tiles.get(tile);
    if(made) return made;

    const firstFrame = tile * TILE_FRAMES;
    const frames = Math.min(TILE_FRAMES, spectrogram.frameCount - firstFrame);
    const picture = document.createElement('canvas');
    picture.width = frames;
    picture.height = spectrogram.rowCount;
    const pictureContext = picture.getContext('2d')!;
    const image = pictureContext.createImageData(frames, spectrogram.rowCount);
    const { ground, ink } = this.palette;
    for(let frame=0; frame<frames; frame++) {
      for(let row=0; row<spectrogram.rowCount; row++) {
        const level = spectrogram.levels[((firstFrame + frame) * spectrogram.rowCount) + row];
        const shade = Math.min(1, Math.max(0, (level - LEVEL_GROUND) / (LEVEL_INK - LEVEL_GROUND)));
        const pixel = ((((spectrogram.rowCount - 1) - row) * frames) + frame) * 4;
        image.data[pixel] = ground[0] + ((ink[0] - ground[0]) * shade);
        image.data[pixel + 1] = ground[1] + ((ink[1] - ground[1]) * shade);
        image.data[pixel + 2] = ground[2] + ((ink[2] - ground[2]) * shade);
        image.data[pixel + 3] = 255;
      }
    }
    pictureContext.putImageData(image, 0, 0);
    this.tiles.set(tile, picture);
    return picture;
  }

  // .. Keys ......................................................................
  // the keys the view shows, as [lowest, highest] MIDI note numbers
  private keysInView(): Readonly<[number, number]> | null/*nothing measured*/ {
    if(!this.spectrogram) return null/*nothing measured*/;
    return [Math.floor(rowMidi(this.spectrogram, this.viewLowRow)), Math.ceil(rowMidi(this.spectrogram, this.viewLowRow + this.viewRows))];
  }

  // the y of a key's lower and upper edge
  private keyEdges(midi: number): Readonly<[number, number]> {
    const middle = midiRow(this.spectrogram!, midi) + 0.5;
    const half = this.spectrogram!.rowsPerSemitone / 2;
    return [this.yOf(middle - half), this.yOf(middle + half)];
  }

  private drawKeyLines(): void {
    const keys = this.keysInView();
    if(!keys) return;
    this.context.strokeStyle = this.palette.rule;
    this.context.lineWidth = 1;
    this.context.beginPath();
    for(let midi=keys[0]; midi<=keys[1]; midi++) {
      if(!isOctaveStart(midi)) continue;
      const y = Math.round(this.keyEdges(midi)[0]) + 0.5;
      this.context.moveTo(GUTTER_WIDTH, y);
      this.context.lineTo(this.width, y);
    }
    this.context.stroke();
  }

  private drawKeyNames(): void {
    const keys = this.keysInView();
    if(!keys) return;
    this.context.fillStyle = this.palette.label;
    this.context.font = '10px "JetBrains Mono", ui-monospace, monospace';
    this.context.textAlign = 'right';
    this.context.textBaseline = 'middle';
    for(let midi=keys[0]; midi<=keys[1]; midi++) {
      if(!isOctaveStart(midi)) continue;
      const [lower, upper] = this.keyEdges(midi);
      const y = (lower + upper) / 2;
      if((y < 6) || (y > (this.plotHeight() - 6))) continue;/*its name would be cut off*/
      this.context.fillText(pitchName(midi), GUTTER_WIDTH - 6, y);
    }
  }

  // .. Notes .....................................................................
  private drawNotes(): void {
    if(!this.spectrogram || (this.notes.length < 1)) return;
    const viewEnd = this.viewStart + this.viewSeconds;
    this.context.fillStyle = this.palette.noteFill;
    this.context.strokeStyle = this.palette.note;
    this.context.lineWidth = 1;
    for(let index=this.firstNoteFrom(this.viewStart - this.longestNote); index<this.notes.length; index++) {
      const note = this.notes[index];
      if(note.start > viewEnd) break;/*every later note starts past the view*/
      if(note.end < this.viewStart) continue;
      const [lower, upper] = this.keyEdges(note.pitch);
      const left = this.xOf(note.start);
      const width = Math.max(2, this.xOf(note.end) - left), height = Math.max(2, lower - upper);
      this.context.fillRect(left, upper, width, height);
      this.context.strokeRect(Math.round(left) + 0.5, Math.round(upper) + 0.5, Math.round(width), Math.round(height));
    }
  }

  // the index of the first note struck at or after `seconds`
  private firstNoteFrom(seconds: number): number {
    let low = 0, high = this.notes.length;
    while(low < high) {
      const middle = (low + high) >> 1;
      if(this.notes[middle].start < seconds) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  // .. Time ......................................................................
  private drawPlayhead(): void {
    const x = Math.round(this.xOf(this.playhead)) + 0.5;
    this.context.strokeStyle = this.palette.playhead;
    this.context.lineWidth = 1;
    this.context.beginPath();
    this.context.moveTo(x, 0);
    this.context.lineTo(x, this.plotHeight());
    this.context.stroke();
  }

  private drawRuler(): void {
    const { context } = this;
    const top = this.plotHeight();
    context.strokeStyle = this.palette.rule;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(GUTTER_WIDTH, Math.round(top) + 0.5);
    context.lineTo(this.width, Math.round(top) + 0.5);
    context.stroke();

    const secondsPerPixel = this.viewSeconds / this.plotWidth();
    const step = TICK_SECONDS.find(seconds => (seconds / secondsPerPixel) >= TICK_GAP_MIN) ?? TICK_SECONDS[TICK_SECONDS.length - 1];
    context.fillStyle = this.palette.label;
    context.font = '10px "JetBrains Mono", ui-monospace, monospace';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    for(let tick=Math.ceil(this.viewStart / step) * step; tick<=(this.viewStart + this.viewSeconds); tick += step) {
      const x = this.xOf(tick);
      if(x < GUTTER_WIDTH) continue;/*under the key names*/
      context.fillRect(Math.round(x), top, 1, 4);
      context.fillText(clockOf(tick, step < 1), x + 4, top + (RULER_HEIGHT / 2) + 1);
    }
  }

  // == Palette ===================================================================
  private readPalette(): Palette {
    const style = getComputedStyle(this.canvas);
    const read = (name: string): string => style.getPropertyValue(name).trim();
    return {
      ground: rgbOf(read('--roll-ground')), ink: rgbOf(read('--roll-ink')),
      note: read('--roll-note'), noteFill: read('--roll-note-fill'), playhead: read('--roll-playhead'), rule: read('--roll-rule'), label: read('--roll-label')
    };
  }
}

// == Util ========================================================================
/** a time as minutes and seconds (`1:05`), with tenths (`1:05.3`) when `tenths` */
export const clockOf = (seconds: number, tenths: boolean): string => {
  const whole = tenths ? Math.round(seconds * 10) / 10 : Math.round(seconds);
  const minutes = Math.floor(whole / 60), rest = whole - (minutes * 60);
  return `${minutes}:${rest < 10 ? '0' : ''}${tenths ? rest.toFixed(1) : rest}`;
};

// a CSS color as its red, green and blue (0 to 255 each), as the browser paints it
const rgbOf = (color: string): Rgb => {
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const context = probe.getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
};
