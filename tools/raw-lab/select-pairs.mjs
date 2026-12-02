import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inspect, assessPair } from './pair-metadata.mjs';
import safety from './safety.cjs';

const [media, output, countArgument = '6'] = process.argv.slice(2), count = Number(countArgument);
if (!media || !output || !Number.isInteger(count) || count < 1 || count > 30) throw Error('Usage: npm run pairs -- MEDIA_ROOT NEW_PRIVATE_STATE_DIRECTORY [COUNT=6]');
const mediaRoot = await fs.realpath(media), state = safety.privateDirectory(output, mediaRoot);
const files = [];
async function walk(directory) {
  for (const e of await fs.readdir(directory, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const f = path.join(directory, e.name);
    if (e.isDirectory()) await walk(f); else if (e.isFile()) files.push(f);
  }
}
await walk(mediaRoot);
const raws = files.filter(f => /\.nef$/i.test(f)).sort(), jpegs = files.filter(f => /\.jpe?g$/i.test(f));
const eligible = [], audit = [], hash = b => createHash('sha256').update(b).digest('hex');
for (const file of raws) {
  const matches = jpegs.filter(j => path.parse(j).name.toLowerCase() === path.parse(file).name.toLowerCase());
  if (matches.length !== 1) { audit.push({ file, eligible: false, reason: 'missing or ambiguous JPEG' }); continue; }
  try {
    const jpeg = matches[0], rawBytes = await fs.readFile(file), jpgBytes = await fs.readFile(jpeg);
    const r = inspect(rawBytes), j = inspect(jpgBytes, true), assessment = assessPair(r, j, jpgBytes);
    audit.push({ file, jpeg, ...assessment });
    if (!assessment.eligible) continue;
    eligible.push({ file, jpeg, sha256: hash(rawBytes), jpegSha256: hash(jpgBytes), kind: 'nef', model: r.model,
      bytes: rawBytes.length, iso: r.fields.ISO, orientation: r.orientation, cameraSettings: r.settings,
      reference: { status: 'user-designated collection; metadata consistent with camera original', software: j.software,
        dimensions: j.fields.Dimensions, ...assessment } });
  } catch { audit.push({ file, eligible: false, reason: 'metadata unreadable' }); }
}
if (!eligible.length) throw Error('No unambiguous reference pairs pass the metadata checks.');
const n = Math.min(count, eligible.length), samples = Array.from({ length: n }, (_, i) => ({
  ...eligible[n === 1 ? 0 : Math.round(i * (eligible.length - 1) / (n - 1))], id: `PAIR${i + 1}`
}));
await fs.mkdir(state, { recursive: true });
await fs.writeFile(path.join(state, 'samples.private.json'), JSON.stringify({ mode: 'camera-pairs', mediaRoot, samples }, null, 2), { flag: 'wx' });
await fs.writeFile(path.join(state, 'pair-audit.private.json'), JSON.stringify(audit, null, 2));
console.log(JSON.stringify({ rawCount: raws.length, jpegCount: jpegs.length, eligible: eligible.length,
  excluded: raws.length - eligible.length, selected: samples.map(s => ({ id: s.id, iso: s.iso, orientation: s.orientation, settings: s.cameraSettings })) }, null, 2));
