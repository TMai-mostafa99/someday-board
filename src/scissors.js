// Finds the subject of a picture, away from the page so nothing freezes while it works.
// The model (ormbg, Apache 2.0) is fetched once and kept by the browser. Pictures never leave the computer.
import { pipeline, RawImage } from '@huggingface/transformers'

let ready
const load = () => {
  ready ??= pipeline('background-removal', 'onnx-community/ormbg-ONNX', {
    revision: '034e2d884afbab897e10e78fc5bb566b29533fd6', // always the version that was tested
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => p.status === 'progress' && p.file.endsWith('.onnx') && p.total && postMessage({ loading: p.loaded / p.total }),
  }).catch((e) => { ready = null; throw e })
  return ready
}

onmessage = async ({ data: { id, pixels, width, height } }) => {
  try {
    const find = await load()
    postMessage({ loading: null })
    const [cut] = [await find(new RawImage(pixels, width, height, 4).rgb())].flat()
    postMessage({ id, pixels: new Uint8ClampedArray(cut.data), width: cut.width, height: cut.height })
  } catch (e) {
    console.error(e)
    postMessage({ id, failed: true })
  }
}
