import './raw-processing.js';

let frame = null;
let width = 0;
let height = 0;

self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    width = data.width;
    height = data.height;
    frame = { width, height, data: new Uint16Array(data.buffer) };
  }
  if (data.type === 'init' || data.type === 'render') {
    if (!frame) return self.postMessage({ error: 'High-precision RAW frame is not initialized.' });
    try {
      const pixels = self.OpenFotoRawProcessing.renderLinearHalf(frame, data.settings);
      self.postMessage({ type: 'rendered', requestId: data.requestId, width, height, buffer: pixels.buffer }, [pixels.buffer]);
    } catch (error) {
      self.postMessage({ type: 'render-error', requestId: data.requestId, error: error?.message || 'RAW render failed.' });
    }
  }
};
