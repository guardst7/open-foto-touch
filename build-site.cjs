const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = __dirname;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sources = ['index.html', 'core.js', 'crop.js', 'export-options.js', 'image-analysis.js', 'presets.js', 'white-balance.js', 'preview-gestures.js', 'shortcuts.js', 'app.js', 'raw-processing.js', 'raw-worker.mjs', 'raw-render-worker.mjs', 'vendor/flashraw/browser.js', 'vendor/flashraw/core.js', 'vendor/flashraw/errors.js', 'vendor/flashraw/threads.js', 'vendor/flashraw/flashraw_bindgen.js', 'vendor/flashraw/flashraw_simd.wasm', 'vendor/flashraw/flashraw.wasm', 'vendor/flashraw/LICENSE-MIT', 'vendor/flashraw/LICENSE-APACHE', 'vendor/flashraw/README.md', 'pwa.js', 'pwa.css', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'assets/open-foto-touch.svg'];

function build(output = path.join(root, '_site')) {
  output = path.resolve(output);
  if (output === root || root.startsWith(output + path.sep)) throw new Error('Use a separate output directory.');
  const files = sources.map(name => [name, fs.readFileSync(path.join(root, name))]);
  const template = fs.readFileSync(path.join(root, 'sw-template.js'), 'utf8');
  const marker = '// BUILD_DATA';
  if (!template.startsWith(marker)) throw new Error('Missing worker build marker.');
  const inventory = files.map(([name, bytes]) => [name, hash(bytes)]);
  const release = hash(JSON.stringify([hash(template), inventory])).slice(0, 20);
  const worker = template.replace(marker,
    `const RELEASE = ${JSON.stringify(release)};\nconst INVENTORY = ${JSON.stringify(inventory, null, 2)};`);
  for (const [name, bytes] of [...files, ['service-worker.js', worker], ['.nojekyll', '']]) {
    const target = path.join(output, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  }
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(output, 'LICENSE'));
  return { release, output, inventory };
}

if (require.main === module) {
  const result = build(process.argv[2]);
  console.log(`Built Open Foto Touch ${result.release} with ${result.inventory.length} offline files.`);
}
module.exports = { build };
