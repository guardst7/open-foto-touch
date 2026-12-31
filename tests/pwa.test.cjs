const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');
const { build } = require('../build-site.cjs');

const root = path.join(__dirname, '..');
const scope = 'https://example.test/open-foto-touch/';
const prefix = `open-foto-touch:${scope}:`;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'foto-pwa-test-'));
const built = build(temporary);
test.after(() => {
  assert.equal(path.dirname(path.resolve(temporary)), path.resolve(os.tmpdir()));
  assert.ok(path.basename(temporary).startsWith('foto-pwa-test-'));
  fs.rmSync(temporary, { recursive: true, force: true });
});

function harness({ release = built.release, corrupt = false, offline = false } = {}) {
  const entries = new Map();
  const handlers = new Map();
  let skipWaiting = 0;
  let claimed = 0;
  let fetches = 0;
  const caches = {
    keys: async () => [...entries.keys()],
    delete: async name => entries.delete(name),
    open: async name => {
      if (!entries.has(name)) entries.set(name, new Map());
      const cache = entries.get(name);
      return {
        put: async (key, response) => cache.set(String(key), response.clone()),
        match: async key => cache.get(String(key))?.clone()
      };
    }
  };
  const context = {
    URL, Response, crypto: webcrypto, caches,
    self: {
      registration: { scope },
      addEventListener: (name, handler) => handlers.set(name, handler),
      skipWaiting: async () => { skipWaiting++; },
      clients: { claim: async () => { claimed++; } }
    },
    fetch: async url => {
      fetches++;
      if (offline) throw new Error('No connection');
      const name = new URL(url).pathname.slice('/open-foto-touch/'.length);
      const data = fs.readFileSync(path.join(temporary, name));
      return new Response(corrupt && name === 'app.js' ? 'mixed deployment' : data);
    }
  };
  const source = fs.readFileSync(path.join(temporary, 'service-worker.js'), 'utf8')
    .replace(`const RELEASE = ${JSON.stringify(built.release)}`, `const RELEASE = ${JSON.stringify(release)}`);
  vm.runInNewContext(source, context);
  return {
    entries, caches,
    offline: value => { offline = value; },
    counts: () => ({ skipWaiting, claimed, fetches }),
    dispatch: async (name, data = {}) => {
      const pending = [];
      let result;
      handlers.get(name)({
        ...data,
        waitUntil: promise => pending.push(promise),
        respondWith: promise => { result = promise; }
      });
      await Promise.all(pending);
      return result;
    }
  };
}

test('manifest resolves the app identity, launch URL, scope and full-size PNG icons at a project subpath', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest')));
  const start = new URL(manifest.start_url, scope);
  assert.equal(start.href, scope);
  assert.equal(new URL(manifest.scope, scope).href, scope);
  assert.equal(new URL(manifest.id, start.origin).href, new URL('/open-foto-touch/', start.origin).href);
  assert.equal(manifest.display, 'standalone');
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(icon => icon.sizes === `${size}x${size}`);
    assert.ok(icon);
    const bytes = fs.readFileSync(path.join(root, icon.src));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
  }
});

test('offline build covers page dependencies without publishing source, tests or installers', () => {
  const html = fs.readFileSync(path.join(temporary, 'index.html'), 'utf8');
  const names = new Set(built.inventory.map(([name]) => name));
  for (const name of ['raw-worker.mjs', 'vendor/flashraw/browser.js', 'vendor/flashraw/flashraw_simd.wasm', 'vendor/flashraw/flashraw.wasm', 'vendor/flashraw/LICENSE-MIT', 'vendor/flashraw/LICENSE-APACHE']) {
    assert.ok(names.has(name), `${name} must be available in the offline release`);
  }
  for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(names.has(match[1]), match[1]);
  for (const [name, digest] of built.inventory) assert.equal(hash(fs.readFileSync(path.join(temporary, name))), digest);
  for (const name of ['tests', 'install.ps1', 'sw-template.js', 'README.md', 'build-site.cjs']) {
    assert.equal(fs.existsSync(path.join(temporary, name)), false);
  }
});

test('verified app files open offline, including launch queries, without fetching or caching photos', async () => {
  const worker = harness();
  await worker.dispatch('install');
  assert.equal(worker.counts().skipWaiting, 0, 'installation must not interrupt an editing window');
  worker.offline(true);
  const fetches = worker.counts().fetches;
  for (const [name] of built.inventory) {
    const response = await worker.dispatch('fetch', { request: { method: 'GET', mode: 'cors', url: scope + name } });
    assert.equal(hash(Buffer.from(await response.arrayBuffer())), hash(fs.readFileSync(path.join(temporary, name))));
  }
  const home = await worker.dispatch('fetch', { request: { method: 'GET', mode: 'navigate', url: scope + '?launch=home' } });
  assert.match(await home.text(), /Open Foto Touch/);
  for (const url of [scope + 'photo.jpg', scope + 'edit.rpd.json', 'blob:https://example.test/photo', 'https://example.test/blackwater-bay/']) {
    assert.equal(await worker.dispatch('fetch', { request: { method: 'GET', mode: 'cors', url } }), undefined);
  }
  assert.equal(await worker.dispatch('fetch', { request: { method: 'POST', url: scope } }), undefined);
  assert.equal(worker.counts().fetches, fetches);
});

test('mixed or incomplete updates fail before replacing a working offline release', async () => {
  const worker = harness({ release: 'new-release', corrupt: true });
  await worker.caches.open(prefix + 'previous');
  await assert.rejects(worker.dispatch('install'), /Incomplete release/);
  assert.equal(worker.entries.has(prefix + 'previous'), true);
  assert.equal(worker.entries.has(prefix + 'new-release'), false);
});

test('activation cleans only this app scope and skips waiting only after an explicit update message', async () => {
  const worker = harness();
  await worker.dispatch('install');
  for (const name of [prefix + 'old', 'blackwater-bay:cache', 'chordroom:cache', 'open-foto-touch:https://example.test/another-path/:old']) {
    await worker.caches.open(name);
  }
  await worker.dispatch('activate');
  assert.equal(worker.entries.has(prefix + 'old'), false);
  assert.equal(worker.entries.has(prefix + built.release), true);
  assert.equal(worker.entries.has('blackwater-bay:cache'), true);
  assert.equal(worker.entries.has('chordroom:cache'), true);
  assert.equal(worker.entries.has('open-foto-touch:https://example.test/another-path/:old'), true);
  assert.equal(worker.counts().claimed, 1);
  await worker.dispatch('message', { data: 'unrelated-message' });
  assert.equal(worker.counts().skipWaiting, 0);
  await worker.dispatch('message', { data: 'activate-update' });
  assert.equal(worker.counts().skipWaiting, 1);
});
