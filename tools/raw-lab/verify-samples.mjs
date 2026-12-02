import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import safety from './safety.cjs';

const state = safety.privateDirectory(process.argv[2] || '');
const manifest = JSON.parse(await fs.readFile(path.join(state, 'samples.private.json')));
const samples = manifest.samples;
const checks = [];
for (const sample of samples) {
  const bytes = await fs.readFile(sample.file);
  checks.push({ id: sample.id, unchanged: sample.sha256 === createHash('sha256').update(bytes).digest('hex') });
}
console.log(JSON.stringify(checks, null, 2));
if (checks.some(check => !check.unchanged)) process.exitCode = 1;
