import { adapters } from './adapters.mjs';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search), smoke = query.has('smoke');
const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
  .map(value => value.toString(16).padStart(2, '0')).join('');
const status = text => { $('status').textContent = text; };
let stop = false;
let result;

async function persist() {
  const response = await fetch('/results', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) });
  if (!response.ok) throw Error('Local report save failed.');
}

function stats(data, channels = 1) {
  let min = Infinity, max = -Infinity, sum = 0, count = 0;
  const channelSums = [0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    if (channels === 4 && i % 4 === 3) continue;
    const value = data[i];
    min = Math.min(min, value); max = Math.max(max, value); sum += value; count++;
    if (channels >= 3) channelSums[i % channels] += value;
  }
  return { min, max, mean: sum / count,
    ...(channels >= 3 ? { meanRGB: channelSums.map(value => value / (data.length / channels)) } : {}) };
}

function thumbnail(frame) {
  const full = document.createElement('canvas');
  full.width = frame.width; full.height = frame.height;
  const pixels = new Uint8ClampedArray(frame.width * frame.height * 4);
  const scale = frame.bits === 16 ? 255 / 65535 : 1;
  for (let i = 0, j = 0; i < pixels.length; i += 4, j += frame.channels) {
    pixels[i] = frame.data[j] * scale; pixels[i + 1] = frame.data[j + 1] * scale;
    pixels[i + 2] = frame.data[j + 2] * scale; pixels[i + 3] = 255;
  }
  full.getContext('2d').putImageData(new ImageData(pixels, full.width, full.height), 0, 0);
  const small = document.createElement('canvas'), ratio = Math.min(1, 512 / Math.max(full.width, full.height));
  small.width = Math.round(full.width * ratio); small.height = Math.round(full.height * ratio);
  small.getContext('2d').drawImage(full, 0, 0, small.width, small.height);
  full.width = 1; full.height = 1;
  return small;
}

function compareRaw(a, b) {
  if (a.width !== b.width || a.height !== b.height || a.data.length !== b.data.length) {
    return { comparable: false, a: [a.width, a.height, a.data.length], b: [b.width, b.height, b.data.length] };
  }
  let different = 0, total = 0, maxDifference = 0;
  for (let i = 0; i < a.data.length; i++) {
    const difference = Math.abs(a.data[i] - b.data[i]);
    if (difference) different++;
    total += difference; maxDifference = Math.max(maxDifference, difference);
  }
  return { comparable: true, different, total: a.data.length, mae: total / a.data.length, maxDifference };
}

async function measuredRender(adapter, bytes, options) {
  const start = performance.now(), frame = await adapter.render(bytes, options);
  const ms = performance.now() - start;
  if (frame.data.length !== frame.width * frame.height * frame.channels) throw Error('Unexpected rendered buffer length.');
  if (frame.bits !== (options.bits || 8)) throw Error('Unexpected output bit depth.');
  return { frame, summary: { width: frame.width, height: frame.height, bits: frame.bits, channels: frame.channels,
    source: frame.source, ms, ...stats(frame.data, frame.channels), hash: await hash(frame.data) } };
}

function showFrame(pair, frame, name) {
  const canvas = thumbnail(frame), figure = document.createElement('figure'), caption = document.createElement('figcaption');
  caption.textContent = name;
  figure.append(canvas, caption); pair.append(figure);
  return canvas.toDataURL('image/png');
}

