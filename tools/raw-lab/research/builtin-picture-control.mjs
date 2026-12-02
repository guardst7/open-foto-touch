// Independent dispatch implementation for the two inspected legacy layouts.
// IDs/slots identify profiles; they do not implement their pixel processing.
const profiles = [
  [1, 'STANDARD', 3], [962, 'NEUTRAL', 2], [195, 'VIVID', 4],
  [1613, 'MONOCHROME', 3], [1158, 'PORTRAIT', 2], [1223, 'LANDSCAPE', 4],
  [654, 'FLAT', 1], [20, 'D2XMODEI', 2], [981, 'D2XMODEII', 2], [214, 'D2XMODEIII', 2]
];
const stockIds = new Map(profiles.map(([id], i) => [id, i]));
const familyIds = new Map(profiles.slice(0, 7).map(([id], i) => [id, i]));
function identifier(value) {
  if (!Number.isInteger(value) || value < 0 || value > 65535) throw new RangeError('Profile ID must be an unsigned 16-bit integer.');
}

// Matches the inspected native fallback, including unknown IDs selecting stock
// Standard. Product-facing selection should instead use the strict resolver.
export function stockProfileIndex(id, layout) {
  identifier(id);
  if (layout !== 1 && layout !== 2) throw new RangeError('Unsupported profile layout.');
  return (stockIds.get(id) ?? 0) + (layout === 2 ? 10 : 0);
}

export function renderFamilyIndex(mode, id) {
  identifier(id);
  if (!Number.isInteger(mode) || mode < -2147483648 || mode > 2147483647) throw new RangeError('Mode must be a signed 32-bit integer.');
  if (mode === 0 || mode === 1 || mode === 9) return familyIds.get(id) ?? -1;
  return ({ 2: 0, 3: 1, 4: 2, 5: 3, 10: 4, 11: 5, 12: 6 })[mode] ?? -1;
}

export function identifyStockProfile(id, layout) {
  identifier(id);
  stockProfileIndex(id, layout); // Validate the supported layout before lookup.
  const index = stockIds.get(id);
  if (index === undefined) return null;
  const [, name, defaultSharpness] = profiles[index];
  return { id, name, layout, stockIndex: index + (layout === 2 ? 10 : 0),
    rendererFamily: familyIds.get(id) ?? null,
    storedDefaultName: layout === 2 && index >= 7 ? 'STANDARD' : name,
    defaultSharpness: layout === 2 && index >= 8 ? 3 : defaultSharpness,
    pixelProcessingImplemented: false };
}
