import { prepare } from "./material.js";
import { quilt } from "./seams.js";
import { gpuNormal } from "./gpu.js";
export const clamp = (x) => Math.min(1, Math.max(0, x));
export function buffers(n, names) {
  return Object.fromEntries(
    names.map((k) => [k, new Uint8ClampedArray(n * n * 4)]),
  );
}
export function put(a, i, r, g = r, b = r) {
  i *= 4;
  a[i] = 255 * r;
  a[i + 1] = 255 * g;
  a[i + 2] = 255 * b;
  a[i + 3] = 255;
}
export function pack(m, n) {
  const a = (m.ORM ??= new Uint8ClampedArray(n * n * 4));
  for (let i = 0; i < a.length; i += 4) {
    a[i] = m.AO[i];
    a[i + 1] = m.Roughness[i];
    a[i + 2] = m.Metallic[i];
    a[i + 3] = 255;
  }
}
// Symmetric, feathered edge correction. The two boundary samples meet at their mean.
function tile(a, n, amount, step) {
  const w = Math.round(amount * n * 0.45);

  for (let y = 0; y < n; y++)
    for (let x = 0; x < w; x++) {
      const t = 0.25 * (1 + Math.cos((Math.PI * x) / w));
      for (let c = 0; c < 4; c++) {
        const i = y * (step === 4 ? n * 4 : 4) + x * step + c,
          j = i + (n - 1 - 2 * x) * step,
          d = (a[j] - a[i]) * t;
        a[i] += d;
        a[j] -= d;
      }
    }
}
// Keep both passes row-major. Vertical running sums fit in L1/L2.
export function blur(a, n, r) {
  const row = new Float32Array(a.length),
    out = new Float32Array(a.length),
    sums = new Float64Array(n),
    w = 2 * r + 1;
  for (let y = 0; y < n; y++) {
    const base = y * n;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += a[base + ((x + n) % n)];
    for (let x = 0; x < n; x++) {
      row[base + x] = sum / w;
      sum += a[base + ((x + r + 1) % n)] - a[base + ((x + n - r) % n)];
    }
  }
  for (let y = -r; y <= r; y++) {
    const j = ((y + n) % n) * n;
    for (let x = 0; x < n; x++) sums[x] += row[j + x];
  }
  for (let y = 0; y < n; y++) {
    const lo = ((y + n - r) % n) * n,
      hi = ((y + r + 1) % n) * n;
    for (let x = 0; x < n; x++) {
      out[y * n + x] = sums[x] / w;
      sums[x] += row[hi + x] - row[lo + x];
    }
  }
  return out;
}
export function photo(
  a,
  o,
  height16,
  detailOnly = false,
  linkedHeight,
  precise,
) {
  const n = o.size,
    N = n * n;
  const learned = prepare(a, o);
  for (const [x, w] of [
    [true, o.tile],
    [false, o.tileY ?? o.tile],
  ]) {
    if (w > 0) {
      if (o.seams === "cut") quilt(a, n, w, x);
      else tile(a, n, w, x ? 4 : 4 * n);
    }
  }
  const m = buffers(
    n,
    detailOnly
      ? ["BaseColor", "Normal", "Roughness", "AO"]
      : [
          "BaseColor",
          "Normal",
          "Height",
          "Roughness",
          "Metallic",
          "AO",
          "Curvature",
          "Opacity",
        ],
  );
  const l = new Float32Array(N);
  let avg = 0;
  for (let i = 0; i < N; i++) {
    const j = i * 4;
    l[i] = (0.2126 * a[j] + 0.7152 * a[j + 1] + 0.0722 * a[j + 2]) / 255;
    avg += l[i] / N;
  }
  const light = blur(l, n, Math.max(1, n >> 4)),
    h = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const j = i * 4,
      delta = o.equalize * (avg - light[i]);
    put(
      m.BaseColor,
      i,
      a[j] / 255 + delta,
      a[j + 1] / 255 + delta,
      a[j + 2] / 255 + delta,
    );
    h[i] = clamp(
      0.5 +
        (o.invert ? -1 : 1) *
          o.contrast *
          (o.aiHeight ? learned[i] - 0.5 : l[i] + delta - avg),
    );
    if (linkedHeight)
      h[i] = precise ? precise[i] / 65535 : linkedHeight[j] / 255;
    if (height16) height16[i] = Math.round(65535 * h[i]);
    if (!detailOnly) put(m.Height, i, h[i]);
    if (!detailOnly) put(m.Opacity, i, a[j + 3] / 255);
    put(m.Roughness, i, o.rough + (avg - l[i]) * o.variation);
    if (!detailOnly) put(m.Metallic, i, o.metal);
  }
  const gpu = o.gpu && gpuNormal(h, m.Normal, o);
  o.engine = gpu ? "WebGL 2" : "CPU";
  const near = blur(h, n, Math.max(1, n >> 7)),
    far = blur(h, n, Math.max(2, n >> 5));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = x + y * n,
        L = h[y * n + ((x + n - 1) % n)],
        R = h[y * n + ((x + 1) % n)],
        U = h[(i + N - n) % N],
        D = h[(i + n) % N];
      if (!gpu) {
        const dx = (L - R) * o.strength,
          dy = (D - U) * o.strength,
          z = 0.5 / Math.hypot(dx, dy, 1);
        put(m.Normal, i, 0.5 + dx * z, 0.5 + (o.dx ? -1 : 1) * dy * z, 0.5 + z);
      }
      put(
        m.AO,
        i,
        1 - o.ao * (Math.max(0, near[i] - h[i]) + Math.max(0, far[i] - h[i])),
      );
      if (!detailOnly)
        put(m.Curvature, i, 0.5 + o.strength * (h[i] - (L + R + U + D) * 0.25));
    }
  if (!detailOnly) pack(m, n);
  return m;
}
