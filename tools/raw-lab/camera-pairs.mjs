import { comparePixels, sourceRect } from './comparison.mjs';

const $ = id => document.getElementById(id), canvases = ['jpeg', 'nikon', 'libraw', 'flashraw'].map($);
const frames = new Map(), center = { x: .5, y: .5 };
let scale = null, samples = [], running = false, cancelled = false, activeWorker, report;
const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
const status = text => { $('status').textContent = text; };
const idle = () => new Promise(resolve => setTimeout(resolve, 0));

function worker(engine, bytes, options = {}) {
  if (cancelled) return Promise.reject(Error('Cancelled'));
  return new Promise((resolve, reject) => {
    const w = activeWorker = new Worker('./compare-worker.mjs', { type: 'module' });
    const finish = (error, value) => { clearTimeout(timer); w.terminate(); if (activeWorker === w) activeWorker = null; error ? reject(error) : resolve(value); };
    const timer = setTimeout(() => finish(Error('Decoder timed out')), 60000);
    w.onmessage = ({ data }) => finish(data.error ? Error(data.error) : null, data);
    w.onerror = event => { event.preventDefault(); finish(Error(event.message || 'Worker failed')); };
    w.onmessageerror = () => finish(Error('Worker message failed'));
    w.cancel = () => finish(Error('Cancelled'));
    // Clone the input: the caller retains its original bytes for integrity checks and the other engine.
    w.postMessage({ engine, bytes, options });
  });
}

function frameCanvas(frame) {
  if (frame.bits !== 8 || frame.data.length !== frame.width * frame.height * frame.channels) throw Error('Unexpected display frame.');
  const canvas = document.createElement('canvas'); canvas.width = frame.width; canvas.height = frame.height;
  const pixels = new Uint8ClampedArray(frame.width * frame.height * 4);
  for (let i = 0, j = 0; i < pixels.length; i += 4, j += frame.channels) {
    pixels[i] = frame.data[j]; pixels[i + 1] = frame.data[j + 1]; pixels[i + 2] = frame.data[j + 2]; pixels[i + 3] = 255;
  }
  canvas.getContext('2d').putImageData(new ImageData(pixels, frame.width, frame.height), 0, 0);
  return canvas;
}

function metricPixels(canvas) {
  const small = document.createElement('canvas'), factor = Math.min(1, 512 / Math.max(canvas.width, canvas.height));
  small.width = Math.round(canvas.width * factor); small.height = Math.round(canvas.height * factor);
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  return { data: small.getContext('2d').getImageData(0, 0, small.width, small.height).data,
    width: small.width, height: small.height };
}

function release() { for (const c of frames.values()) { c.width = 1; c.height = 1; } frames.clear(); }
function draw() {
  const reference = frames.get('jpeg');
  if (!reference) return;
  const dpr = devicePixelRatio || 1;
  for (const canvas of canvases) {
    if (canvas.parentElement.hidden) continue;
    const rect = canvas.getBoundingClientRect(); canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
  }
  const first = canvases[0], fit = Math.min(first.width / reference.width, first.height / reference.height), zoom = scale ?? fit;
  $('zoom').textContent = scale === null ? 'Fit' : `${Math.round(zoom * 100)}%`;
  for (const canvas of canvases) {
    const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const source = frames.get(canvas.id); if (!source) continue;
    const crop = sourceRect(reference.width, reference.height, first.width, first.height, zoom, center);
    const dw = crop.width * zoom, dh = crop.height * zoom;
    ctx.imageSmoothingEnabled = zoom < 1;
    ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  }
}

function changeZoom(factor) {
  const reference = frames.get('jpeg'); if (!reference) return;
  const fit = Math.min(canvases[0].width / reference.width, canvases[0].height / reference.height);
  scale = Math.max(fit / 2, Math.min(8, (scale ?? fit) * factor)); draw();
}
for (const canvas of canvases) {
  let drag;
  canvas.addEventListener('pointerdown', e => { if (!frames.size) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: center.x, cy: center.y }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const ref = frames.get('jpeg'), z = scale ?? Math.min(canvases[0].width / ref.width, canvases[0].height / ref.height);
    center.x = Math.max(0, Math.min(1, drag.cx - (e.clientX - drag.x) * devicePixelRatio / (ref.width * z)));
    center.y = Math.max(0, Math.min(1, drag.cy - (e.clientY - drag.y) * devicePixelRatio / (ref.height * z))); draw();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, () => { drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); changeZoom(e.deltaY < 0 ? 1.25 : .8); }, { passive: false });
}
$('fit').onclick = () => { scale = null; center.x = center.y = .5; draw(); };
$('actual').onclick = () => { scale = 1; draw(); };
$('zoomOut').onclick = () => changeZoom(.8); $('zoomIn').onclick = () => changeZoom(1.25);
new ResizeObserver(draw).observe($('jpeg'));

