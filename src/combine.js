import { put, pack } from "./image.js";
// Reoriented normal mapping. Both inputs use the selected Y convention.
export function combine(m, d, o, keepColor) {
  const n = o.size;
  m.FormNormal = m.Normal.slice();
  for (let i = 0; i < n * n; i++) {
    const p = i * 4;
    if (!m.BaseColor[p + 3]) continue;
    const j =
      4 * (((i * o.tiles) % n) + n * ((Math.floor(i / n) * o.tiles) % n));
    const a = m.Normal,
      b = d.Normal;
    const x = a[p] / 127.5 - 1,
      y = a[p + 1] / 127.5 - 1,
      z = Math.max(0.001, a[p + 2] / 127.5);
    const u = -(b[j] / 127.5 - 1) * o.detail,
      v = -(b[j + 1] / 127.5 - 1) * o.detail,
      w = b[j + 2] / 127.5 - 1;
    const k = (x * u + y * v + z * w) / z;
    const X = k * x - u,
      Y = k * y - v,
      Z = k * z - w,
      r = 0.5 / Math.hypot(X, Y, Z);
    put(a, i, 0.5 + X * r, 0.5 + Y * r, 0.5 + Z * r);
    const t = Math.min(1, o.detail);
    for (let c = 0; c < 3; c++) {
      if (!keepColor)
        m.BaseColor[p + c] += (d.BaseColor[j + c] - m.BaseColor[p + c]) * t;
      m.Roughness[p + c] += (d.Roughness[j + c] - m.Roughness[p + c]) * t;
      m.AO[p + c] *= 1 - t * (1 - d.AO[j + c] / 255);
    }
  }
  pack(m, n);
}
