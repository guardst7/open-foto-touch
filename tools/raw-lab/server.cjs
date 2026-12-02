const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { inside, canonical, privateDirectory } = require('./safety.cjs');

if (!process.argv[2]) throw Error('Usage: npm run serve -- PRIVATE_STATE_DIRECTORY [PORT] [--plain]');
const root = canonical(__dirname);
const state = privateDirectory(process.argv[2]);
const { mediaRoot, samples } = JSON.parse(fs.readFileSync(path.join(state, 'samples.private.json')));
privateDirectory(state, mediaRoot);
for (const sample of samples) for (const [file, expected] of [[sample.file, sample.sha256], ...(sample.jpeg ? [[sample.jpeg, sample.jpegSha256]] : [])]) {
  if (!inside(canonical(mediaRoot), canonical(file))) throw Error('Sample escapes the media root.');
  // Independently verify disk bytes before exposing a sample to the browser.
  const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (hash !== expected) throw Error(`Preservation baseline mismatch: ${sample.id}`);
}
for (const sample of samples) if (sample.nikon) {
  if (!inside(state, canonical(sample.nikon.file))) throw Error('Nikon display derivative escapes private state.');
  const hash = createHash('sha256').update(fs.readFileSync(sample.nikon.file)).digest('hex');
  if (hash !== sample.nikon.sha256) throw Error(`Nikon derivative integrity mismatch: ${sample.id}`);
}
const port = Number(process.argv[3] || 8773);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid port.');
const origin = `http://127.0.0.1:${port}`;
const forcePlain = process.argv.includes('--plain');
const assets = new Set(['harness.html', 'bootstrap.mjs', 'harness.mjs', 'adapters.mjs', 'camera-pairs.html', 'camera-pairs.mjs', 'compare-worker.mjs', 'comparison.mjs']);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };

http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // No external assets or image uploads; this page only talks to this loopback server.
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'");
  if (req.headers.host !== `127.0.0.1:${port}` || (req.headers.origin && req.headers.origin !== origin)) {
    res.writeHead(403).end('Local same-origin requests only.'); return;
  }
  const url = new URL(req.url, origin);
  // Plain mode omits isolation headers from workers and WASM too, not just the document.
  if (!forcePlain) {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  }
  try {
    if (req.method === 'POST' && url.pathname === '/results') {
      const chunks = []; let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 20e6) throw Error('Report too large.');
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks));
      const mode = body.environment?.crossOriginIsolated ? 'isolated' : 'plain';
      const category = body.suite === 'camera-pairs' ? `camera-pairs${body.comparisonBasis === 'camera-jpeg+nikon-export' ? '-nikon' : ''}-${body.batch ? 'batch' : 'single'}` : 'results';
      fs.writeFileSync(path.join(state, `${category}-${mode}.private.json`), JSON.stringify(body, null, 2));
      if (body.suite === 'camera-pairs' && body.finished && !body.error) {
        fs.writeFileSync(path.join(state, `${category}-${mode}-complete.private.json`), JSON.stringify(body, null, 2));
      }
      res.end('Saved locally.'); return;
    }
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (url.pathname === '/samples') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(samples.map(({ id, model, iso, orientation, bytes, kind, sha256, jpegSha256, cameraSettings, reference, nikon }) => ({ id, model, iso, orientation, bytes, kind, sha256, jpegSha256, cameraSettings, reference,
        ...(nikon ? { nikon: { sha256: nikon.sha256, bits: nikon.bits, software: nikon.software, profileSha256: nikon.profileSha256 } } : {}) })))); return;
    }
    let file;
    if (url.pathname.startsWith('/nikon/')) {
      file = samples.find(sample => sample.id === url.pathname.slice(7))?.nikon?.file;
      if (!file) { res.writeHead(404).end(); return; }
    } else if (url.pathname.startsWith('/jpeg/')) {
      file = samples.find(sample => sample.id === url.pathname.slice(6))?.jpeg;
      if (!file) { res.writeHead(404).end(); return; }
    } else if (url.pathname.startsWith('/sample/')) {
      file = samples.find(sample => sample.id === url.pathname.slice(8))?.file;
      if (!file) { res.writeHead(404).end(); return; }
    } else {
      const name = decodeURIComponent(url.pathname === '/' ? 'harness.html' : url.pathname.slice(1));
      if (!assets.has(name) && !name.startsWith('node_modules/')) { res.writeHead(404).end(); return; }
      file = canonical(path.join(root, name));
      if (!inside(root, file)) { res.writeHead(403).end(); return; }
      if (!assets.has(name) && !inside(canonical(path.join(root, 'node_modules')), file)) {
        res.writeHead(403).end(); return;
      }
    }
    const stat = fs.statSync(file);
    if (!stat.isFile()) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', path.extname(file).toLowerCase() === '.png' ? 'image/png' : mime[path.extname(file)] || 'application/octet-stream');
    res.setHeader('Content-Length', stat.size);
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    if (!res.headersSent) res.writeHead(500).end('Local laboratory request failed. Check the manifest and dependencies.');
    else res.destroy();
  }
}).listen(port, '127.0.0.1', () => console.log(`RAW laboratory: ${origin}${forcePlain ? '/?smoke=1 (plain static-host smoke test)' : ' (isolated)'}`));