async function bytesFor(url, expected) {
  const response = await fetch(url); if (!response.ok) throw Error('Source request failed.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (await hash(bytes) !== expected) throw Error('Source integrity mismatch.');
  return bytes;
}
async function jpegCanvas(bytes, type = 'image/jpeg') {
  const bitmap = await createImageBitmap(new Blob([bytes], { type }), { imageOrientation: 'from-image', colorSpaceConversion: 'default' });
  const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close(); return canvas;
}

async function compare(sample, diagnostics) {
  if (cancelled) throw Error('Cancelled');
  release(); scale = null; center.x = center.y = .5;
  $('metrics').replaceChildren(); $('settings').textContent = '';
  $('libLabel').textContent = 'LibRaw — waiting for render'; $('flashLabel').textContent = 'FlashRaw — waiting for render';
  $('pair').value = sample.id;
  const raw = await bytesFor('/sample/' + sample.id, sample.sha256), jpg = await bytesFor('/jpeg/' + sample.id, sample.jpegSha256);
  const reference = await jpegCanvas(jpg); frames.set('jpeg', reference); draw();
  const refPixels = metricPixels(reference);
  status(`${sample.id}: checking sensor geometry…`);
  const { geometry } = await worker('geometry', raw), crop = geometry.crop;
  if (!crop || crop.x < 0 || crop.y < 0 || crop.x + crop.width > geometry.width || crop.y + crop.height > geometry.height) throw Error('Invalid RAW default crop.');
  $('settings').textContent = JSON.stringify({ camera: sample.cameraSettings, rawDefaultCrop: crop,
    applied: ['recorded camera white balance', 'RAW default crop', 'orientation', 'sRGB display output'],
    notReproduced: ['Nikon Vivid curve/color behavior', 'Nikon Picture Control sharpness', 'Nikon noise reduction', 'Nikon Active D-Lighting'],
    exposurePolicy: '0 EV user offset; capture exposure compensation is not applied again' }, null, 2);
  const record = { id: sample.id, settings: sample.cameraSettings, geometry, reference: { width: reference.width, height: reference.height }, variants: {} };
  if (sample.nikon) {
    status(`${sample.id}: reading color-managed Nikon TIFF derivative…`);
    const image = await jpegCanvas(await bytesFor('/nikon/' + sample.id, sample.nikon.sha256), 'image/png');
    if (image.width !== reference.width || image.height !== reference.height) { image.width = 1; throw Error('Nikon export geometry differs from camera JPEG.'); }
    frames.set('nikon', image);
    const p = metricPixels(image);
    record.variants['nikon-viewnx2'] = { width: image.width, height: image.height, metricWidth: p.width, metricHeight: p.height,
      source: 'Nikon software TIFF export; not camera JPEG', profileSha256: sample.nikon.profileSha256,
      ...comparePixels(refPixels.data, p.data) }; draw(); showMetrics(record);
  }
  for (const engine of ['libraw', 'flashraw']) {
    const selected = $(engine === 'libraw' ? 'libTone' : 'flashTone').value;
    const alternatives = engine === 'libraw' ? ['fixed', 'auto'] : ['standard', 'linear'];
    const variants = diagnostics ? [...alternatives.filter(v => v !== selected), selected] : [selected];
    for (const variant of variants) {
      if (cancelled) throw Error('Cancelled');
      status(`${sample.id}: ${engine} ${variant} full resolution…`); await idle();
      const options = { full: true, cropBox: [crop.x, crop.y, crop.width, crop.height], autoBright: variant === 'auto', tone: variant };
      const rendered = await worker(engine, raw, options), image = frameCanvas(rendered.frame);
      if (image.width !== reference.width || image.height !== reference.height) { image.width = 1; throw Error('Geometry differs from reference; comparison refused.'); }
      const p = metricPixels(image), metrics = comparePixels(refPixels.data, p.data);
      record.variants[engine + '-' + variant] = { ms: rendered.ms, width: image.width, height: image.height, metricWidth: p.width, metricHeight: p.height, ...metrics };
      const old = frames.get(engine); if (old) { old.width = 1; old.height = 1; }
      frames.set(engine, image); draw(); showMetrics(record);
      $(engine === 'libraw' ? 'libLabel' : 'flashLabel').textContent = `${engine} — ${variant}, generic pipeline`;
    }
  }
  await bytesFor('/sample/' + sample.id, sample.sha256); await bytesFor('/jpeg/' + sample.id, sample.jpegSha256);
  record.originalsUnchanged = true;
  return record;
}

function showMetrics(record) {
  const table = document.createElement('table'), header = table.insertRow();
  for (const label of ['Render', 'RGB MAE ↓', 'Brightness difference', 'RGB ≥254 %']) { const th = document.createElement('th'); th.textContent = label; header.append(th); }
  for (const [name, m] of Object.entries(record.variants)) {
    const row = table.insertRow();
    for (const value of [name, m.meanAbsoluteRGB.toFixed(2), m.meanLumaDifference.toFixed(2), m.candidateClippedPercent.toFixed(2)]) row.insertCell().textContent = value;
  }
  const note = document.createElement('p'); note.textContent = '512-pixel downsample diagnostics in browser sRGB. RGB ≥254 counts pixels with any channel near the output ceiling; this is not a sensor clipping test. These measure difference from the reference, not perceptual color accuracy or full-resolution sharpness. No automatic exposure/color fitting.';
  $('metrics').replaceChildren(table, note);
}

async function persist() {
  const response = await fetch('/results', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report) });
  if (!response.ok) throw Error('Local report save failed.');
}
async function run(batch) {
  if (running) return;
  running = true; cancelled = false;
  for (const id of ['load', 'batch', 'pair', 'libTone', 'flashTone']) $(id).disabled = true;
  $('cancel').disabled = false;
  report = { suite: 'camera-pairs', started: new Date().toISOString(), batch,
    comparisonBasis: samples.every(s => s.nikon) ? 'camera-jpeg+nikon-export' : 'camera-jpeg',
    environment: { userAgent: navigator.userAgent, crossOriginIsolated }, packages: { librawWasm: '1.6.0', flashraw: '0.5.3' }, samples: [] };
  try {
    const chosen = batch ? samples : samples.filter(s => s.id === $('pair').value);
    for (const sample of chosen) { report.samples.push(await compare(sample, batch)); await persist(); }
    report.finished = new Date().toISOString(); await persist();
    status(`Complete: ${report.samples.length} camera JPEG comparisons saved locally. Originals unchanged.`);
  } catch (error) { report.error = error.message; await persist().catch(() => {}); status(error.message); }
  finally {
    running = false; for (const id of ['load', 'batch', 'pair', 'libTone', 'flashTone']) $(id).disabled = false; $('cancel').disabled = true;
  }
}
$('load').onclick = () => run(false); $('batch').onclick = () => run(true);
$('cancel').onclick = () => { cancelled = true; activeWorker?.cancel(); };

try {
  samples = (await (await fetch('/samples')).json()).filter(s => s.jpegSha256);
  if (!samples.length) throw Error('Select a camera-pair manifest with npm run pairs first.');
  $('nikonFigure').hidden = !samples.every(s => s.nikon);
  if (!$('nikonFigure').hidden) document.querySelector('.views').style.setProperty('--columns', '4');
  for (const sample of samples) {
    const option = document.createElement('option'); option.value = option.textContent = sample.id; $('pair').append(option);
    const button = document.createElement('button'), image = document.createElement('img'), label = document.createElement('div');
    image.src = '/jpeg/' + sample.id; image.loading = 'lazy'; image.alt = `${sample.id} camera JPEG reference`; label.textContent = `${sample.id} · ISO ${sample.iso}`;
    button.append(image, label); button.onclick = () => { if (!running) { $('pair').value = sample.id; status(`${sample.id} selected. Load comparison to render.`); } }; $('gallery').append(button);
  }
  $('pair').disabled = $('load').disabled = $('batch').disabled = false;
  status(`Ready: ${samples.length} reference pairs. Test selected pairs runs a fixed policy across all references.`);
} catch (error) { status(error.message); }
