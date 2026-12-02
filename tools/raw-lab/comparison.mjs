export function comparePixels(reference, candidate) {
  if (reference.length !== candidate.length || !reference.length || reference.length % 4) throw Error('Aligned RGBA buffers required.');
  const rgbError = [0, 0, 0];
  let sumSquared = 0, refMean = 0, testMean = 0, refClipped = 0, testClipped = 0;
  let brightError = 0, brightCount = 0, darkError = 0, darkCount = 0;
  for (let i = 0; i < reference.length; i += 4) {
    const r = reference.subarray(i, i + 3), c = candidate.subarray(i, i + 3);
    const ry = r[0] * .2126 + r[1] * .7152 + r[2] * .0722;
    const cy = c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
    refMean += ry; testMean += cy;
    if (Math.max(...r) >= 254) refClipped++;
    if (Math.max(...c) >= 254) testClipped++;
    if (ry >= 220) { brightError += cy - ry; brightCount++; }
    if (ry <= 35) { darkError += cy - ry; darkCount++; }
    for (let channel = 0; channel < 3; channel++) {
      const delta = c[channel] - r[channel];
      rgbError[channel] += Math.abs(delta); sumSquared += delta * delta;
    }
  }
  const n = reference.length / 4;
  return { pixels: n, meanAbsoluteRGB: rgbError.reduce((a, b) => a + b, 0) / (n * 3),
    channelMAE: rgbError.map(e => e / n), rgbRMSE: Math.sqrt(sumSquared / (n * 3)),
    referenceMean: refMean / n, candidateMean: testMean / n, meanLumaDifference: (testMean - refMean) / n,
    referenceClippedPercent: refClipped * 100 / n, candidateClippedPercent: testClipped * 100 / n,
    referenceBrightRegion: { pixels: brightCount, meanDifference: brightCount ? brightError / brightCount : null },
    referenceDarkRegion: { pixels: darkCount, meanDifference: darkCount ? darkError / darkCount : null } };
}

export function sourceRect(width, height, viewportWidth, viewportHeight, scale, center) {
  const w = Math.min(width, viewportWidth / scale), h = Math.min(height, viewportHeight / scale);
  return { x: Math.max(0, Math.min(width - w, center.x * width - w / 2)),
    y: Math.max(0, Math.min(height - h, center.y * height - h / 2)), width: w, height: h };
}
