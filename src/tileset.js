import { parse } from "./mesh.js";
import { bake } from "./bake.js";
import { pack } from "./image.js";

// Separating axes reject cells touched only by a vertex or edge.
export function tilesFor(low) {
  const uv = parse(low, false, true).attributes.uv.array;
  const ids = new Set();
  for (let i = 0; i < uv.length; i += 6) {
    const a = uv[i],
      b = uv[i + 1],
      c = uv[i + 2],
      d = uv[i + 3],
      e = uv[i + 4],
      f = uv[i + 5];
    if (!Number.isFinite(a + b + c + d + e + f))
      throw Error("UV non finis / Non-finite UVs");
    if (Math.abs((c - a) * (f - b) - (d - b) * (e - a)) < 1e-12) continue;
    if (
      Math.min(a, c, e) < 0 ||
      Math.max(a, c, e) > 10 ||
      Math.min(b, d, f) < 0 ||
      Math.max(b, d, f) > 100
    )
      throw Error("UV hors grille UDIM / UVs outside UDIM grid");
    for (let y = Math.floor(Math.min(b, d, f)); y < Math.max(b, d, f); y++)
      for (let x = Math.floor(Math.min(a, c, e)); x < Math.max(a, c, e); x++) {
        const id = 1001 + x + 10 * y;
        if (ids.has(id)) continue;
        const inside = (u, v) => {
          const h = u * (x + 0.5) + v * (y + 0.5),
            r = 0.5 * (Math.abs(u) + Math.abs(v));
          const p = u * a + v * b,
            q = u * c + v * d,
            s = u * e + v * f;
          return Math.max(p, q, s) > h - r && Math.min(p, q, s) < h + r;
        };
        if (
          inside(b - d, c - a) &&
          inside(d - f, e - c) &&
          inside(f - b, a - e)
        ) {
          if (id > 1999) throw Error("UDIM > 1999");
          ids.add(id);
        }
      }
  }
  if (!ids.size) throw Error("UV vides / Empty UVs");
  return [...ids].sort((a, b) => a - b);
}

export function project(data, progress) {
  const { o, height16 } = data;
  if (!o.aa) return bake(data, progress);
  const n = o.size,
    s = 2 * n;
  if (s > 4096) throw Error("4× AA · 2048 px max");
  const hi = new Uint16Array(s * s),
    opts = { ...o, size: s, padding: 2 * o.padding };
  const result = bake({ ...data, o: opts, height16: hi }, progress);
  o.engine = opts.engine + " · 4× AA";
  const m = result.maps;
  const offsets = [0, 1, s, s + 1];
  for (const [name, src] of Object.entries(m)) {
    if (name === "ORM") continue;
    const dst = new Uint8ClampedArray(n * n * 4),
      normal = name.includes("Normal");
    for (let i = 0; i < n * n; i++) {
      const j = 4 * i,
        p = (Math.floor(i / n) * s + (i % n)) * 2;
      let r = 0,
        g = 0,
        b = 0,
        count = 0,
        h = 0;
      for (const offset of offsets) {
        const k = 4 * (offset + p);
        if (!src[k + 3]) continue;
        if (name === "MaterialID" && count) break;
        count++;
        r += src[k];
        g += src[k + 1];
        b += src[k + 2];
        if (name === "Height") h += hi[p + offset];
      }
      if (!count) continue;
      if (name === "Height") height16[i] = Math.round(h / count);
      r /= count;
      g /= count;
      b /= count;
      if (normal) {
        r -= 127.5;
        g -= 127.5;
        b -= 127.5;
        const t = 127.5 / (Math.hypot(r, g, b) || 1);
        r = 127.5 + t * r;
        g = 127.5 + t * g;
        b = 127.5 + t * b;
      }
      dst[j] = r;
      dst[j + 1] = g;
      dst[j + 2] = b;
      dst[j + 3] = 255;
    }
    m[name] = dst;
  }
  delete m.ORM;
  pack(m, n);
  result.stats.samplesPerPixel = 4;
  return result;
}
