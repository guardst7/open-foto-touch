import { FlashRaw, init } from './vendor/flashraw/browser.js';

const MAX_PIXELS = 50_000_000;
const MAX_HIGH_PRECISION_PIXELS = 20_000_000;
let initialized;

self.onmessage = async ({ data: { file, quality = 'compatibility' } }) => {
  let raw;
  try {
    initialized ||= init({ threads: false, jpegxl: 'never' });
    await initialized;
    raw = await FlashRaw.open(file);
    const highPrecision = quality === 'high-precision';
    const metadata = raw.metadata;
    const estimatedPixels = Number(metadata?.width) * Number(metadata?.height);
    if (Number.isSafeInteger(estimatedPixels) && estimatedPixels > (highPrecision ? MAX_HIGH_PRECISION_PIXELS : MAX_PIXELS)) {
      throw new Error(highPrecision
        ? 'This image is too large for High precision on this device. Choose Compatibility (8-bit).'
        : 'This RAW image is too large for this browser to develop safely.');
    }
    const frame = await raw.decode({
      backend: 'cpu', corruptionPolicy: 'strict', previewFallback: false,
      output: highPrecision ? 'linear-rgb-f16' : 'rgba8',
      demosaic: 'auto', whiteBalance: 'as-shot', noiseReduction: 'off',
      ...(highPrecision ? {} : { tone: 'standard' })
    });
    if (frame.source !== 'sensor' || frame.incomplete) throw new Error('Only a complete sensor-derived RAW render is accepted.');
    if (!Number.isSafeInteger(frame.width * frame.height) || frame.width < 1 || frame.height < 1 || frame.width * frame.height > MAX_PIXELS) {
      throw new Error('This RAW image is too large for this browser to develop safely. Choose Compatibility (8-bit) or a smaller file.');
    }
    if (highPrecision && frame.width * frame.height > MAX_HIGH_PRECISION_PIXELS) {
      throw new Error('This image is too large for High precision on this device. Choose Compatibility (8-bit).');
    }
    const channels = highPrecision ? 3 : 4;
    if (!frame.data || frame.data.length !== frame.width * frame.height * channels ||
      (highPrecision && !(frame.data instanceof Uint16Array))) throw new Error('RAW decoder returned an invalid pixel buffer.');
    const data = frame.data.byteOffset === 0 && frame.data.byteLength === frame.data.buffer.byteLength
      ? frame.data : frame.data.slice();
    self.postMessage({ width: frame.width, height: frame.height, format: highPrecision ? 'linear-rgb-f16' : 'rgba8', data: data.buffer }, [data.buffer]);
  } catch (error) {
    self.postMessage({ error: error?.message || 'RAW development failed.' });
  } finally {
    raw?.close();
  }
};
