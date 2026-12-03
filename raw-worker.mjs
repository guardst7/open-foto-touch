import { FlashRaw, init } from './vendor/flashraw/browser.js';

const MAX_PIXELS = 50_000_000;
let initialized;

self.onmessage = async ({ data: { file } }) => {
  let raw;
  try {
    initialized ||= init({ threads: false, jpegxl: 'never' });
    await initialized;
    raw = await FlashRaw.open(file);
    const frame = await raw.decode({
      backend: 'cpu', corruptionPolicy: 'strict', previewFallback: false,
      output: 'rgba8', demosaic: 'auto', whiteBalance: 'as-shot',
      noiseReduction: 'off', tone: 'standard'
    });
    if (frame.source !== 'sensor' || frame.incomplete) throw new Error('Only a complete sensor-derived RAW render is accepted.');
    if (!Number.isSafeInteger(frame.width * frame.height) || frame.width < 1 || frame.height < 1 || frame.width * frame.height > MAX_PIXELS) {
      throw new Error('This RAW image is too large for this browser to develop safely.');
    }
    if (!frame.data || frame.data.length !== frame.width * frame.height * 4) throw new Error('RAW decoder returned an invalid pixel buffer.');
    const data = frame.data.byteOffset === 0 && frame.data.byteLength === frame.data.buffer.byteLength
      ? frame.data : frame.data.slice();
    self.postMessage({ width: frame.width, height: frame.height, data: data.buffer }, [data.buffer]);
  } catch (error) {
    self.postMessage({ error: error?.message || 'RAW development failed.' });
  } finally {
    raw?.close();
  }
};
