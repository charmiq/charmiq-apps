// the discrete Fourier transform of a block of samples whose length is a power of
// two: how much of each frequency the block holds
// ********************************************************************************
// == Types =======================================================================
/** a transform for blocks of one size, its tables made once */
export type Fft = Readonly<{
  /** the samples a block holds; a power of two */
  size: number;
  /** transforms `real` and `imaginary` (each `size` long) in place, from samples to
   *  frequency bins: bin `k` is the frequency `k * sampleRate / size` */
  transform: (real: Float32Array, imaginary: Float32Array) => void;
}>;

// == Fft =========================================================================
/** a transform for blocks of `size` samples; throws when `size` is not a power of
 *  two */
export const createFft = (size: number): Fft => {
  if((size < 2) || ((size & (size - 1)) !== 0)) throw new Error(`An FFT block is a power of two long, not ${size}.`);

  // each index with its bits reversed: the order the butterflies read a block in
  const bitCount = Math.round(Math.log2(size));
  const reversed = new Uint32Array(size);
  for(let i=0; i<size; i++) {
    let index = 0;
    for(let bit=0; bit<bitCount; bit++) index |= ((i >>> bit) & 1) << (bitCount - 1 - bit);
    reversed[i] = index >>> 0;
  }

  // the half turn of the unit circle the butterflies rotate by
  const cosine = new Float32Array(size / 2);
  const sine = new Float32Array(size / 2);
  for(let i=0; i<size / 2; i++) {
    const angle = (-2 * Math.PI * i) / size;
    cosine[i] = Math.cos(angle);
    sine[i] = Math.sin(angle);
  }

  const transform = (real: Float32Array, imaginary: Float32Array): void => {
    for(let i=0; i<size; i++) {
      const j = reversed[i];
      if(j <= i) continue;/*swapped already, or its own reverse*/
      const swapReal = real[i]; real[i] = real[j]; real[j] = swapReal;
      const swapImaginary = imaginary[i]; imaginary[i] = imaginary[j]; imaginary[j] = swapImaginary;
    }

    for(let span=2; span<=size; span <<= 1) {
      const half = span >> 1;
      const step = size / span;
      for(let start=0; start<size; start += span) {
        for(let k=0; k<half; k++) {
          const turnReal = cosine[k * step], turnImaginary = sine[k * step];
          const low = start + k, high = low + half;
          const oddReal = (real[high] * turnReal) - (imaginary[high] * turnImaginary);
          const oddImaginary = (real[high] * turnImaginary) + (imaginary[high] * turnReal);
          real[high] = real[low] - oddReal; imaginary[high] = imaginary[low] - oddImaginary;
          real[low] += oddReal; imaginary[low] += oddImaginary;
        }
      }
    }
  };

  return { size, transform };
};
