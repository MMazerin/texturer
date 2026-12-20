import weights from "./weights.json" with { type: "json" };
const clip = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;
export function hash(x, y, s = 0) {
  let i =
    Math.imul(x, 1597334677) ^
    Math.imul(y, 3812015801) ^
    Math.imul(s, 2798796415);
  i = Math.imul(i ^ (i >>> 16), 0x7feb352d);
  i = Math.imul(i ^ (i >>> 15), 0x846ca68b);
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, f, s) {
  x *= f;
  y *= f;
  const ix = Math.floor(x),
    iy = Math.floor(y),
    a = x - ix,
    b = y - iy,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  const val = (i, j) => hash(((i % f) + f) % f, ((j % f) + f) % f, s);
  return mix(
    mix(val(ix, iy), val(ix + 1, iy), u),
    mix(val(ix, iy + 1), val(ix + 1, iy + 1), u),
    v,
  );
}
const palette = {
  Bois: [
    [60, 28, 12],
    [220, 161, 96],
  ],
  Béton: [
    [68, 68, 66],
    [200, 198, 182],
  ],
  Métal: [
    [69, 74, 79],
    [183, 191, 201],
  ],
  Marbre: [
    [43, 61, 64],
    [239, 232, 218],
  ],
  Tissu: [
    [25, 43, 56],
    [129, 156, 171],
  ],
  Briques: [
    [86, 31, 16],
    [200, 113, 67],
  ],
};
export function generate(kind, n, seed = 1, f = 1) {
  const a = new Uint8ClampedArray(n * n * 4),
    [lo, hi] = palette[kind];
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) / n) * f,
      y = (Math.floor(i / n) / n) * f,
      s = hash(i % n, Math.floor(i / n), seed),
      w = noise(x, y, 4, seed),
      b = noise(x, y, 18, seed),
      v = noise(x, y, 93, seed),
      tau = 2 * Math.PI;
    let t = 0.3 * w + 0.25 * b + 0.27 * v + 0.18 * s,
      joint = false;
    switch (kind) {
      case "Bois": {
        const p = x + 0.055 * w + 0.012 * b;
        t =
          0.5 +
          0.22 * Math.sin(tau * p * 10) +
          0.11 * Math.sin(tau * p * 74) +
          0.13 * (s - 0.5) +
          0.1 * (v - 0.5);
        break;
      }
      case "Métal":
        t =
          0.56 +
          0.25 * (noise(x * 0.03125 * 32, y * 64, 8, seed) - 0.5) +
          0.1 * (s - 0.5) +
          0.13 * (w - 0.5);
        break;
      case "Marbre":
        t =
          0.98 -
          0.8 *
            Math.pow(
              1 -
                Math.abs(Math.sin(tau * (2 * x + y + w + 0.32 * b + 0.06 * v))),
              5,
            ) -
          0.16 * (1 - w) -
          0.06 * s;
        break;
      case "Tissu": {
        const u = x * 42,
          r = y * 42;
        t =
          0.45 +
          0.21 * Math.cos(u * tau) +
          0.21 * Math.cos(r * tau) +
          0.13 * Math.cos(Math.PI * u) * Math.cos(Math.PI * r) +
          0.1 * (s - 0.5);
        break;
      }
      case "Briques": {
        const row = Math.floor(y * 8),
          col = x * 4 + 0.5 * (row % 2);
        joint = col % 1 < 0.026 + 0.014 * v || (y * 8) % 1 < 0.064 + 0.025 * v;
        t = 0.14 + 0.36 * hash(Math.floor(col) % 4, row % 8, seed) + 0.5 * t;
        break;
      }
    }
    for (let c = 0; c < 3; c++)
      a[i * 4 + c] = joint ? 145 + 22 * s : mix(lo[c], hi[c], clip(t));
    a[i * 4 + 3] = 255;
  }
  return a;
}
// Toroidal box filter for tileable materials.
export function box(a, n, r) {
  r = Math.max(1, Math.min(n - 1, Math.round(r)));
  for (const step of [1, n]) {
    const b = new Float32Array(a.length);
    for (let line = 0; line < n; line++) {
      const k = line * (step === 1 ? n : 1);
      let sum = 0;
      for (let j = -r; j <= r; j++) sum += a[k + ((j + n) % n) * step];
      for (let j = 0; j < n; j++) {
        b[k + j * step] = sum / (2 * r + 1);
        sum +=
          a[k + ((j + r + 1) % n) * step] - a[k + ((j - r + n) % n) * step];
      }
    }
    a = b;
  }
  return a;
}
export function infer(a, n, kind) {
  const [w, b, v, c] = weights[kind],
    h = new Float32Array(20),
    l = new Float32Array(n * n),
    out = new Float32Array(n * n);
  let avg = 0;
  for (let i = 0; i < l.length; i++) {
    l[i] =
      (0.2126 * a[4 * i] + 0.7152 * a[4 * i + 1] + 0.0722 * a[4 * i + 2]) / 255;
    avg += l[i] / l.length;
  }
  const sm = box(l, n, 1),
    md = box(l, n, 4),
    lg = box(l, n, 10);
  for (let i = 0; i < l.length; i++) {
    const x = i % n,
      left = l[i + (x ? -1 : n - 1)],
      right = l[i + (x === n - 1 ? 1 - n : 1)],
      up = l[(i + l.length - n) % l.length],
      down = l[(i + n) % l.length];
    let corr = c[0],
      height = c[1] || 0;
    for (let j = 0; j < 20; j++) {
      const p = j * 9;
      h[j] = Math.max(
        0,
        b[j] +
          w[p] * l[i] +
          w[p + 1] * sm[i] +
          w[p + 2] * md[i] +
          w[p + 3] * lg[i] +
          w[p + 4] * avg +
          w[p + 5] * left +
          w[p + 6] * right +
          w[p + 7] * up +
          w[p + 8] * down,
      );
      corr += h[j] * v[j];
      if (c.length > 1) height += h[j] * v[j + 20];
    }
    for (let k = 0; k < 3; k++) a[4 * i + k] += 255 * corr;
    out[i] = clip(0.5 + height);
  }
  return out;
}
// Deterministic colour clustering. A segment is selected by its luminance rank.
export function segments(a, n, count) {
  const centers = Array.from({ length: count }, (_, i) =>
    [0, 1, 2].map(() => (255 * (i + 0.5)) / count),
  );
  const labels = new Uint8Array(n * n);
  for (let pass = 0; pass < 9; pass++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (
      let i = 0;
      i < n * n;
      i += pass === 8 ? 1 : Math.max(1, Math.floor((n * n) / 30001))
    ) {
      const p = 4 * i;
      let best = Infinity,
        index = 0;
      for (let j = 0; j < count; j++) {
        const c = centers[j],
          d =
            (a[p] - c[0]) ** 2 +
            (a[p + 1] - c[1]) ** 2 +
            (a[p + 2] - c[2]) ** 2;
        if (d < best) {
          best = d;
          index = j;
        }
      }
      labels[i] = index;
      const s = sums[index];
      s[3]++;
      for (let k = 0; k < 3; k++) s[k] += a[p + k];
    }
    if (pass < 8)
      for (let j = 0; j < count; j++)
        if (sums[j][3])
          for (let k = 0; k < 3; k++) centers[j][k] = sums[j][k] / sums[j][3];
  }
  return { labels, centers };
}
// Propagate candidate patches from known pixels toward transparent holes.
export function heal(a, n) {
  const todo = new Int32Array(n * n),
    state = new Uint8Array(n * n);
  let start = 0,
    end = 0;
  for (let i = 0; i < n * n; i++) state[i] = a[4 * i + 3] > 127 ? 1 : 0;
  function enqueue(i) {
    if (!state[i]) {
      state[i] = 2;
      todo[end++] = i;
    }
  }
  function neighbors(i, fn) {
    if (i % n) fn(i - 1);
    if (i % n < n - 1) fn(i + 1);
    if (i >= n) fn(i - n);
    if (i < n * n - n) fn(i + n);
  }
  for (let i = 0; i < state.length; i++)
    if (state[i] === 1) neighbors(i, enqueue);
  if (!end && !state[0]) throw Error("La source est entièrement transparente.");
  while (start < end) {
    const i = todo[start++];
    let best = Infinity,
      src = -1;
    for (let k = 0; k < 28; k++) {
      const d = k < 4 ? [1, -1, n, -n][k] : Math.floor(hash(i, k) * n * n) - i;
      const j = i + d;
      if (state[j] !== 1) continue;
      let err = 0,
        c = 0;
      neighbors(i, (t) => {
        if (state[t] === 1 && state[t + d] === 1) {
          for (let z = 0; z < 3; z++)
            err += (a[t * 4 + z] - a[(t + d) * 4 + z]) ** 2;
          c++;
        }
      });
      const score = c ? err / c : 1e6;
      if (score < best) {
        best = score;
        src = j;
      }
    }
    if (src >= 0) {
      a.copyWithin(i * 4, src * 4, src * 4 + 4);
      state[i] = 1;
      neighbors(i, enqueue);
    }
  }
}
export function prepare(a, o) {
  const n = o.size;
  if (o.heal) heal(a, n);
  if (o.aiDetail) infer(a, n, "detail");
  if (o.shuffle) {
    const raw = a.slice(),
      s = o.seed || 1;
    for (let i = 0; i < n * n; i++) {
      const x = i % n,
        y = Math.floor(i / n),
        u = x / n,
        v = y / n;
      const k = Math.floor(noise(u, v, 4, s) * 4),
        p =
          (((y + Math.floor(n * hash(k, 1, s))) % n) * n +
            ((x + Math.floor(n * hash(k, 2, s))) % n)) *
          4;
      const t = 0.5 - 0.5 * Math.cos(noise(u, v, 4, s) * 8 * Math.PI);
      for (let c = 0; c < 3; c++)
        a[4 * i + c] = mix(raw[4 * i + c], raw[p + c], t * 0.72);
    }
  }
  return o.aiLight || o.aiHeight
    ? infer(o.aiLight ? a : a.slice(), n, "surface")
    : null;
}
export function finish(m, o) {
  const n = o.size,
    a = m.BaseColor,
    fx = o.fx || {};
  if (
    fx.blur ||
    fx.sharp ||
    fx.macro ||
    (fx.gamma ?? 1) !== 1 ||
    fx.black ||
    (fx.white ?? 1) !== 1 ||
    (fx.sat ?? 1) !== 1 ||
    fx.warm ||
    fx.curve ||
    fx.led
  ) {
    const radius = Math.max(
      fx.blur || 0,
      fx.led ? Math.ceil((n * fx.pitch) / (20 * fx.cm)) : 0,
    );
    for (let c = 0; c < 3; c++) {
      let field = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) field[i] = a[4 * i + c] / 255;
      if (radius) field = box(field, n, radius);
      const smooth = fx.sharp ? box(field, n, 1) : null;
      for (let i = 0; i < n * n; i++) {
        let v = field[i] + (smooth ? fx.sharp * (field[i] - smooth[i]) : 0);
        v =
          clip(
            (v - (fx.black || 0)) /
              Math.max(0.01, (fx.white ?? 1) - (fx.black || 0)),
          ) **
          (1 / (fx.gamma || 1));
        v += (fx.curve || 0) * v * (1 - v) * (2 * v - 1) * 2;
        if (fx.macro)
          v +=
            fx.macro *
            (noise((i % n) / n, Math.floor(i / n) / n, 3, o.seed || 1) - 0.5);
        a[4 * i + c] = 255 * (v + (fx.warm || 0) * (1 - c));
      }
    }
    if (fx.sat !== undefined && fx.sat !== 1)
      for (let j = 0; j < a.length; j += 4) {
        const l = 0.2126 * a[j] + 0.7152 * a[j + 1] + 0.0722 * a[j + 2];
        for (let k = 0; k < 3; k++) a[j + k] = mix(l, a[j + k], fx.sat);
      }
    if (fx.led)
      for (const name of ["Normal", "Roughness"]) {
        const map = m[name];
        for (let c = 0; c < 3; c++) {
          const f = new Float32Array(n * n);
          for (let i = 0; i < f.length; i++) f[i] = map[4 * i + c];
          const g = box(f, n, radius);
          for (let i = 0; i < g.length; i++) map[4 * i + c] = g[i];
        }
        if (name === "Normal")
          for (let i = 0; i < map.length; i += 4) {
            const x = map[i] - 127.5,
              y = map[i + 1] - 127.5,
              z = map[i + 2] - 127.5,
              r = 127.5 / (Math.hypot(x, y, z) || 1);
            map[i] = 127.5 + x * r;
            map[i + 1] = 127.5 + y * r;
            map[i + 2] = 127.5 + z * r;
          }
      }
  }
}