async function run() {
  $('run').disabled = true; $('stop').disabled = false; stop = false;
  $('gallery').replaceChildren();
  result = { schema: 1, started: new Date().toISOString(), smoke,
    packages: { librawWasm: '1.6.0', flashraw: '0.5.3' },
    environment: { userAgent: navigator.userAgent, crossOriginIsolated, hardwareConcurrency: navigator.hardwareConcurrency },
    samples: [], negative: [] };
  try {
    const allSamples = await (await fetch('/samples')).json();
    const firstPerFormat = new Set(allSamples.filter((sample, i, list) => list.findIndex(s => s.kind === sample.kind) === i).map(s => s.id));
    const samples = smoke ? allSamples.filter(s => firstPerFormat.has(s.id)) : allSamples;
    for (const sample of samples) {
      if (stop) break;
      const bytes = new Uint8Array(await (await fetch('/sample/' + sample.id)).arrayBuffer());
      const before = await hash(bytes);
      if (before !== sample.sha256) throw Error(`Source differs from disk baseline: ${sample.id}`);
      const record = { ...sample, engines: {}, sensorComparison: null };
      let sensors = {};
      for (const [name, adapter] of Object.entries(adapters)) {
        status(`${sample.id} (${result.samples.length + 1}/${samples.length}): ${name} sensor…`);
        const start = performance.now();
        try {
          const frame = await adapter.sensor(bytes);
          if (frame.data.length !== frame.width * frame.height) throw Error('Unexpected sensor buffer length.');
          sensors[name] = frame;
          record.engines[name] = { sensor: { width: frame.width, height: frame.height, source: frame.source,
            metadata: frame.metadata, ...stats(frame.data), ms: performance.now() - start }, renders: {} };
        } catch (error) { record.engines[name] = { error: error.message }; }
      }
      if (sensors.libraw && sensors.flashraw) record.sensorComparison = compareRaw(sensors.libraw, sensors.flashraw);
      sensors = null;
      const article = document.createElement('article'), title = document.createElement('h2'), pair = document.createElement('div');
      title.textContent = `${sample.id} · ${sample.model || sample.kind} · ISO ${sample.iso ?? '?'}`;
      pair.className = 'pair'; article.append(title, pair); $('gallery').append(article);
      for (const [name, adapter] of Object.entries(adapters)) {
        const engine = record.engines[name];
        if (engine.error) continue;
        const scenarios = { baseline: {}, plus1: { exposure: 1 }, unitWB: { unitWB: true }, repeat: {} };
        if (firstPerFormat.has(sample.id) && !smoke) {
          scenarios.full = { full: true };
          scenarios.sixteenBit = { bits: 16 };
          if (name === 'flashraw') scenarios.linearTone = { tone: 'linear' };
        }
        for (const [scenario, options] of Object.entries(scenarios)) {
          status(`${sample.id}: ${name} ${scenario}…`);
          try {
            const rendered = await measuredRender(adapter, bytes, options);
            engine.renders[scenario] = rendered.summary;
            if (scenario === 'baseline' || scenario === 'linearTone') {
              engine[scenario + 'Thumbnail'] = showFrame(pair, rendered.frame, `${name} ${scenario}`);
            }
          } catch (error) { engine.renders[scenario] = { error: error.message }; }
        }
        const { baseline, plus1, unitWB, repeat } = engine.renders;
        engine.checks = {
          exposureChangesPixels: !!baseline?.hash && !!plus1?.hash && baseline.hash !== plus1.hash,
          exposureRaisesMean: !!baseline?.hash && !!plus1?.hash && plus1.mean > baseline.mean,
          whiteBalanceChangesPixels: !!baseline?.hash && !!unitWB?.hash && baseline.hash !== unitWB.hash,
          repeatStable: !!baseline?.hash && baseline.hash === repeat?.hash
        };
      }
      record.sourceUnchanged = before === await hash(await (await fetch('/sample/' + sample.id)).arrayBuffer());
      // JS heap excludes some worker/WASM memory. It is a diagnostic, never a peak memory measurement.
      record.jsHeap = performance.memory?.usedJSHeapSize ?? null;
      result.samples.push(record); await persist();
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    if (!stop && !smoke) {
      const first = allSamples[0];
      const truncated = new Uint8Array(await (await fetch('/sample/' + first.id)).arrayBuffer()).slice(0, 4096);
      for (const [name, adapter] of Object.entries(adapters)) {
        for (const [label, bytes] of [['junk', new Uint8Array(1024)], ['truncated', truncated]]) {
          status(`${name}: rejecting ${label}…`);
          try { await adapter.sensor(bytes); result.negative.push({ engine: name, name: label, rejected: false }); }
          catch (error) { result.negative.push({ engine: name, name: label, rejected: true, error: error.message }); }
        }
      }
    }
    result.stopped = stop; result.finished = new Date().toISOString(); await persist();
    status(`Complete: ${result.samples.length} samples; ${result.negative.length} invalid-input checks. Results saved locally. Isolation: ${crossOriginIsolated}.`);
  } catch (error) {
    result.error = String(error.stack || error);
    try { await persist(); } catch { /* Show the original error even if report saving failed. */ }
    status(result.error);
  } finally { $('run').disabled = false; $('stop').disabled = true; }
}

$('run').onclick = run;
$('stop').onclick = () => { stop = true; status('Stopping after the current sample…'); };
$('run').disabled = false;
status(`Ready · cross-origin isolated: ${crossOriginIsolated}. ${smoke ? 'Two-format smoke check.' : 'Full selected-sample suite.'} Click Run comparison.`);
