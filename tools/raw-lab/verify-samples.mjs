import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import safety from './safety.cjs';

const state = safety.privateDirectory(process.argv[2] || '');
const manifest = JSON.parse(await fs.readFile(path.join(state, 'samples.private.json')));
const samples = manifest.samples;
const checks = [];
for (const sample of samples) {
  for (const [kind, file, expected] of [['RAW', sample.file, sample.sha256], ...(sample.jpeg ? [['JPEG', sample.jpeg, sample.jpegSha256]] : []),
    ...(sample.nikon ? [['Nikon TIFF', sample.nikon.tiff, sample.nikon.tiffSha256], ['Nikon PNG', sample.nikon.file, sample.nikon.sha256]] : [])]) {
    const bytes = await fs.readFile(file);
    checks.push({ id: sample.id, kind, unchanged: expected === createHash('sha256').update(bytes).digest('hex') });
  }
}
console.log(JSON.stringify(checks, null, 2));
if (checks.some(check => !check.unchanged)) process.exitCode = 1;
