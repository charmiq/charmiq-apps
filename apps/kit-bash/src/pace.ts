// long work done in slices: a loop over a whole recording hands the page back every
// few milliseconds, so the page keeps painting and answering while it runs
// ********************************************************************************
// == Constants ===================================================================
// how long (ms) a slice of work runs before it hands the page back
const SLICE_MILLIS = 12/*ms*/;

// == Types =======================================================================
/** hands the page back to the browser, resolving when the work may go on. where
 *  nothing else waits (a test), one that resolves at once */
export type Pause = () => Promise<void>;

// == Pace ========================================================================
/** a pause to await on every pass of a long loop: it hands the page back through
 *  `pause` only once a slice of work has run since the last time, and otherwise
 *  resolves at once */
export const pacer = (pause: Pause): Pause => {
  let sliceStart = performance.now();
  return async () => {
    if((performance.now() - sliceStart) < SLICE_MILLIS) return;
    await pause();
    sliceStart = performance.now();
  };
};
