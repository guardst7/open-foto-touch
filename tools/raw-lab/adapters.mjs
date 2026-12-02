import LibRaw from './node_modules/libraw-wasm/dist/index.js';
import { FlashRaw, init } from './node_modules/flashraw/dist/browser.js';

const strict = { backend: 'cpu', corruptionPolicy: 'strict', previewFallback: false };
function complete(frame) {
  if (frame.source !== 'sensor' || frame.incomplete) throw Error('Incomplete or non-sensor output rejected.');
  return frame;
}

async function deadline(promise, milliseconds = 30000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Decoder timed out')), milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}

// The registry is the only selection point. Harness consumers use sensor/render,
// normalized frames and curated metadata; vendor types do not escape this module.
export const adapters = {
  libraw: {
    async sensor(bytes) {
      const raw = new LibRaw();
      try {
        await deadline(raw.open(bytes.slice(), {}));
        const f = await deadline(raw.rawImageData());
        if (!f?.data?.length) throw Error('No sensor output');
        const m = await deadline(raw.metadata(true));
        return { width: f.raw_width, height: f.raw_height, data: f.data, source: 'sensor',
          metadata: { visible: [f.width, f.height], margins: [f.left_margin, f.top_margin],
            insetCrops: m?.raw_inset_crops, flip: m?.flip, black: m?.color_data?.black,
            white: m?.color_data?.maximum, whiteBalance: m?.color_data?.cam_mul } };
      } finally { raw.dispose(); }
    },
    async render(bytes, { exposure = 0, unitWB = false, full = false, bits = 8, cropBox, autoBright = false } = {}) {
      const raw = new LibRaw();
      try {
        await deadline(raw.open(bytes.slice(), {
          useCameraWb: !unitWB, useAutoWb: false, noAutoBright: !autoBright,
          halfSize: !full, outputBps: bits, outputColor: 1, userQual: 3, userFlip: -1,
          expCorrec: exposure !== 0, expShift: 2 ** exposure, ...(cropBox ? { cropbox: cropBox } : {}),
          ...(unitWB ? { userMul: [1, 1, 1, 1] } : {})
        }));
        const f = await deadline(raw.imageData());
        if (!f?.data?.length) throw Error('No rendered output');
        return { width: f.width, height: f.height, data: f.data, channels: f.colors, bits: f.bits, source: 'sensor' };
      } finally { raw.dispose(); }
    }
  },
  flashraw: {
    async sensor(bytes) {
      await init({ threads: false });
      const raw = await FlashRaw.open(bytes);
      try {
        const f = complete(await raw.decode({ ...strict, output: 'raw-u16' })), m = raw.metadata;
        return { width: f.width, height: f.height, data: f.data, source: f.source,
          metadata: { visible: [m.width, m.height], activeArea: f.activeArea, crop: f.crop,
            orientation: m.orientation, black: m.blackLevel, white: m.whiteLevel, whiteBalance: m.whiteBalance } };
      } finally { raw.close(); }
    },
    async render(bytes, { exposure = 0, unitWB = false, full = false, bits = 8, tone = 'standard' } = {}) {
      await init({ threads: false });
      const raw = await FlashRaw.open(bytes);
      try {
        const f = complete(await raw.decode({ ...strict, output: bits === 16 ? 'rgb16' : 'rgba8',
          demosaic: full ? 'auto' : 'half-size', whiteBalance: 'as-shot', noiseReduction: 'off',
          tone, exposure, ...(unitWB ? { whiteBalanceMultipliers: [1, 1, 1] } : {}) }));
        return { width: f.width, height: f.height, data: f.data, channels: bits === 16 ? 3 : 4, bits, source: f.source };
      } finally { raw.close(); }
    }
  }
};
