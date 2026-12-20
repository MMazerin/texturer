import { noise, hash } from "./material.js";
import { clamp, put, pack } from "./image.js";
export function stack(m, height, o, layers) {
  const n = o.size;
  for (const l of layers) {
    if (!l.visible || !l.alpha) continue;
    const color = [1, 3, 5].map(
      (i) => parseInt(l.color.slice(i, i + 2), 16) / 255,
    );
    const exposure = 2 ** (l.brightness || 0);
    const delta = l.channels.includes("H") ? new Float32Array(n * n) : null;
    const paint = l.paint,
      tex = l.tex;
    for (let i = 0; i < n * n; i++) {
      const j = 4 * i;
      if (!m.BaseColor[j + 3]) continue;
      const x = i % n,
        y = Math.floor(i / n);
      const t = tex
        ? 4 *
          ((Math.floor((x * tex.width * l.scale) / n) % tex.width) +
            tex.width * (Math.floor((y * tex.width * l.scale) / n) % tex.width))
        : 0;
      let mask =
        l.mask === "height"
          ? height[i] / 65535
          : l.mask === "cavity"
            ? 1 - m.AO[j] / 255
            : l.mask === "edge"
              ? Math.max(0, ((m.Curvature?.[j] ?? 128) - 128) / 127)
              : 1;
      if (l.mask === "noise")
        mask = noise(x / n, y / n, l.scale * 4, o.seed || 1);
      if (l.mask === "bands")
        mask =
          0.5 +
          0.5 *
            Math.sin(
              2 *
                Math.PI *
                ((y / n) * l.scale +
                  noise(x / n, y / n, 3, o.seed || 1) * 0.25),
            );
      if (l.smart) {
        const u = x / n,
          v = y / n,
          r = noise(u, v, 13, o.seed || 1),
          s = noise(u, v, 51, 13),
          jitter = hash(x, y, 1);
        if (l.smart === "Usure" && !m.Curvature) {
          const k = j + 4 < m.Normal.length ? j + 4 : j;
          mask =
            Math.abs(m.Normal[j] - m.Normal[k]) / 42 +
            Math.abs(m.Normal[j + 1] - m.Normal[k + 1]) / 42;
        }
        const facing = m.ObjectNormal
          ? m.ObjectNormal[j + 1] / 255
          : m.Normal[j + 2] / 255;
        mask = clamp(
          (l.smart === "Poussière" ? facing * 0.7 : mask * 3) +
            0.85 * r +
            0.52 * s +
            0.19 * jitter -
            (l.smart === "Rouille" ? 0.91 : 0.79),
        );
      }
      mask = clamp(0.5 + (mask - (l.threshold ?? 0.5)) * (l.gain ?? 1));
      if (paint)
        mask *=
          paint.data[
            4 *
              (Math.floor((y * paint.width) / n) * paint.width +
                Math.floor((x * paint.width) / n))
          ] / 255;
      const a =
        (l.flip ? 1 - mask : mask) *
        l.alpha *
        (tex ? tex.data[t + 3] / 255 : 1);
      if (!a) continue;
      if (l.channels.includes("A"))
        put(m.AO, i, ((1 - a) * m.AO[j]) / 255 + a * (l.occlusion ?? 1));
      if (l.channels.includes("C")) {
        const gray = tex
          ? (tex.data[t] + tex.data[t + 1] + tex.data[t + 2]) / 765
          : (color[0] + color[1] + color[2]) / 3;
        for (let k = 0; k < 3; k++) {
          const src = tex ? tex.data[t + k] / 255 : color[k],
            v = clamp((gray + (src - gray) * (l.chroma ?? 1)) * exposure),
            b = m.BaseColor[j + k] / 255;
          const out =
            l.blend === "multiply"
              ? v * b
              : l.blend === "screen"
                ? 1 - (1 - v) * (1 - b)
                : l.blend === "overlay"
                  ? b < 0.5
                    ? 2 * b * v
                    : 1 - 2 * (1 - b) * (1 - v)
                  : v;
          m.BaseColor[j + k] = 255 * (b + a * (out - b));
        }
      }
      if (l.channels.includes("R"))
        put(m.Roughness, i, ((1 - a) * m.Roughness[j]) / 255 + a * l.rough);
      if (l.channels.includes("M"))
        put(m.Metallic, i, ((1 - a) * m.Metallic[j]) / 255 + a * l.metal);
      if (delta) {
        const h = height[i] / 65535;
        const d = tex
          ? (tex.data[t] + tex.data[t + 1] + tex.data[t + 2]) / 765 - 0.5
          : 1;
        const value = clamp(h + a * l.depth * d);
        delta[i] = value - h;
        height[i] = Math.round(65535 * value);
        put(m.Height, i, value);
      }
    }
    if (delta)
      for (let i = 0; i < n * n; i++) {
        const p = i * 4;
        if (!m.Normal[p + 3]) continue;
        const x = i % n,
          L = delta[i + (x ? -1 : n - 1)],
          R = delta[i + (x === n - 1 ? 1 - n : 1)],
          U = delta[(i + n * n - n) % (n * n)],
          D = delta[(i + n) % (n * n)];
        const nx = m.Normal[p] / 127.5 - 1 + (L - R) * 2,
          ny = m.Normal[p + 1] / 127.5 - 1 + (D - U) * (o.dx ? -2 : 2),
          nz = m.Normal[p + 2] / 127.5 - 1;
        const s = 0.5 / (Math.hypot(nx, ny, nz) || 1);
        put(m.Normal, i, 0.5 + nx * s, 0.5 + ny * s, 0.5 + nz * s);
        if (m.Curvature)
          put(
            m.Curvature,
            i,
            m.Curvature[p] / 255 + 2 * (delta[i] - (L + R + U + D) * 0.25),
          );
      }
  }
  if (layers.length) pack(m, n);
}
