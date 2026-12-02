const fs = require('node:fs');
const path = require('node:path');

function inside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

// Resolve existing ancestors too, so a junction cannot redirect private output into the media tree.
function canonical(file) {
  file = path.resolve(file);
  if (fs.existsSync(file)) return fs.realpathSync(file);
  return path.join(canonical(path.dirname(file)), path.basename(file));
}

function privateDirectory(directory, mediaRoot) {
  const target = canonical(directory);
  const repository = canonical(path.join(__dirname, '../..'));
  if (inside(repository, target)) throw Error('Keep private lab state outside the repository.');
  if (mediaRoot && inside(canonical(mediaRoot), target)) throw Error('Keep lab output outside the media tree.');
  return target;
}

module.exports = { inside, canonical, privateDirectory };
