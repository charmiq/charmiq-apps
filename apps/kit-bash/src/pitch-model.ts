import type { Env, InferenceSessionFactory, TensorConstructor } from 'onnxruntime-common';
import * as runtime from 'onnxruntime-web/wasm';

import { type ReadWindow, WINDOW_SAMPLES } from './transcription';

// the pitch model, run in the page: Basic Pitch's network (the Application's own
// file, SEE: ../model/basic-pitch/README.md) on ONNX Runtime's WebAssembly build. the
// audio it hears never leaves the page
// ********************************************************************************
// == Constants ===================================================================
/** the declared resource (manifest.json `bundle.resources`) holding the network */
export const PITCH_MODEL_RESOURCE = 'model/basic-pitch';

// the network's own names for what it hears and what it answers
const INPUT_NAME = 'serving_default_input_2:0';
const NOTE_NAME = 'StatefulPartitionedCall:1';
const ONSET_NAME = 'StatefulPartitionedCall:2';

// the runtime, as onnxruntime-common types it
//
// NOTE: the import map names the runtime's own WebAssembly-only build, which is
//       served without types and reads its WebAssembly file from beside itself;
//       its names are those of onnxruntime-common, the package it is built over
const ort: Readonly<{ env: Env; InferenceSession: InferenceSessionFactory; Tensor: TensorConstructor; }> = runtime;

// == Model =======================================================================
/** the pitch model over the network's `bytes`, ready to read windows. rejects when
 *  the runtime cannot be fetched or the network cannot be read */
export const createPitchModel = async (bytes: ArrayBuffer): Promise<ReadWindow> => {
  // NOTE: more than one thread needs a cross-origin isolated page, which an
  //       Application's frame is not
  ort.env.wasm.numThreads = 1;

  const session = await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] });
  return async samples => {
    const answer = await session.run({ [INPUT_NAME]: new ort.Tensor('float32', samples, [1, WINDOW_SAMPLES, 1]) }, [NOTE_NAME, ONSET_NAME]);
    return { note: answer[NOTE_NAME].data as Float32Array, onset: answer[ONSET_NAME].data as Float32Array };
  };
};
