(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const SETTINGS_DEFAULT = Object.freeze({ exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, pictureControl: 'Standard', temperature: 0, tint: 0, saturation: 0, sharpness: 0 });
  const HISTORY_LIMIT = 50;
  const detailTapTracker=OpenFotoGestures.createTapTracker();
  const CONTROL_LABELS = {
    exposure: v => `${Number(v).toFixed(1)} EV`, brightness: v => String(Math.round(v)), contrast: v => String(Math.round(v)),
    highlights: v => String(Math.round(v)), shadows: v => String(Math.round(v)), temperature: v => String(Math.round(v)),
    tint: v => String(Math.round(v)), saturation: v => String(Math.round(v)), sharpness: v => String(Math.round(v))
  };
  const LIMITS = {
    exposure: [-3, 3], brightness: [-100, 100], contrast: [-100, 100], highlights: [-100, 100], shadows: [-100, 100],
    temperature: [-100, 100], tint: [-100, 100], saturation: [-100, 100], sharpness: [0, 100]
  };
  function readRawQualityPreference() {
    try { return localStorage.getItem('open-foto-touch:raw-quality') === 'compatibility' ? 'compatibility' : 'high-precision'; }
    catch (_) { return 'high-precision'; }
  }
  const state = {
    file: null, fileName: '', fileType: '', isRaw: false, rawSource: '', rawWorker: null, sourceImage: null, rawPrecisionFrame: null,
    rawQuality: readRawQualityPreference(),
    rawAdjustedCanvas: null, rawAdjustedKey: '', rawRenderWorker: null, rawRenderRequestId: 0, rawRenderPending: new Map(),
    rawWorkerCancel: null, parsed: null, exifSegment: null, settings: { ...SETTINGS_DEFAULT },
    showOriginal: false, renderQueued: false, currentCanvas: null, loadGeneration: 0,
    rotation: 0, zoom: 1, panX: 0, panY: 0, pointers: new Map(), gesture: null,
    focusView: false, previousView: null, adjustmentsLocked: true,
    undoStack: [], redoStack: [], historyTransaction: null, crop: OpenFotoCrop.defaults(), pickingWhiteBalance:false, whiteBalanceTouch:null
  };

  function setStatus(text) { $('footerStatus').textContent = text; }
  function showToast(message, kind) {
    const node = $('toast');
    node.textContent = message;
    node.style.borderColor = kind === 'error' ? '#8a4c48' : '';
    node.style.background = kind === 'error' ? '#38211f' : '';
    node.style.color = kind === 'error' ? '#f2d1cc' : '';
    node.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => node.classList.remove('show'), 2500);
  }
  function setEnabled(enabled) {
    ['exportBtn', 'exportBottomBtn', 'saveRecipeBtn', 'resetBtn', 'resetAllBtn', 'beforeBtn', 'undoBtn', 'redoBtn', 'rotateLeftBtn', 'rotateRightBtn', 'zoomOutBtn', 'zoomInBtn', 'zoom100Btn', 'zoomFitBtn', 'fullscreenBtn'].forEach(id => { $(id).disabled = !enabled; });
    syncAdjustmentLock();
    syncHistoryButtons();
  }
  function syncAdjustmentLock() {
    const locked = state.adjustmentsLocked;
    document.querySelectorAll('#adjustmentsSidebar input.range, #adjustmentsSidebar #pictureControl').forEach(control => { control.disabled = locked; });
    ['resetBtn', 'resetAllBtn', 'loadRecipeBtn'].forEach(id => { $(id).disabled = locked || (id !== 'loadRecipeBtn' && !state.sourceImage); });
    $('adjustmentsSidebar').classList.toggle('adjustments-locked', locked);
    $('cropBtn').disabled = locked || !state.sourceImage;
    $('whiteBalancePicker').disabled=locked||!state.sourceImage;
    if(locked)setWhiteBalancePicker(false);
    syncCustomPresetButtons();
  }
  function presetStore() {return OpenFotoPresets.create(window.localStorage,SETTINGS_DEFAULT,LIMITS);}
  function syncCustomPresetButtons() {
    const selected=!!$('customPresetSelect').value;
    $('applyCustomPreset').disabled=!selected||!state.sourceImage||state.adjustmentsLocked;
    $('saveCustomPreset').disabled=!state.sourceImage;
    $('renameCustomPreset').disabled=!selected;
    $('deleteCustomPreset').disabled=!selected;
  }
  function presetMessage(message) {$('customPresetMessage').textContent=message;}
  function refreshCustomPresets(selected=$('customPresetSelect').value) {
    const select=$('customPresetSelect');
    try {
      const presets=presetStore().list();
      select.replaceChildren(new Option('Choose a preset',''));
      presets.forEach(p=>select.add(new Option(p.name,p.id)));
      select.value=presets.some(p=>p.id===selected)?selected:'';
      syncCustomPresetButtons();return presets;
    } catch(error) {presetMessage(error.message||'Preset storage is unavailable in this browser.');return null;}
  }
  function captureEditState() { return { settings: { ...state.settings }, rotation: state.rotation, crop: { ...state.crop } }; }
  function editStatesEqual(a, b) {
    return a.rotation === b.rotation && JSON.stringify(a.settings) === JSON.stringify(b.settings) && JSON.stringify(a.crop) === JSON.stringify(b.crop);
  }
  function syncHistoryButtons() {
    if (!$('undoBtn') || !$('redoBtn')) return;
    $('undoBtn').disabled = !state.sourceImage || !state.undoStack.length;
    $('redoBtn').disabled = !state.sourceImage || !state.redoStack.length;
  }
  function clearEditHistory() {
    detailTapTracker.reset();
    setWhiteBalancePicker(false);
    state.crop = OpenFotoCrop.defaults();
    state.undoStack = [];
    state.redoStack = [];
    state.historyTransaction = null;
    syncHistoryButtons();
  }
  function beginHistoryTransaction() {
    if (!state.sourceImage || state.historyTransaction) return;
    state.historyTransaction = captureEditState();
  }
  function commitHistoryTransaction() {
    if (!state.historyTransaction) return;
    const previous = state.historyTransaction;
    state.historyTransaction = null;
    if (editStatesEqual(previous, captureEditState())) return;
    state.undoStack.push(previous);
    if (state.undoStack.length > HISTORY_LIMIT) state.undoStack.shift();
    state.redoStack = [];
    syncHistoryButtons();
  }
  function recordEdit(action) {
    if (!state.sourceImage) return action();
    commitHistoryTransaction();
    const previous = captureEditState();
    action();
    if (editStatesEqual(previous, captureEditState())) return;
    state.undoStack.push(previous);
    if (state.undoStack.length > HISTORY_LIMIT) state.undoStack.shift();
    state.redoStack = [];
    syncHistoryButtons();
  }
  function applyEditState(snapshot, status) {
    const rotationChanged = state.rotation !== snapshot.rotation;
    state.settings = { ...snapshot.settings };
    state.rotation = snapshot.rotation;
    state.crop = OpenFotoCrop.normalize(snapshot.crop);
    if (rotationChanged) { state.panX = 0; state.panY = 0; }
    state.showOriginal = false;
    syncControls();
    renderPreview();
    setStatus(status);
    syncHistoryButtons();
  }
  function undoEdit() {
    commitHistoryTransaction();
    if (!state.undoStack.length || !state.sourceImage) return;
    state.redoStack.push(captureEditState());
    applyEditState(state.undoStack.pop(), 'Edit undone');
  }
  function redoEdit() {
    commitHistoryTransaction();
    if (!state.redoStack.length || !state.sourceImage) return;
    state.undoStack.push(captureEditState());
    applyEditState(state.redoStack.pop(), 'Edit redone');
  }
  function formatBytes(n) {
    if (!Number.isFinite(n)) return '—';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function removeManufacturerNames(value) {
    return String(value == null ? '' : value)
      .replace(/\b(?:Nikon(?:\s+Corporation)?|Canon(?:\s+(?:Inc\.?|Corporation))?|Sony(?:\s+Corporation)?|Fujifilm(?:\s+Holdings)?|Fuji Photo Film|Olympus(?:\s+Corporation)?|OM\s+(?:Digital|System)(?:\s+Solutions)?|Panasonic(?:\s+Corporation)?|Leica(?:\s+Camera)?|Pentax(?:\s+Ricoh)?|Ricoh(?:\s+Imaging)?|Hasselblad|Samsung(?:\s+Electronics)?|Kodak|GoPro|Apple(?:\s+Inc\.)?|DJI|Sigma(?:\s+Corporation)?|Tamron)\b/gi, '')
      .replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
  }

  async function decodeJpeg(bytes) {
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return bitmap;
    }
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.decoding = 'async';
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function decodeRaw(file, quality) {
    if (state.rawWorkerCancel) state.rawWorkerCancel();
    const worker = new Worker('raw-worker.mjs', { type: 'module' });
    state.rawWorker = worker;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error('RAW development took too long. Try a smaller file or another browser.')), 90000);
      function finish(error, frame) {
        clearTimeout(timeout);
        worker.terminate();
        if (state.rawWorker === worker) state.rawWorker = null;
        if (state.rawWorkerCancel === cancel) state.rawWorkerCancel = null;
        if (error) reject(error); else resolve(frame);
      }
      const cancel = () => finish(new Error('RAW development cancelled.'));
      state.rawWorkerCancel = cancel;
      worker.onerror = event => finish(new Error(event.message || 'RAW decoder could not start.'));
      worker.onmessage = event => {
        const result = event.data;
        if (result.error) finish(new Error(result.error));
        else if (result.width > 0 && result.height > 0 && result.data instanceof ArrayBuffer && result.format) finish(null, result);
        else finish(new Error('RAW decoder returned an invalid image.'));
      };
      worker.postMessage({ file, quality });
    });
  }

  async function decodeRawImage(file, generation, quality) {
    const frame = await decodeRaw(file, quality);
    if (generation !== state.loadGeneration) return null;
    if (frame.format === 'linear-rgb-f16') {
      const renderer = new Worker('raw-render-worker.mjs', { type: 'module' });
      const precisionFrame = { width: frame.width, height: frame.height };
      const canvas = document.createElement('canvas'); canvas.width = frame.width; canvas.height = frame.height;
      const initial = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('High-precision RAW rendering timed out.')), 30000);
        renderer.onerror = event => { clearTimeout(timeout); reject(new Error(event.message || 'High-precision renderer failed.')); };
        renderer.onmessage = event => {
          const result = event.data;
          if (result.error || result.type === 'render-error') { clearTimeout(timeout); reject(new Error(result.error)); return; }
          if (result.type !== 'rendered' || result.requestId !== 0) return;
          clearTimeout(timeout);
          canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.buffer), frame.width, frame.height), 0, 0);
          resolve();
        };
        renderer.postMessage({ type: 'init', width: frame.width, height: frame.height, buffer: frame.data, settings: SETTINGS_DEFAULT, requestId: 0 }, [frame.data]);
      });
      try { await initial; }
      catch (error) { renderer.terminate(); throw error; }
      if (generation !== state.loadGeneration) { renderer.terminate(); return null; }
      return { bitmap: canvas, precisionFrame, renderWorker: renderer };
    }
    const canvas = document.createElement('canvas'); canvas.width = frame.width; canvas.height = frame.height;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height), 0, 0);
    const bitmap = await createImageBitmap(canvas);
    if (generation !== state.loadGeneration) { bitmap.close(); return null; }
    return { bitmap, precisionFrame: null, renderWorker: null };
  }

  async function loadFile(file, options = {}) {
    if (!file) return;
    if (state.rawWorkerCancel) state.rawWorkerCancel();
    if (state.rawRenderWorker) {
      state.rawRenderWorker.terminate(); state.rawRenderWorker = null;
      for (const pending of state.rawRenderPending.values()) pending.reject(new Error('RAW render was cancelled.'));
      state.rawRenderPending.clear();
    }
    const generation = ++state.loadGeneration;
    setStatus('Opening photo…');
    $('fileName').textContent = file.name;
    try {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const rawTypes = ['nef','nrw','dng','arw','sr2','srf','arq','cr2','cr3','crw','raf','rw2','rwl','orf','ori','pef','srw','mrw'];
      const isRaw = rawTypes.includes(ext);
      let parsed, previewBytes = null, rawFallback = '', precisionFrame = null, renderWorker = null;
      const quality = options.quality || state.rawQuality;
      if (isRaw) {
        const arrayBuffer = await file.arrayBuffer();
        if (generation !== state.loadGeneration) return;
        try {
          parsed = OpenFotoTouchCore.parseTiff(arrayBuffer, 0);
          if (parsed.preview && parsed.preview.bytes) previewBytes = new Uint8Array(parsed.preview.bytes);
          if (previewBytes) {
            const previewMeta = OpenFotoTouchCore.parseJpegMetadata(previewBytes);
            parsed.exifSegment = previewMeta.exifSegment || null;
            const present = new Set((parsed.metadata || []).map(x => x.label));
            for (const item of (previewMeta.metadata || [])) if (!present.has(item.label)) parsed.metadata.push(item);
          }
          parsed.preview = null;
        } catch (_) {
          parsed = { metadata: [], nikonSettings: [], exifSegment: null, preview: null };
        }
        // Do not keep the full file-sized parser buffer alive while the decoder runs.
        try { parsed.bytes = null; } catch (_) {}
      } else if (['jpg', 'jpeg'].includes(ext) || file.type === 'image/jpeg') {
        const arrayBuffer = await file.arrayBuffer();
        if (generation !== state.loadGeneration) return;
        previewBytes = new Uint8Array(arrayBuffer);
        parsed = OpenFotoTouchCore.parseJpegMetadata(previewBytes);
      } else {
        throw new Error('Unsupported file type. Open a JPEG or supported RAW file.');
      }
      let image;
      if (isRaw) {
        setStatus('Developing RAW…');
        try {
          const decoded = await decodeRawImage(file, generation, quality);
          if (!decoded) return;
          image = decoded.bitmap;
          precisionFrame = decoded.precisionFrame;
          renderWorker = decoded.renderWorker;
        } catch (error) {
          if (generation !== state.loadGeneration) return;
          if (quality === 'high-precision') {
            try {
              const decoded = await decodeRawImage(file, generation, 'compatibility');
              if (!decoded) return;
              image = decoded.bitmap;
              renderWorker = decoded.renderWorker;
              options = { ...options, quality: 'compatibility' };
              rawFallback = 'High precision was unavailable; using Compatibility (8-bit).';
            } catch (_) {
              if (!previewBytes) throw error;
              rawFallback = error.message || 'Sensor decoding was unavailable.';
              image = await decodeJpeg(previewBytes);
            }
          } else {
            if (!previewBytes) throw error;
            rawFallback = error.message || 'Sensor decoding was unavailable.';
            image = await decodeJpeg(previewBytes);
          }
        }
      } else image = await decodeJpeg(previewBytes);
      if (generation !== state.loadGeneration) { if (image.close) image.close(); return; }

      if (state.sourceImage && typeof state.sourceImage.close === 'function') state.sourceImage.close();
      state.file = file;
      state.fileName = file.name;
      state.fileType = ext.toUpperCase();
      state.isRaw = isRaw;
      state.rawSource = isRaw ? (rawFallback && !rawFallback.startsWith('High precision') ? 'embedded-preview' : 'sensor') : '';
      state.rawPrecisionFrame = state.rawSource === 'sensor' ? precisionFrame : null;
      state.rawQuality = state.rawPrecisionFrame ? (options.quality || quality) : 'compatibility';
      try { localStorage.setItem('open-foto-touch:raw-quality', state.rawQuality); } catch (_) {}
      state.rawAdjustedCanvas = null; state.rawAdjustedKey = '';
      state.sourceImage = image;
      state.rawRenderWorker = renderWorker;
      state.rawRenderRequestId = 0; state.rawRenderPending.clear();
      if (renderWorker) {
        state.rawAdjustedCanvas = image;
        state.rawAdjustedKey = JSON.stringify(SETTINGS_DEFAULT);
        renderWorker.onmessage = handleRawRenderMessage;
        renderWorker.onerror = event => {
          for (const pending of state.rawRenderPending.values()) pending.reject(new Error(event.message || 'High-precision renderer failed.'));
          state.rawRenderPending.clear();
          showToast(event.message || 'High-precision renderer failed. Choose Compatibility (8-bit).', 'error');
        };
      }
      state.parsed = parsed;
      state.exifSegment = parsed.exifSegment || null;
      state.settings = options.preserve?.settings ? { ...options.preserve.settings } : { ...SETTINGS_DEFAULT };
      state.showOriginal = false;
      state.rotation = 0; state.zoom = 1; state.panX = 0; state.panY = 0;
      clearEditHistory();
      if (options.preserve) {
        state.rotation = options.preserve.rotation; state.crop = { ...options.preserve.crop };
        state.zoom = options.preserve.zoom; state.panX = options.preserve.panX; state.panY = options.preserve.panY;
      }
      syncControls();
      renderLoadedState(file);
      updateRawQualityControl();
      if (rawFallback.startsWith('High precision')) showToast(rawFallback);
      renderPreview();
      setEnabled(true);
      setStatus(isRaw ? (state.rawSource === 'sensor' ? 'RAW developed' : 'RAW preview opened') : 'JPEG opened');
      if (!rawFallback.startsWith('High precision')) showToast(isRaw ? (state.rawSource === 'sensor' ? 'RAW developed' : 'Using embedded preview; sensor development was unavailable.') : 'Photo opened');
    } catch (error) {
      if (generation !== state.loadGeneration) return;
      setStatus('Could not open photo');
      showToast(error && error.message ? error.message : 'The file could not be opened.', 'error');
      if (!options.preserve) $('fileName').textContent = 'No photo selected';
      throw error;
    }
  }

  function renderLoadedState(file) {
    $('dropzone').classList.add('hidden');
    $('canvasShell').classList.remove('hidden');
    $('fileName').textContent = state.fileName;
    $('fileType').textContent = state.isRaw ? `${state.fileType} · RAW` : `${state.fileType} · FULL IMAGE`;
    $('fileInfo').innerHTML = `<div class="k">Image size</div><div class="v">${state.sourceImage.width} × ${state.sourceImage.height}</div><div class="k">File size</div><div class="v">${formatBytes(file.size)}</div>`;
    $('sourceHint').textContent = state.isRaw
      ? (state.rawSource === 'sensor' ? 'Sensor-derived RAW rendering. The source file is never overwritten.' : 'Embedded camera preview shown; sensor decoding was unavailable. The source file is never overwritten.')
      : 'Full-resolution JPEG editing. The original file is never overwritten.';
    $('stageStatus').textContent = state.isRaw ? (state.rawSource === 'sensor' ? 'RAW' : 'RAW PREVIEW') : 'JPEG';
    $('stageStatus').classList.remove('hidden');
    renderMetadata(state.parsed);
  }

  function renderMetadata(parsed) {
    const metadata = (parsed && parsed.metadata) || [];
    const camera = $('cameraInfo');
    const visibleMetadata = metadata.map(item => {
      const label = removeManufacturerNames(item.label);
      const value = removeManufacturerNames(item.value);
      return { label: item.label === 'Camera' ? 'Camera model' : label, value };
    }).filter(item => item.label && item.value);
    if (!visibleMetadata.length) {
      camera.className = 'empty-camera';
      camera.textContent = 'No photo details were found in this file.';
    } else {
      camera.className = 'camera-list';
      camera.innerHTML = visibleMetadata.map(item => `<div class="camera-row"><span class="camera-key">${escapeHtml(item.label)}</span><span class="camera-value">${escapeHtml(item.value)}</span></div>`).join('');
    }
    const maker = (parsed && parsed.nikonSettings) || [];
    const makerNode = $('makerInfo');
    const visibleMaker = maker.slice(0, 28).map(item => ({
      name: removeManufacturerNames(item.name), value: removeManufacturerNames(item.value)
    })).filter(item => item.name && item.value);
    if (!visibleMaker.length) {
      makerNode.className = 'empty-camera';
      makerNode.textContent = 'No additional camera settings were found in this file.';
    } else {
      makerNode.className = 'camera-list';
      makerNode.innerHTML = visibleMaker.map(item => `<div class="camera-row"><span class="camera-key">${escapeHtml(item.name)}</span><span class="camera-value">${escapeHtml(item.value)}</span></div>`).join('');
      if (maker.length > 28) makerNode.innerHTML += `<div class="hint">${maker.length - 28} additional camera fields not shown.</div>`;
    }
  }

  function syncControls() {
    for (const [key, value] of Object.entries(state.settings)) {
      const input = $(key);
      if (!input) continue;
      input.value = value;
      if (CONTROL_LABELS[key]) $(`${key}Value`).textContent = CONTROL_LABELS[key](value);
    }
  }

  function updateRawQualityControl() {
    const available = state.isRaw && state.rawSource === 'sensor';
    $('rawQualityWrap').classList.toggle('hidden', !available);
    $('rawQualityControl').value = state.rawQuality;
  }

  async function changeRawQuality(quality) {
    if (!state.file || !state.isRaw || state.rawSource !== 'sensor' || !['high-precision', 'compatibility'].includes(quality) || quality === state.rawQuality) return;
    commitHistoryTransaction();
    const preserve = {
      settings: { ...state.settings }, rotation: state.rotation, crop: { ...state.crop },
      undoStack: state.undoStack.slice(), redoStack: state.redoStack.slice(), zoom: state.zoom, panX: state.panX, panY: state.panY
    };
    const file = state.file;
    setStatus(`Switching RAW quality to ${quality === 'high-precision' ? 'High precision' : 'Compatibility (8-bit)'}…`);
    try {
      await loadFile(file, { quality, preserve });
      state.undoStack = preserve.undoStack; state.redoStack = preserve.redoStack;
      state.zoom = preserve.zoom; state.panX = preserve.panX; state.panY = preserve.panY;
      syncHistoryButtons(); renderPreview();
      showToast(`RAW quality: ${quality === 'high-precision' ? 'High precision' : 'Compatibility (8-bit)'}`);
    } catch (error) {
      $('rawQualityControl').value = state.rawQuality;
      showToast(error.message || 'Could not switch RAW quality.', 'error');
    }
  }

  function rawPrecisionCanvas(settings) {
    if (!state.rawPrecisionFrame) return null;
    if (JSON.stringify(settings) === JSON.stringify(SETTINGS_DEFAULT)) return state.sourceImage;
    const key = JSON.stringify(settings);
    if (state.rawAdjustedCanvas && state.rawAdjustedKey === key) return state.rawAdjustedCanvas;
    requestRawRender(settings).catch(() => {});
    return state.rawAdjustedCanvas || state.sourceImage;
  }

  function requestRawRender(settings) {
    const key = JSON.stringify(settings);
    if (!state.rawPrecisionFrame || !state.rawRenderWorker || state.rawAdjustedKey === key) return Promise.resolve();
    for (const pending of state.rawRenderPending.values()) if (pending.key === key) return pending.promise;
    const requestId = ++state.rawRenderRequestId;
    let resolve, reject;
    const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
    state.rawRenderPending.set(requestId, { key, promise, resolve, reject });
    state.rawRenderWorker.postMessage({ type: 'render', requestId, settings });
    return promise;
  }

  function handleRawRenderMessage(event) {
    const result = event.data;
    const pending = state.rawRenderPending.get(result.requestId);
    if (!pending) return;
    state.rawRenderPending.delete(result.requestId);
    if (result.type === 'rendered' && result.requestId === state.rawRenderRequestId) {
      const canvas = document.createElement('canvas'); canvas.width = result.width; canvas.height = result.height;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(result.buffer), result.width, result.height), 0, 0);
      state.rawAdjustedCanvas = canvas; state.rawAdjustedKey = pending.key;
      renderPreview();
      pending.resolve();
    } else if (result.type === 'render-error') {
      const error = new Error(result.error || 'High-precision rendering failed.');
      pending.reject(error); showToast(error.message, 'error');
    } else pending.resolve();
  }

  function applyAdjustments(imageData, settings) {
    return OpenFotoTouchCore.adjustPixels(imageData, settings);
  }

  function setWhiteBalancePicker(active) {
    detailTapTracker.reset();
    state.pickingWhiteBalance=active;state.whiteBalanceTouch=null;
    $('whiteBalancePicker').setAttribute('aria-pressed',String(active));
    $('whiteBalancePicker').textContent=active?'Cancel white balance picker':'Pick white balance';
    $('canvasShell').classList.toggle('picking-white-balance',active);
    $('whiteBalanceHint').textContent=active?'Tap a neutral gray or white area in the photo. Tap Cancel or press Escape to stop.':'Pick a neutral gray or white area in the photo.';
  }
  function pickWhiteBalance(event) {
    if(state.adjustmentsLocked||!state.sourceImage)return;
    const rect=$('canvasShell').getBoundingClientRect(),metrics=fitMetrics();
    const g=OpenFotoCrop.geometry(state.sourceImage,state.rotation,state.crop);
    const point=OpenFotoWhiteBalance.sourcePoint(event.clientX-rect.left,event.clientY-rect.top,metrics,state,state.sourceImage,g,state.rotation);
    try {
      if(!point)throw new Error('Tap inside the photo, rather than its border.');
      const image=state.sourceImage;
      const x=Math.max(0,Math.floor(point.x)-2),y=Math.max(0,Math.floor(point.y)-2);
      const width=Math.min(5,image.width-x),height=Math.min(5,image.height-y);
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,x,y,width,height,0,0,width,height);
      const data=ctx.getImageData(0,0,width,height).data;
      let r=0,green=0,b=0,count=0;
      for(let i=0;i<data.length;i+=4){if(data[i+3]){r+=data[i];green+=data[i+1];b+=data[i+2];count++;}}
      if(!count)throw new Error('Could not sample that area. Try another point.');
      const result=OpenFotoWhiteBalance.correction(r/count,green/count,b/count,Number(state.settings.exposure));
      recordEdit(()=>{state.settings.temperature=result.temperature;state.settings.tint=result.tint;state.showOriginal=false;syncControls();});
      setWhiteBalancePicker(false);renderPreview();
      const message=result.limited?'White balance adjusted to control limits. Fine-tune Temperature and Tint.':'White balance applied. Undo restores the previous settings.';
      $('whiteBalanceHint').textContent=message;setStatus('White balance applied · Unsaved adjustments');showToast(message);
    }catch(error){$('whiteBalanceHint').textContent=error.message;showToast(error.message,'error');}
  }

  function renderToCanvas(image, settings, maxDimension) {
    const highPrecision = image === state.sourceImage && !!state.rawPrecisionFrame;
    if (highPrecision) image = rawPrecisionCanvas(settings);
    const srcW = image.width || image.naturalWidth;
    const srcH = image.height || image.naturalHeight;
    const scale = maxDimension ? Math.min(1, maxDimension / Math.max(srcW, srcH)) : 1;
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    applyCanvasAdjustments(canvas, highPrecision ? { ...SETTINGS_DEFAULT, sharpness: settings.sharpness } : settings, 1.1);
    const g = OpenFotoCrop.geometry(canvas,state.rotation,state.crop);
    const output = document.createElement('canvas');
    output.width = Math.max(1,Math.round(g.outputW)); output.height = Math.max(1,Math.round(g.outputH));
    const outputContext = output.getContext('2d');
    outputContext.translate(output.width/2,output.height/2);
    OpenFotoCrop.draw(outputContext,canvas,state.rotation,state.crop);
    return output;
  }

  function applyCanvasAdjustments(canvas, settings, blurRadius) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyAdjustments(imageData, settings);
    ctx.putImageData(imageData, 0, 0);
    const sharpness = Math.max(0, Math.min(100, Number(settings.sharpness) || 0));
    if (!sharpness || blurRadius <= 0) return;
    const amount = sharpness / 100 * 1.75;
    const original = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = canvas.width; blurCanvas.height = canvas.height;
    const blurCtx = blurCanvas.getContext('2d', { willReadFrequently: true });
    blurCtx.filter = `blur(${Math.max(0.15, blurRadius)}px)`;
    blurCtx.drawImage(canvas, 0, 0);
    blurCtx.filter = 'none';
    const blurred = blurCtx.getImageData(0, 0, canvas.width, canvas.height);
    const out = original.data, soft = blurred.data;
    for (let i = 0; i < out.length; i += 4) {
      out[i] = Math.max(0, Math.min(255, out[i] + (out[i] - soft[i]) * amount));
      out[i + 1] = Math.max(0, Math.min(255, out[i + 1] + (out[i + 1] - soft[i + 1]) * amount));
      out[i + 2] = Math.max(0, Math.min(255, out[i + 2] + (out[i + 2] - soft[i + 2]) * amount));
    }
    ctx.putImageData(original, 0, 0);
  }

  function rotateCanvas(source, rotation) {
    const angle = ((rotation % 360) + 360) % 360;
    if (!angle) return source;
    const canvas = document.createElement('canvas');
    canvas.width = angle % 180 ? source.height : source.width;
    canvas.height = angle % 180 ? source.width : source.height;
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(angle * Math.PI / 180);
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    return canvas;
  }

  function fitMetrics() {
    if (!state.sourceImage) return null;
    const shell = $('canvasShell');
    const rect = shell.getBoundingClientRect();
    const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
    const srcW = state.sourceImage.width || state.sourceImage.naturalWidth;
    const srcH = state.sourceImage.height || state.sourceImage.naturalHeight;
    const rotated = state.rotation % 180 !== 0;
    const geometry = OpenFotoCrop.geometry(state.sourceImage,state.rotation,state.crop);
    const imageW = geometry.outputW, imageH = geometry.outputH;
    const fitScale = Math.min(width / imageW, height / imageH);
    return { width, height, srcW, srcH, fitScale, imageW, imageH };
  }

  function updateZoomLabel(metrics) {
    if (!metrics) { $('zoomValue').textContent = 'Fit'; return; }
    const percent = Math.round(state.zoom * metrics.fitScale * 100);
    $('zoomValue').textContent = state.zoom <= 1.001 ? 'Fit' : `${percent}%`;
  }

  function clampPan(metrics) {
    const shownW = metrics.imageW * metrics.fitScale * state.zoom;
    const shownH = metrics.imageH * metrics.fitScale * state.zoom;
    state.panX = Math.max(-Math.max(0, (shownW - metrics.width) / 2), Math.min(Math.max(0, (shownW - metrics.width) / 2), state.panX));
    state.panY = Math.max(-Math.max(0, (shownH - metrics.height) / 2), Math.min(Math.max(0, (shownH - metrics.height) / 2), state.panY));
  }

  function renderViewport(canvas, settings, metrics, view=state, pixelRatio=window.devicePixelRatio || 1) {
    const dpr = Math.min(3, Math.max(1, pixelRatio));
    const width = Math.max(1, Math.round(metrics.width * dpr));
    const height = Math.max(1, Math.round(metrics.height * dpr));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, width, height);
    const scale = metrics.fitScale * view.zoom * dpr;
    ctx.save();
    ctx.translate((metrics.width / 2 + view.panX) * dpr, (metrics.height / 2 + view.panY) * dpr);
    ctx.scale(scale, scale);
    ctx.beginPath(); ctx.rect(-metrics.imageW/2,-metrics.imageH/2,metrics.imageW,metrics.imageH); ctx.clip();
    const highPrecision = !!state.rawPrecisionFrame;
    OpenFotoCrop.draw(ctx, highPrecision ? rawPrecisionCanvas(settings) : state.sourceImage,state.rotation,state.crop);
    ctx.restore();
    applyCanvasAdjustments(canvas, highPrecision ? { ...SETTINGS_DEFAULT, sharpness: settings.sharpness } : settings, 1.1 * scale);
  }

  let analysisCache=null;
  function updateImageAnalysis(settings) {
    if(!$('imageAnalysis').open) return;
    const key=JSON.stringify([settings,state.rotation,state.crop]);
    if(!analysisCache || analysisCache.source!==state.sourceImage || analysisCache.key!==key) {
      const g=OpenFotoCrop.geometry(state.sourceImage,state.rotation,state.crop);
      const factor=Math.min(1,512/Math.max(g.outputW,g.outputH));
      const canvas=document.createElement('canvas');
      const width=Math.max(1,Math.round(g.outputW*factor)),height=Math.max(1,Math.round(g.outputH*factor));
      renderViewport(canvas,settings,{width,height,imageW:g.outputW,imageH:g.outputH,fitScale:Math.min(width/g.outputW,height/g.outputH)}, {zoom:1,panX:0,panY:0},1);
      const pixels=canvas.getContext('2d').getImageData(0,0,width,height);
      analysisCache={source:state.sourceImage,key,result:OpenFotoAnalysis.analyze(pixels.data)};
    }
    const result=analysisCache.result;
    OpenFotoAnalysis.plot($('histogram'),result);
    const percent=n=>`${(result.count?100*n/result.count:0).toFixed(1)}%`;
    const summary=`Shadow clipping: ${percent(result.shadows)} · Highlight clipping: ${percent(result.highlights)} (sampled)`;
    $('analysisSummary').textContent=summary;
    $('histogram').setAttribute('aria-label',`Brightness histogram of the whole cropped image. ${summary}`);
  }

  function renderPreview() {
    if (!state.sourceImage) return;
    if (state.renderQueued) return;
    state.renderQueued = true;
    requestAnimationFrame(() => {
      state.renderQueued = false;
      if (!state.sourceImage) return;
      const canvas = $('preview');
      const metrics = fitMetrics();
      if (!metrics) return;
      clampPan(metrics);
      canvas.style.width = '100%'; canvas.style.height = '100%';
      const settings=state.showOriginal ? SETTINGS_DEFAULT : state.settings;
      renderViewport(canvas, settings, metrics);
      updateImageAnalysis(settings);
      if($('shadowWarning').checked || $('highlightWarning').checked) {
        const ctx=canvas.getContext('2d');
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
        OpenFotoAnalysis.overlay(pixels.data,$('shadowWarning').checked,$('highlightWarning').checked);
        ctx.putImageData(pixels,0,0);
      }
      state.currentCanvas = canvas;
      updateZoomLabel(metrics);
      $('canvasShell').setAttribute('aria-label', `Photo preview at ${$('zoomValue').textContent}. Double-tap or double-click to switch between 100% and Fit. Use plus and minus to zoom and arrow keys to pan.`);
      $('beforeBtn').textContent = state.showOriginal ? 'Showing original' : 'Hold to compare';
      $('beforeBtn').setAttribute('aria-pressed', String(state.showOriginal));
      $('stageStatus').textContent = state.showOriginal ? 'ORIGINAL' : (state.isRaw ? (state.rawSource === 'sensor' ? 'RAW' : 'RAW PREVIEW') : 'JPEG');
    });
  }

  function setZoom(zoom, anchorX, anchorY) {
    const metrics = fitMetrics();
    if (!metrics) return;
    const oldZoom = state.zoom;
    const maxZoom = Math.min(64, Math.max(8, 3 / metrics.fitScale));
    const nextZoom = Math.max(1, Math.min(maxZoom, zoom));
    const x = Number.isFinite(anchorX) ? anchorX - metrics.width / 2 : 0;
    const y = Number.isFinite(anchorY) ? anchorY - metrics.height / 2 : 0;
    state.panX = x - (x - state.panX) * (nextZoom / oldZoom);
    state.panY = y - (y - state.panY) * (nextZoom / oldZoom);
    state.zoom = nextZoom;
    clampPan(metrics);
    renderPreview();
  }

  function toggleDetailZoom(event){
    const metrics=fitMetrics();if(!metrics)return;
    if(state.zoom>1.001){state.zoom=1;state.panX=0;state.panY=0;renderPreview();return;}
    const rect=$('canvasShell').getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    const scale=metrics.fitScale*state.zoom;
    if(Math.abs(x-metrics.width/2-state.panX)>metrics.imageW*scale/2||Math.abs(y-metrics.height/2-state.panY)>metrics.imageH*scale/2)return;
    if(metrics.fitScale>=1){showToast('Photo already fits at 100% or larger. Use + for more magnification.');return;}
    setZoom(1/metrics.fitScale,x,y);
  }

  function rotateBy(degrees) {
    if (!state.sourceImage) return;
    recordEdit(() => {
      state.rotation = (state.rotation + degrees + 360) % 360;
      const c = state.crop;
      state.crop = degrees > 0 ? { x:1-c.y-c.h,y:c.x,w:c.h,h:c.w,angle:c.angle } : { x:c.y,y:1-c.x-c.w,w:c.h,h:c.w,angle:c.angle };
      state.panX = 0; state.panY = 0;
      renderPreview();
      setStatus(`Image rotated ${state.rotation}° · Unsaved adjustments`);
    });
  }

  function setSidebarVisible(sidebar, visible) {
    const workspace = $('workspace');
    const leftVisible = sidebar === 'photo' ? visible : !workspace.classList.contains('hide-photo-sidebar');
    const rightVisible = sidebar === 'adjustments' ? visible : !workspace.classList.contains('hide-adjustments-sidebar');
    workspace.classList.toggle('hide-photo-sidebar', !leftVisible);
    workspace.classList.toggle('hide-adjustments-sidebar', !rightVisible);
    workspace.classList.toggle('hide-both-sidebars', !leftVisible && !rightVisible);
    const button = $(sidebar === 'photo' ? 'photoSidebarToggle' : 'adjustmentsSidebarToggle');
    button.setAttribute('aria-expanded', String(visible));
    const name = sidebar === 'photo' ? 'details' : 'adjustments';
    button.title = `${visible ? 'Hide' : 'Show'} ${sidebar === 'photo' ? 'photo details' : 'adjustments'}`;
    button.textContent = `${visible ? 'Hide' : 'Show'} ${name}`;
    renderPreview();
  }

  function leaveFocusView() {
    if (!state.focusView) return;
    state.focusView = false;
    state.nativeFullscreen = false;
    $('appRoot').classList.remove('focus-view');
    $('fullscreenBtn').setAttribute('aria-pressed', 'false');
    $('fullscreenBtn').title = 'View photo full screen';
    $('fullscreenBtn').querySelector('span').textContent = 'Full screen';
    const previous = state.previousView;
    state.previousView = null;
    if (previous) { state.zoom = previous.zoom; state.panX = previous.panX; state.panY = previous.panY; }
    renderPreview();
  }

  async function toggleFocusView() {
    const app = $('appRoot');
    const currentFullscreen = document.fullscreenElement || document.webkitFullscreenElement;
    if (state.focusView) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (currentFullscreen && exit) {
        try { await exit.call(document); } catch (_) { /* leave the in-app focus view active until the user exits it */ }
      }
      leaveFocusView();
      return;
    }

    state.previousView = { zoom: state.zoom, panX: state.panX, panY: state.panY };
    state.focusView = true;
    state.nativeFullscreen = false;
    state.zoom = 1; state.panX = 0; state.panY = 0;
    app.classList.add('focus-view');
    $('fullscreenBtn').setAttribute('aria-pressed', 'true');
    $('fullscreenBtn').title = 'Exit full screen';
    $('fullscreenBtn').querySelector('span').textContent = 'Exit full screen';
    renderPreview();

    const request = app.requestFullscreen || app.webkitRequestFullscreen;
    if (request) {
      try {
        if (app.requestFullscreen) await app.requestFullscreen({ navigationUI: 'hide' });
        else await request.call(app);
        state.nativeFullscreen = true;
      } catch (_) { /* CSS focus view remains available where native full screen is unavailable */ }
    }
  }

  function handleFullscreenChange() {
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    if (state.focusView && state.nativeFullscreen && active !== $('appRoot')) leaveFocusView();
  }

  function pointerMidpoint(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function pointerDistance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function startGesture() {
    const points = [...state.pointers.values()];
    if (points.length >= 2) {
      state.gesture = { type: 'pinch', distance: Math.max(1, pointerDistance(points[0], points[1])), zoom: state.zoom,
        panX: state.panX, panY: state.panY, midpoint: pointerMidpoint(points[0], points[1]) };
    } else if (points.length === 1) {
      state.gesture = { type: 'pan', x: points[0].x, y: points[0].y, panX: state.panX, panY: state.panY };
    } else state.gesture = null;
  }

  function updateGesture() {
    const points = [...state.pointers.values()];
    const gesture = state.gesture;
    if (!gesture || !points.length) return;
    const metrics = fitMetrics();
    if (!metrics) return;
    if (points.length >= 2) {
      if (gesture.type !== 'pinch') { startGesture(); return; }
      const midpoint = pointerMidpoint(points[0], points[1]);
      const maxZoom = Math.min(64, Math.max(8, 3 / metrics.fitScale));
      const nextZoom = Math.max(1, Math.min(maxZoom, gesture.zoom * pointerDistance(points[0], points[1]) / gesture.distance));
      const startX = gesture.midpoint.x - metrics.width / 2, startY = gesture.midpoint.y - metrics.height / 2;
      const currentX = midpoint.x - metrics.width / 2, currentY = midpoint.y - metrics.height / 2;
      state.zoom = nextZoom;
      state.panX = currentX - ((startX - gesture.panX) / gesture.zoom) * nextZoom;
      state.panY = currentY - ((startY - gesture.panY) / gesture.zoom) * nextZoom;
    } else if (gesture.type === 'pan' && state.zoom > 1.001) {
      state.panX = gesture.panX + points[0].x - gesture.x;
      state.panY = gesture.panY + points[0].y - gesture.y;
    }
    clampPan(metrics);
    renderPreview();
  }

  function updateFromControl(key, value, deferHistoryCommit) {
    if (state.adjustmentsLocked) return;
    beginHistoryTransaction();
    const [min, max] = LIMITS[key];
    const val = Math.max(min, Math.min(max, Number(value)));
    state.settings[key] = val;
    $(`${key}Value`).textContent = CONTROL_LABELS[key](val);
    if (state.showOriginal) state.showOriginal = false;
    renderPreview();
    setStatus('Unsaved adjustments');
    if (!deferHistoryCommit) commitHistoryTransaction();
  }

  function resetSettings() {
    if (state.adjustmentsLocked) return;
    recordEdit(() => {
      state.settings = { ...SETTINGS_DEFAULT };
      state.showOriginal = false;
      syncControls();
      renderPreview();
      setStatus(state.file ? 'Adjustments reset' : 'Ready');
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function exportJpeg() {
    if (!state.sourceImage) return;
    const g=OpenFotoCrop.geometry(state.sourceImage,state.rotation,state.crop);
    const stem=state.fileName.replace(/\.[^.]+$/, '')||'edited-photo';
    OpenFotoExport.open(Math.round(g.outputW),Math.round(g.outputH),`${stem}_edited.jpg`,saveExportJpeg);
  }

  async function saveExportJpeg(options) {
    setStatus('Preparing JPEG…');
    $('exportBtn').disabled = true;
    $('exportBottomBtn').disabled = true;
    try {
      if (state.rawPrecisionFrame) await requestRawRender(state.settings);
      // Full dimensions of the source JPEG or the NEF's embedded preview.
      let canvas = renderToCanvas(state.sourceImage, state.settings, 0);
      if(canvas.width!==options.width || canvas.height!==options.height) {
        const resized=document.createElement('canvas');resized.width=options.width;resized.height=options.height;
        const ctx=resized.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(canvas,0,0,resized.width,resized.height);canvas.width=1;canvas.height=1;canvas=resized;
      }
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('JPEG encoding failed.')), 'image/jpeg', options.quality));
      const encoded = new Uint8Array(await blob.arrayBuffer());
      const withExif = state.exifSegment ? OpenFotoTouchCore.injectExif(encoded, state.exifSegment) : encoded;
      const outBlob = new Blob([withExif], { type: 'image/jpeg' });
      downloadBlob(outBlob, options.filename);
      setStatus('JPEG exported');
      showToast('Edited JPEG exported');
    } catch (error) {
      setStatus('Export failed');
      showToast(error && error.message ? error.message : 'JPEG export failed.', 'error');
      throw error;
    } finally {
      $('exportBtn').disabled = false;
      $('exportBottomBtn').disabled = false;
    }
  }

  function saveRecipe() {
    if (!state.file) return;
    const recipe = {
      format: 'open-foto-touch-recipe', version: 1, appVersion: '0.3.14', rotation: state.rotation, crop: { ...state.crop },
      sourceFile: state.fileName, sourceType: state.fileType,
      savedAt: new Date().toISOString(), settings: { ...state.settings },
      ...(state.isRaw && state.rawSource === 'sensor' ? { rawQuality: state.rawQuality } : {})
    };
    const stem = state.fileName.replace(/\.[^.]+$/, '') || 'photo';
    downloadBlob(new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json' }), `${stem}.rpd.json`);
    setStatus('Recipe saved');
    showToast('Adjustment recipe saved');
  }

  async function loadRecipeFile(file) {
    if (!file || state.adjustmentsLocked) return;
    try {
      const recipe = JSON.parse(await file.text());
      if (!recipe || !['open-foto-touch-recipe', 'photo-desk-editor-recipe', 'nikon-photo-desk-recipe'].includes(recipe.format) || recipe.version !== 1 || !recipe.settings) {
        throw new Error('This is not a supported Open Foto Touch recipe.');
      }
      if (state.adjustmentsLocked) return;
      if (state.isRaw && state.rawSource === 'sensor' && ['high-precision', 'compatibility'].includes(recipe.rawQuality)) {
        await changeRawQuality(recipe.rawQuality);
      }
      recordEdit(() => {
        for (const key of Object.keys(SETTINGS_DEFAULT)) {
          if (key === 'pictureControl') {
            const allowed = ['Standard', 'Neutral', 'Vivid', 'Monochrome', 'Portrait', 'Landscape'];
            if (allowed.includes(recipe.settings[key])) state.settings[key] = recipe.settings[key];
            continue;
          }
          const value = Number(recipe.settings[key]);
          if (Number.isFinite(value)) {
            const [min, max] = LIMITS[key];
            state.settings[key] = Math.min(max, Math.max(min, value));
          }
        }
        state.rotation = [0, 90, 180, 270].includes(Number(recipe.rotation)) ? Number(recipe.rotation) : 0;
        state.crop = OpenFotoCrop.normalize(recipe.crop);
        state.panX = 0; state.panY = 0;
        state.showOriginal = false;
        syncControls();
        renderPreview();
        setStatus('Recipe loaded');
      });
      showToast('Recipe applied');
    } catch (error) {
      showToast(error && error.message ? error.message : 'Could not load recipe.', 'error');
    }
  }

  function openPicker() { $('fileInput').click(); }
  $('openBtn').addEventListener('click', openPicker);
  $('dropOpenBtn').addEventListener('click', e => { e.stopPropagation(); openPicker(); });
  $('dropzone').addEventListener('click', e => { if (e.target.id !== 'dropOpenBtn') openPicker(); });
  $('dropzone').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } });
  $('fileInput').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (file) { try { await loadFile(file); } catch (_) {} }
    e.target.value = '';
  });
  $('saveRecipeBtn').addEventListener('click', saveRecipe);
  $('exportBtn').addEventListener('click', exportJpeg);
  $('exportBottomBtn').addEventListener('click', exportJpeg);
  $('resetBtn').addEventListener('click', resetSettings);
  $('resetAllBtn').addEventListener('click', resetSettings);
  $('undoBtn').addEventListener('click', undoEdit);
  $('whiteBalancePicker').addEventListener('click',()=>{
    if(state.adjustmentsLocked||!state.sourceImage)return;
    if(!state.pickingWhiteBalance&&state.settings.pictureControl==='Monochrome'){showToast('Choose a color tone preset before picking white balance.');return;}
    setWhiteBalancePicker(!state.pickingWhiteBalance);
    if(state.pickingWhiteBalance){state.showOriginal=false;renderPreview();if(window.innerWidth<=900)$('canvasShell').scrollIntoView({block:'center',behavior:'smooth'});}
  });
  $('customPresetSelect').addEventListener('change',()=>{
    const presets=refreshCustomPresets();
    const preset=presets?.find(p=>p.id===$('customPresetSelect').value);
    if(preset)$('customPresetName').value=preset.name;
    if(presets)presetMessage('');
  });
  $('saveCustomPreset').addEventListener('click',()=>{
    if(!state.sourceImage)return;
    try {
      const id=presetStore().save($('customPresetName').value,state.settings);
      refreshCustomPresets(id);presetMessage('Preset saved on this device.');
    }catch(error){presetMessage(error.message||'Could not save the preset.');}
  });
  $('applyCustomPreset').addEventListener('click',()=>{
    if(state.adjustmentsLocked||!state.sourceImage)return;
    try {
      const preset=presetStore().list().find(p=>p.id===$('customPresetSelect').value);
      if(!preset)throw new Error('Select an existing preset.');
      recordEdit(()=>{state.settings={...preset.settings};state.showOriginal=false;syncControls();});
      renderPreview();setStatus(`Preset applied: ${preset.name}`);presetMessage('Preset applied. Undo restores your previous settings.');
    }catch(error){presetMessage(error.message||'Could not apply the preset.');}
  });
  $('renameCustomPreset').addEventListener('click',()=>{
    try {
      presetStore().rename($('customPresetSelect').value,$('customPresetName').value);
      refreshCustomPresets();presetMessage('Preset renamed.');
    }catch(error){presetMessage(error.message||'Could not rename the preset.');}
  });
  $('deleteCustomPreset').addEventListener('click',()=>{
    const select=$('customPresetSelect'),name=select.selectedOptions[0]?.textContent;
    if(!select.value||!confirm(`Delete preset “${name}” from this device?`))return;
    try {presetStore().remove(select.value);refreshCustomPresets('');$('customPresetName').value='';presetMessage('Preset deleted. Current photo settings are unchanged.');}
    catch(error){presetMessage(error.message||'Could not delete the preset.');}
  });
  window.addEventListener('storage',event=>{if(event.key===OpenFotoPresets.KEY||event.key===null)refreshCustomPresets();});
  refreshCustomPresets();
  $('cropBtn').addEventListener('click', () => {
    if (state.adjustmentsLocked || !state.sourceImage) return;
    OpenFotoCrop.open(state.sourceImage,state.rotation,state.crop, crop => {
      recordEdit(() => { state.crop = crop; state.zoom = 1; state.panX = 0; state.panY = 0; });
      renderPreview(); setStatus('Crop applied · Unsaved adjustments');
    });
  });
  $('redoBtn').addEventListener('click', redoEdit);
  $('adjustmentLock').addEventListener('change', event => {
    state.adjustmentsLocked = event.target.checked;
    syncAdjustmentLock();
    setStatus(state.adjustmentsLocked ? 'Adjustments locked' : 'Adjustments unlocked');
  });
  syncAdjustmentLock();
  const comparisonButton = $('beforeBtn');
  const showOriginalWhileHeld = () => {
    if (state.showOriginal) return;
    state.showOriginal = true;
    renderPreview();
  };
  const showEditedAgain = () => {
    if (!state.showOriginal) return;
    state.showOriginal = false;
    renderPreview();
  };
  comparisonButton.addEventListener('pointerdown', event => {
    if (!state.sourceImage) return;
    event.preventDefault();
    comparisonButton.setPointerCapture(event.pointerId);
    showOriginalWhileHeld();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => comparisonButton.addEventListener(name, showEditedAgain));
  comparisonButton.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); showOriginalWhileHeld(); }
  });
  comparisonButton.addEventListener('keyup', event => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); showEditedAgain(); }
  });
  comparisonButton.addEventListener('blur', showEditedAgain);
  let keyboardComparison=false;
  const shortcutDialog=document.createElement('dialog');
  shortcutDialog.className='install-dialog shortcut-dialog';
  shortcutDialog.setAttribute('aria-labelledby','shortcutsTitle');
  shortcutDialog.innerHTML=`<h2 id="shortcutsTitle">Keyboard shortcuts</h2><dl>
    <dt>Ctrl/Cmd + Z</dt><dd>Undo</dd><dt>Ctrl/Cmd + Shift + Z · Ctrl + Y</dt><dd>Redo</dd>
    <dt>Hold B</dt><dd>Compare with original; release to return</dd>
    <dt>R · Shift + R</dt><dd>Rotate right · Rotate left</dd><dt>F</dt><dd>Toggle full screen</dd>
    <dt>+ / −</dt><dd>Zoom in / out</dd><dt>0 · 1</dt><dd>Fit · 100%</dd>
    <dt>Arrow keys</dt><dd>Pan when zoomed and the photo has focus</dd><dt>?</dt><dd>Show this reference</dd></dl>
    <p>Shortcuts pause in input fields and dialogs. Escape closes dialogs or cancels the white balance picker.</p><button class="btn" type="button">Close</button>`;
  $('appRoot').append(shortcutDialog);
  shortcutDialog.querySelector('button').addEventListener('click',()=>shortcutDialog.close());
  const shortcutsButton=document.createElement('button');
  shortcutsButton.className='shortcut-help';shortcutsButton.type='button';shortcutsButton.textContent='Shortcuts';
  document.querySelector('.footer').append(shortcutsButton);
  function releaseKeyboardComparison(){if(keyboardComparison){keyboardComparison=false;showEditedAgain();}}
  function showShortcutHelp(){releaseKeyboardComparison();if(!shortcutDialog.open)shortcutDialog.showModal();}
  shortcutsButton.addEventListener('click',showShortcutHelp);
  const shortcutButtons={undo:'undoBtn',redo:'redoBtn',rotateLeft:'rotateLeftBtn',rotateRight:'rotateRightBtn',fullscreen:'fullscreenBtn',zoomIn:'zoomInBtn',zoomOut:'zoomOutBtn',fit:'zoomFitBtn',actual:'zoom100Btn'};
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||document.querySelector('dialog[open]'))return;
    const target=event.target;
    if(target instanceof Element&&(target.closest('input,textarea,select,[role="textbox"]')||target.isContentEditable))return;
    const action=OpenFotoShortcuts.action(event);if(!action)return;
    if(action==='help'){event.preventDefault();if(!event.repeat)showShortcutHelp();return;}
    if(!state.sourceImage||state.pickingWhiteBalance)return;
    event.preventDefault();
    if(action==='compare'){if(!event.repeat){keyboardComparison=true;showOriginalWhileHeld();}return;}
    if(event.repeat)return;
    const button=$(shortcutButtons[action]);if(button&&!button.disabled)button.click();
  });
  window.addEventListener('keyup',event=>{if(event.key.toLowerCase()==='b')releaseKeyboardComparison();});
  window.addEventListener('blur',releaseKeyboardComparison);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseKeyboardComparison();});
  $('zoomOutBtn').addEventListener('click', () => setZoom(state.zoom / 1.25));
  $('zoomInBtn').addEventListener('click', () => setZoom(state.zoom * 1.25));
  $('zoomFitBtn').addEventListener('click', () => { state.zoom = 1; state.panX = 0; state.panY = 0; renderPreview(); });
  $('zoom100Btn').addEventListener('click', () => {
    const metrics = fitMetrics();
    if (metrics) setZoom(1 / metrics.fitScale);
  });
  $('rotateLeftBtn').addEventListener('click', () => rotateBy(-90));
  $('rotateRightBtn').addEventListener('click', () => rotateBy(90));
  $('photoSidebarToggle').addEventListener('click', event => {
    const visible = event.currentTarget.getAttribute('aria-expanded') === 'true';
    setSidebarVisible('photo', !visible);
  });
  $('adjustmentsSidebarToggle').addEventListener('click', event => {
    const visible = event.currentTarget.getAttribute('aria-expanded') === 'true';
    setSidebarVisible('adjustments', !visible);
  });
  $('fullscreenBtn').addEventListener('click', toggleFocusView);
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  window.addEventListener('keydown', event => {
    if(event.key==='Escape'&&state.pickingWhiteBalance){setWhiteBalancePicker(false);return;}
    if (event.key === 'Escape' && state.focusView && !state.nativeFullscreen) leaveFocusView();
  });
  const previewShell = $('canvasShell');
  previewShell.addEventListener('pointerdown', event => {
    if (!state.sourceImage) return;
    if(state.pickingWhiteBalance){
      if(event.pointerType==='mouse'&&event.button!==0)return;
      event.preventDefault();previewShell.setPointerCapture(event.pointerId);
      if(state.whiteBalanceTouch)state.whiteBalanceTouch.cancelled=true;
      else state.whiteBalanceTouch={id:event.pointerId,x:event.clientX,y:event.clientY,cancelled:false};
      return;
    }
    detailTapTracker.down(event);
    event.preventDefault();
    previewShell.setPointerCapture(event.pointerId);
    const rect = previewShell.getBoundingClientRect();
    state.pointers.set(event.pointerId, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    startGesture();
  });
  previewShell.addEventListener('pointermove', event => {
    detailTapTracker.move(event);
    if(state.pickingWhiteBalance){const touch=state.whiteBalanceTouch;if(touch&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>12)touch.cancelled=true;return;}
    if (!state.pointers.has(event.pointerId)) return;
    const rect = previewShell.getBoundingClientRect();
    state.pointers.set(event.pointerId, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    updateGesture();
  });
  const endPointer = event => {
    const detailTap=event.type==='pointerup'&&!state.pickingWhiteBalance&&detailTapTracker.up(event);
    if(event.type!=='pointerup')detailTapTracker.cancel(event);
    state.pointers.delete(event.pointerId); startGesture();
    if(detailTap)toggleDetailZoom(event);
  };
  previewShell.addEventListener('pointerup', endPointer);
  previewShell.addEventListener('pointerup',event=>{
    const touch=state.whiteBalanceTouch;
    if(state.pickingWhiteBalance&&touch?.id===event.pointerId){state.whiteBalanceTouch=null;if(!touch.cancelled)pickWhiteBalance(event);}
  });
  ['pointercancel','lostpointercapture'].forEach(name=>previewShell.addEventListener(name,()=>{state.whiteBalanceTouch=null;}));
  previewShell.addEventListener('pointercancel', endPointer);
  previewShell.addEventListener('lostpointercapture', endPointer);
  previewShell.addEventListener('wheel', event => {
    if (!state.sourceImage) return;
    event.preventDefault();
    const rect = previewShell.getBoundingClientRect();
    setZoom(state.zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15), event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  previewShell.addEventListener('keydown', event => {
    if(event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return;
    if (!state.sourceImage) return;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom(state.zoom * 1.25); }
    else if (event.key === '-') { event.preventDefault(); setZoom(state.zoom / 1.25); }
    else if (event.key === '0') { event.preventDefault(); state.zoom = 1; state.panX = 0; state.panY = 0; renderPreview(); }
    else if (event.key === '1') { event.preventDefault(); const metrics = fitMetrics(); if (metrics) setZoom(1 / metrics.fitScale); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) && state.zoom > 1) {
      event.preventDefault();
      state.panX += event.key === 'ArrowLeft' ? 40 : event.key === 'ArrowRight' ? -40 : 0;
      state.panY += event.key === 'ArrowUp' ? 40 : event.key === 'ArrowDown' ? -40 : 0;
      const metrics = fitMetrics(); if (metrics) clampPan(metrics); renderPreview();
    }
  });
  $('loadRecipeBtn').addEventListener('click', () => $('recipeInput').click());
  $('rawQualityControl').addEventListener('change', event => changeRawQuality(event.target.value));
  $('recipeInput').addEventListener('change', async e => { const f = e.target.files && e.target.files[0]; if (f) await loadRecipeFile(f); e.target.value = ''; });
  for (const key of Object.keys(LIMITS)) {
    const control = $(key);
    control.addEventListener('pointerdown', beginHistoryTransaction);
    control.addEventListener('keydown', beginHistoryTransaction);
    control.addEventListener('input', e => updateFromControl(key, e.target.value, true));
    ['change', 'pointerup', 'pointercancel', 'keyup', 'blur'].forEach(name => control.addEventListener(name, commitHistoryTransaction));
  }
  $('pictureControl').addEventListener('change', e => {
    const allowed = ['Standard', 'Neutral', 'Vivid', 'Monochrome', 'Portrait', 'Landscape'];
    recordEdit(() => {
      state.settings.pictureControl = allowed.includes(e.target.value) ? e.target.value : 'Standard';
      if (state.showOriginal) state.showOriginal = false;
      renderPreview();
      setStatus('Unsaved adjustments');
    });
  });
  $('resetAllBtn').disabled = true;
  $('exportBtn').disabled = true;
  $('exportBottomBtn').disabled = true;
  $('saveRecipeBtn').disabled = true;
  $('resetBtn').disabled = true;
  $('beforeBtn').disabled = true;
  $('fullscreenBtn').disabled = true;

  const drop = $('stageWrap');
  ['dragenter', 'dragover'].forEach(name => drop.addEventListener(name, e => { e.preventDefault(); drop.style.outline = '1px solid #b77f3d'; }));
  ['dragleave', 'drop'].forEach(name => drop.addEventListener(name, e => { e.preventDefault(); drop.style.outline = ''; }));
  drop.addEventListener('drop', async e => {
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) { try { await loadFile(files[0]); } catch (_) {} }
  });
  window.addEventListener('resize', renderPreview);
  $('imageAnalysis').addEventListener('toggle',renderPreview);
  ['shadowWarning','highlightWarning'].forEach(id=>$(id).addEventListener('change',renderPreview));

  // Test harness hook; it accepts bytes locally and does not expose file-system access.
  window.OpenFotoTouch = {
    loadArrayBuffer: async (name, buffer) => {
      const ext = (name.split('.').pop() || '').toLowerCase();
      const isRaw = ['nef', 'nrw', 'dng'].includes(ext);
      let parsed, previewBytes;
      if (isRaw) {
        parsed = OpenFotoTouchCore.parseTiff(buffer, 0);
        if (!parsed.preview) throw new Error('This RAW file could not be opened.');
        previewBytes = parsed.preview.bytes;
        const previewMeta = OpenFotoTouchCore.parseJpegMetadata(previewBytes);
        parsed.exifSegment = previewMeta.exifSegment || null;
      } else {
        previewBytes = new Uint8Array(buffer);
        parsed = OpenFotoTouchCore.parseJpegMetadata(previewBytes);
      }
      const image = await decodeJpeg(previewBytes);
      state.fileName = name; state.fileType = ext.toUpperCase(); state.isRaw = isRaw; state.rawSource = isRaw ? 'embedded-preview' : '';
      state.sourceImage = image;
      state.parsed = parsed; state.exifSegment = parsed.exifSegment || null; state.settings = { ...SETTINGS_DEFAULT };
      state.rotation = 0; state.zoom = 1; state.panX = 0; state.panY = 0;
      clearEditHistory();
      renderLoadedState({ name, size: buffer.byteLength }); syncControls(); renderPreview(); setEnabled(true);
      return { width: image.width, height: image.height, camera: parsed.model || '', maker: parsed.nikonSettings || [] };
    },
    getState: () => ({ fileName: state.fileName, isNEF: state.isRaw, isRaw: state.isRaw, width: state.sourceImage && state.sourceImage.width, height: state.sourceImage && state.sourceImage.height, rotation: state.rotation, settings: { ...state.settings }, metadata: state.parsed && state.parsed.metadata, maker: state.parsed && state.parsed.nikonSettings }),
    setSetting: (key, value) => updateFromControl(key, value)
  };
})();
