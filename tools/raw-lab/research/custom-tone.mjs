// Standalone research implementation. No Nikon binary, package or native API.
// Scope: one legacy custom Picture Control tone payload, not built-in Vivid.
export function decodeCustomToneParameters(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 578) throw new TypeError('Expected a 578-byte custom-tone payload.');
  if (bytes[8] > 20) throw new RangeError('More than 20 control points are unsupported.');
  const range = (low, high) => {
    const minimum = Math.min(low / 255, 0.99);
    return [minimum, Math.max(high / 255, minimum + 0.01)];
  };
  return {
    inputRange: range(bytes[2], bytes[3]),
    outputRange: range(bytes[4], bytes[5]),
    gamma: Math.min(20, Math.max(0.05, bytes[6] + bytes[7] / 100)),
    controlPoints: Array.from({ length: bytes[8] }, (_, i) => [bytes[9 + i * 2] / 255, bytes[10 + i * 2] / 255])
  };
}

// Natural cubic interpolation expressed as knot derivatives. Two-point curves
// use linear interpolation. This evaluator returns the normalized curve stage;
// output black/white scaling and camera color processing are separate stages.
export function createCustomToneCurve(bytes) {
  const parameters = decodeCustomToneParameters(bytes);
  const unique = new Map(parameters.controlPoints.map(([x, y]) => [x, y]));
  const points = [...unique].sort((a, b) => a[0] - b[0]);
  if (points.length < 2) throw new RangeError('A curve needs at least two distinct points.');
  const count = points.length, slopes = new Float64Array(count);
  if (count > 2) {
    const upper = new Float64Array(count), rhs = new Float64Array(count);
    upper[0] = 0.5;
    rhs[0] = 1.5 * (points[1][1] - points[0][1]) / (points[1][0] - points[0][0]);
    for (let i = 1; i < count; i++) {
      let lower, next, value;
      const left = points[i][0] - points[i - 1][0];
      const previousSlope = (points[i][1] - points[i - 1][1]) / left;
      if (i === count - 1) {
        lower = 0.5; next = 0; value = 1.5 * previousSlope;
      } else {
        const right = points[i + 1][0] - points[i][0];
        const followingSlope = (points[i + 1][1] - points[i][1]) / right;
        lower = right / (2 * (left + right));
        next = left / (2 * (left + right));
        value = 1.5 * ((right * previousSlope + left * followingSlope) / (left + right));
      }
      const diagonal = 1 - lower * upper[i - 1];
      upper[i] = next / diagonal;
      rhs[i] = (value - lower * rhs[i - 1]) / diagonal;
    }
    slopes[count - 1] = rhs[count - 1];
    for (let i = count - 2; i >= 0; i--) slopes[i] = rhs[i] - upper[i] * slopes[i + 1];
  }
  const [black, white] = parameters.inputRange;
  function evaluateNormalized(input) {
    if (!Number.isFinite(input)) throw new TypeError('Curve input must be finite.');
    const x = (input - black) / (white - black);
    let value;
    if (x <= points[0][0]) value = points[0][1];
    else if (x >= points[count - 1][0]) value = points[count - 1][1];
    else {
      let i = 0;
      while (points[i + 1][0] < x) i++;
      const [leftX, leftY] = points[i], [rightX, rightY] = points[i + 1];
      const width = rightX - leftX, t = (x - leftX) / width;
      if (count === 2) value = leftY + (x - leftX) * (rightY - leftY) / width;
      else {
        const a = (rightX - x) / width;
        value = ((2 - t + a) * rightY - slopes[i + 1] * width * a) * t * t
          + ((2 - a + t) * leftY + slopes[i] * width * t) * a * a;
      }
    }
    value = Math.max(0, Math.min(1, value));
    return parameters.gamma === 1 ? value : Math.pow(value, 1 / parameters.gamma);
  }
  return { parameters, points, slopes, evaluateNormalized };
}
