import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { nikonTiffToPng } from './nikon-tiff.mjs';
import safety from './safety.cjs';

const [stateArgument, exportArgument] = process.argv.slice(2);
if (!stateArgument || !exportArgument) throw Error('Usage: npm run import-nikon -- PRIVATE_STATE_DIRECTORY TIFF_EXPORT_DIRECTORY');
const state = safety.privateDirectory(stateArgument), manifestPath = path.join(state, 'samples.private.json');
const manifest = JSON.parse(await fs.readFile(manifestPath));
safety.privateDirectory(state, manifest.mediaRoot);
const source = safety.privateDirectory(exportArgument, manifest.mediaRoot), output = path.join(state, 'nikon-renders');
await fs.mkdir(output, { recursive: true });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const sample of manifest.samples) {
  if (!/^PAIR\d+$/.test(sample.id)) throw Error('Expected camera-pair identifiers.');
  const tiff = path.join(source, sample.id + '.TIF'), bytes = await fs.readFile(tiff), before = hash(bytes);
  const { png, profile, metadata } = nikonTiffToPng(bytes);
  const target = path.join(output, sample.id + '.png');
  const existing = await fs.readFile(target).catch(e => { if (e.code !== 'ENOENT') throw e; return null; });
  if (existing && hash(existing) !== hash(png)) throw Error('Existing Nikon rendering differs; use a fresh private state directory.');
  if (!existing) await fs.writeFile(target, png, { flag: 'wx' });
  if (before !== hash(await fs.readFile(tiff))) throw Error('TIFF changed during import.');
  sample.nikon = { file: target, sha256: hash(png), tiff, tiffSha256: before, profileSha256: hash(profile), ...metadata };
  console.log(JSON.stringify({ id: sample.id, ...metadata }));
}
// Only update the manifest once every export passed validation and conversion.
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
