// Find a low-error cut across each pair of overlapping strips. The final
// period is shorter than the source and is resampled to the requested size.
export function quilt(a, n, amount, axis) {
  const w = Math.max(6, Math.round(n * amount * 0.32)),
    period = n - w,
    feather = Math.max(1, Math.floor(w * 0.09));
  const tmp = new Uint8ClampedArray(a.length);
  for (const horizontal of [true, false]) {
    if (axis !== undefined && horizontal !== axis) continue;
    const at = (x, y) => 4 * (horizontal ? y * n + x : x * n + y);
    let prev = new Float64Array(w),
      next = new Float64Array(w);
    const route = new Int8Array(n * w),
      cut = new Uint16Array(n);
    for (let y = 0; y < n; y++) {
      next.fill(Infinity);
      for (let x = feather; x < w - feather; x++) {
        const i = at(x, y),
          j = at(x + period, y);
        let d = 0;
        for (let k = 0; k < 4; k++) d += (a[i + k] - a[j + k]) ** 2;
        let move = 0;
        if (prev[x - 1] < prev[x]) move = -1;
        if (prev[x + 1] < prev[x + move]) move = 1;
        route[y * w + x] = move;
        next[x] = d + prev[x + move] + 4 * (x / w - 0.5) ** 2;
      }
      [prev, next] = [next, prev];
    }
    let path = prev.indexOf(Math.min(...prev));
    for (let y = n - 1; y >= 0; y--) {
      cut[y] = path;
      path += route[y * w + path];
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (((x + n / 2) % n) * period) / n,
          p = Math.floor(u),
          f = u - p;
        const mix = Math.min(
          1,
          Math.max(0, 0.5 + (cut[y] - u) / (2 * feather)),
        );
        const j = at(x, y),
          l = at(p, y),
          r = at(p + 1, y);
        for (let k = 0; k < 4; k++) {
          const v = a[l + k] * (1 - f) + a[r + k] * f;
          tmp[j + k] = mix
            ? v * (1 - mix) +
              mix *
                (a[l + k + 4 * period * (horizontal ? 1 : n)] * (1 - f) +
                  a[r + k + 4 * period * (horizontal ? 1 : n)] * f)
            : v;
        }
      }
    a.set(tmp);
  }
}
