import { parse } from "./mesh.js";
export function inspectUV(mesh) {
  const g = parse(mesh, false, false),
    uv = g.attributes.uv;
  if (!uv) return "UV absents";
  let degenerate = 0,
    outside = 0,
    overlap = 0;
  const mask = new Uint8Array(256 * 256);
  for (let i = 0; i < uv.count; i += 3) {
    const x = uv.getX(i) * 256,
      y = uv.getY(i) * 256,
      u = uv.getX(i + 1) * 256 - x,
      v = uv.getY(i + 1) * 256 - y,
      s = uv.getX(i + 2) * 256 - x,
      t = uv.getY(i + 2) * 256 - y,
      d = u * t - v * s;
    const x0 = Math.min(x, x + u, x + s),
      x1 = Math.max(x, x + u, x + s),
      y0 = Math.min(y, y + v, y + t),
      y1 = Math.max(y, y + v, y + t);
    if (x0 < 0 || x1 > 256 || y0 < 0 || y1 > 256) outside++;
    if (Math.abs(d) < 1e-7) {
      degenerate++;
      continue;
    }
    for (let j = Math.max(0, Math.floor(y0)); j < Math.min(256, y1); j++)
      for (let k = Math.max(0, Math.floor(x0)); k < Math.min(256, x1); k++) {
        const a = ((k + 0.5 - x) * t - (j + 0.5 - y) * s) / d,
          b = ((j + 0.5 - y) * u - (k + 0.5 - x) * v) / d;
        if (a > 1e-6 && b > 1e-6 && a + b < 0.999999 && mask[256 * j + k]++)
          overlap++;
      }
  }
  return (
    uv.count / 3 +
    " triangles · " +
    degenerate +
    " dégénérés · " +
    outside +
    " hors 1001 · " +
    overlap +
    " recouvrements à 256²"
  );
}
export function atlas(mesh) {
  const g = parse(mesh, false, false),
    { position: p, normal: a } = g.attributes;
  const n = Math.ceil(Math.sqrt(p.count / 3)),
    lines = [];
  for (let i = 0; i < p.count; i++) {
    const j = Math.floor(i / 3),
      x = ((j % n) + (i % 3 === 1 ? 0.94 : 0.06)) / n,
      y = (Math.floor(j / n) + (i % 3 === 2 ? 0.94 : 0.06)) / n;
    lines.push(
      "v " + [p.getX(i), p.getY(i), p.getZ(i)].join(" "),
      "vn " + [a.getX(i), a.getY(i), a.getZ(i)].join(" "),
      "vt " + x + " " + y,
    );
    if (i % 3 === 2)
      lines.push(
        "f " + [i - 1, i, i + 1].map((k) => [k, k, k].join("/")).join(" "),
      );
  }
  return lines.join("\n");
}
