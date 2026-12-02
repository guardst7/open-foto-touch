import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { FlashRaw, init } from 'flashraw';
import safety from './safety.cjs';

const [media, output, ...options] = process.argv.slice(2);
if (!media || !output) throw Error('Usage: npm run select -- MEDIA_ROOT PRIVATE_STATE_DIRECTORY [--nef 8 --arw 4]');
const mediaRoot = await fs.realpath(media);
const state = safety.privateDirectory(output, mediaRoot);
const quotas = { nef: 8, arw: 4 };
for (let i = 0; i < options.length; i += 2) {
  const format = options[i].replace(/^--/, '').toLowerCase(), count = Number(options[i + 1]);
  if (!/^[a-z0-9]+$/.test(format) || !Number.isInteger(count) || count < 0 || count > 100) throw Error('Invalid format/count.');
  quotas[format] = count;
}
const files = Object.fromEntries(Object.keys(quotas).map(key => [key, []]));
let skipped = 0;
async function walk(directory) {
  let entries;
  try { entries = await fs.readdir(directory, { withFileTypes: true }); }
  catch { skipped++; return; }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (entry.isFile()) files[path.extname(file).slice(1).toLowerCase()]?.push(file);
  }
}
await walk(mediaRoot);
await init({ threads: false });
const samples = [];
for (const [kind, found] of Object.entries(files)) {
  found.sort();
  const count = Math.min(quotas[kind], found.length);
  for (let i = 0; i < count; i++) {
    const file = found[count === 1 ? 0 : Math.round(i * (found.length - 1) / (count - 1))];
    const bytes = await fs.readFile(file);
    let raw, metadata = {};
    try {
      raw = await FlashRaw.open(bytes);
      const m = raw.metadata;
      metadata = { model: m.camera?.model, iso: m.exposure?.iso, orientation: m.orientation };
    } catch { metadata.metadataUnavailable = true; }
    finally { raw?.close(); }
    samples.push({ id: kind.toUpperCase() + (i + 1), file, kind, ...metadata, bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex') });
  }
}
await fs.mkdir(state, { recursive: true });
// Refuse to replace the preservation baseline of an earlier selection.
await fs.writeFile(path.join(state, 'samples.private.json'), JSON.stringify({ mediaRoot, samples }, null, 2), { flag: 'wx' });
console.log(JSON.stringify({ selected: samples.map(({ id, model, iso, orientation }) => ({ id, model, iso, orientation })), skippedDirectories: skipped }));
