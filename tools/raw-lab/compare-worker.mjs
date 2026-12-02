import { adapters } from './adapters.mjs';

self.onmessage = async ({ data: { engine, bytes, options } }) => {
  try {
    if (engine === 'geometry') {
      const frame = await adapters.flashraw.sensor(bytes);
      self.postMessage({ geometry: { width: frame.width, height: frame.height, ...frame.metadata } });
      return;
    }
    const start = performance.now(), frame = await adapters[engine].render(bytes, options);
    const ms = performance.now() - start;
    self.postMessage({ frame, ms }, [frame.data.buffer]);
  } catch (error) { self.postMessage({ error: error.message }); }
};
