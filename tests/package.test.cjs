const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('current application branding is Open Foto Touch — Fast Photo Editor', () => {
  const html = read('index.html');
  assert.match(html, /<title>Open Foto Touch — Fast Photo Editor<\/title>/);
  assert.match(html, /OPEN FOTO TOUCH/);
  assert.match(html, /FAST PHOTO EDITOR · VERSION 0\.3\.14/);
  assert.match(html, /name="application-name" content="Open Foto Touch"/);
  assert.match(html, /assets\/open-foto-touch\.svg/);
  assert.match(html, /Additional camera data/);
  assert.doesNotMatch(html, /Nikon|Canon|Sony|embedded preview/i);
  assert.doesNotMatch(html, /PHOTO DESK EDITOR/i);
});

test('application and core expose current project globals', () => {
  const core = read('core.js');
  const app = read('app.js');
  assert.match(core, /root\.OpenFotoTouchCore = api/);
  assert.doesNotMatch(core, /root\.PhotoDeskCore/);
  assert.match(app, /OpenFotoTouchCore\.parseTiff/);
  assert.match(app, /window\.OpenFotoTouch/);
  assert.doesNotMatch(app, /window\.PhotoDeskEditor/);
});

test('new adjustment recipe ID is saved while both previous IDs remain readable', () => {
  const app = read('app.js');
  assert.match(app, /format: 'open-foto-touch-recipe'/);
  assert.match(app, /'photo-desk-editor-recipe'/);
  assert.match(app, /'nikon-photo-desk-recipe'/);
  assert.match(app, /This is not a supported Open Foto Touch recipe/);
  assert.match(app, /appVersion: '0\.3\.14'/);
  assert.match(app, /rotation: state\.rotation/);
  assert.match(app, /\[0, 90, 180, 270\]/);
});

test('preview provides zoom, touch pan/pinch and exported rotation controls', () => {
  const html = read('index.html');
  const app = read('app.js');
  for (const id of ['zoomOutBtn', 'zoomInBtn', 'zoom100Btn', 'zoomFitBtn', 'rotateLeftBtn', 'rotateRightBtn']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(app, /pointerDistance\(points\[0\], points\[1\]\)/);
  assert.match(app, /pointerdown/);
  assert.match(app, /OpenFotoCrop\.draw/);
  assert.match(app, /OpenFotoCrop\.geometry/);
});

test('desktop sidebars collapse independently and photo supports fullscreen review', () => {
  const html = read('index.html');
  const css = read('pwa.css');
  const app = read('app.js');
  for (const id of ['photoSidebarToggle', 'adjustmentsSidebarToggle', 'fullscreenBtn']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(css, /hide-photo-sidebar/);
  assert.match(css, /hide-adjustments-sidebar/);
  assert.match(css, /focus-view/);
  assert.match(app, /requestFullscreen/);
  assert.match(app, /fullscreenchange/);
  assert.match(app, /aria-pressed/);
  assert.match(app, /removeManufacturerNames/);
});

test('Windows installer installs current brand and migrates both previous product folders', () => {
  const installer = read('install.ps1');
  assert.match(installer, /\$productName = 'Open Foto Touch'/);
  assert.match(installer, /\$productVersion = '0\.3\.14'/);
  assert.match(installer, /Join-Path \$programsRoot \$productName/);
  assert.match(installer, /already installed\. Updating\/repairing/);
  assert.match(installer, /\.staging/);
  assert.match(installer, /\.previous/);
  assert.match(installer, /'Photo Desk Editor'/); // prior install migration only
  assert.match(installer, /'Nikon Photo Desk'/); // oldest install migration only
  assert.match(installer, /CurrentVersion\\Uninstall\\OpenFotoTouch/);
  assert.match(installer, /PhotoDeskEditor/); // stale uninstall registry cleanup only
  assert.match(installer, /unrecognized files/);
  assert.match(installer, /assets/);
  assert.match(installer, /open-foto-touch\.ico/);
});

test('uninstaller targets only the current application install and shortcuts', () => {
  const script = read('uninstall.ps1');
  assert.match(script, /Programs\\Open Foto Touch/);
  assert.match(script, /Open Foto Touch\.lnk/);
  assert.match(script, /Uninstall Open Foto Touch\.lnk/);
  assert.match(script, /Uninstall\\OpenFotoTouch/);
  assert.doesNotMatch(script, /Programs\\Photo Desk Editor/);
});

test('project metadata and repository target match the chosen project folder', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.name, 'open-foto-touch');
  assert.equal(pkg.version, '0.3.14');
  assert.match(read('PROJECT_SETUP.md'), /https:\/\/github\.com\/guardst7\/open-foto-touch\.git/);
  assert.match(read('PROJECT_SETUP.md'), /folder named exactly `open-foto-touch`/);
});

test('all required installer payload files exist', () => {
  for (const name of ['index.html', 'core.js', 'app.js', 'raw-processing.js', 'raw-worker.mjs', 'raw-render-worker.mjs', 'vendor/flashraw/browser.js', 'vendor/flashraw/flashraw_simd.wasm', 'vendor/flashraw/flashraw.wasm', 'vendor/flashraw/LICENSE-MIT', 'vendor/flashraw/LICENSE-APACHE', 'README.md', 'uninstall.ps1', 'version.txt', 'assets/open-foto-touch.svg', 'assets/open-foto-touch.ico']) {
    assert.ok(fs.statSync(path.join(root, name)).isFile(), `${name} should exist`);
  }
});

test('RAW sensor decoding stays isolated and packages its pinned offline runtime', () => {
  const worker = read('raw-worker.mjs');
  const build = read('build-site.cjs');
  assert.match(worker, /from '\.\/vendor\/flashraw\/browser\.js'/);
  assert.match(worker, /threads: false/);
  assert.match(worker, /corruptionPolicy: 'strict', previewFallback: false/);
  assert.match(worker, /whiteBalance: 'as-shot'/);
  assert.match(worker, /output: highPrecision \? 'linear-rgb-f16' : 'rgba8'/);
  assert.match(worker, /MAX_HIGH_PRECISION_PIXELS/);
  const app = read('app.js');
  assert.match(app, /rawQualityControl/);
  assert.match(app, /rawQuality: state\.rawQuality/);
  assert.match(app, /new Worker\('raw-render-worker\.mjs'/);
  assert.match(worker, /frame\.source !== 'sensor' \|\| frame\.incomplete/);
  for (const file of ['flashraw_simd.wasm', 'flashraw.wasm', 'LICENSE-MIT', 'LICENSE-APACHE']) {
    assert.match(build, new RegExp(`vendor/flashraw/${file.replace('.', '\\.')}`));
  }
  assert.match(read('app.js'), /new Worker\('raw-worker\.mjs', \{ type: 'module' \}\)/);
  assert.match(read('app.js'), /RAW PREVIEW/);
});
