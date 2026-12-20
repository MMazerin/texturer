import { Ray, Vector3, DoubleSide } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { parse } from "./mesh.js";
import { buffers, put, pack } from "./image.js";

const V = () => new Vector3();
function expand(m, mask, n, width, height16) {
  let queue = new Int32Array(n * n),
    end = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] === 1) queue[end++] = i;
  const maps = Object.entries(m)
    .filter(([k]) => k !== "RayFails")
    .map(([, v]) => new Uint32Array(v.buffer));
  if (height16) maps.push(height16);
  let first = 0;
  while (width-- && first < end) {
    const stop = end;
    while (first < stop) {
      const i = queue[first++];
      for (const j of [
        i - n,
        i + n,
        i % n ? i - 1 : -1,
        (i + 1) % n ? i + 1 : -1,
      ]) {
        if (mask[j] !== 0) continue;
        mask[j] = 1;
        queue[end++] = j;
        for (const a of maps) a[j] = a[i];
      }
    }
  }
}
export function bake(
  { low, high, texture, o, height16, cage },
  progress = () => {},
) {
  const dst = parse(low),
    src = parse(high, false, !!texture),
    tree = new MeshBVH(src);
  const n = o.size,
    { position, normal, uv, tangent } = dst.attributes;
  const size = dst.boundingBox.getSize(V()).length(),
    front = (size * o.front) / 100,
    back = (size * o.back) / 100,
    eps = size * 1e-5;
  const m = buffers(n, [
    "BaseColor",
    "Normal",
    "Height",
    "AO",
    "Roughness",
    "Metallic",
    "ObjectNormal",
    "RayFails",
  ]);
  const mask = new Uint8Array(n * n);
  const ray = new Ray(),
    shadow = new Ray(),
    P = V(),
    N = V(),
    T = V(),
    B = V(),
    S = V(),
    A = V(),
    C = V(),
    temp = V();
  let hits = 0,
    miss = 0,
    overlap = 0,
    done = 0;
  const step = Math.max(1, Math.floor(position.count / 300));
  for (let f = 0; f < position.count; f += 3) {
    const X = (k) => uv.getX(f + k) * n - 0.5,
      Y = (k) => (1 - uv.getY(f + k)) * n - 0.5;
    const x0 = X(0),
      y0 = Y(0),
      x1 = X(1),
      y1 = Y(1),
      x2 = X(2),
      y2 = Y(2);
    const u = x1 - x0,
      v = y1 - y0,
      s = x2 - x0,
      t = y2 - y0,
      det = u * t - v * s;
    if (Math.abs(det) < 1e-9) continue;
    const blend = (out, attr, a, b, c) =>
      out
        .fromBufferAttribute(attr, f)
        .multiplyScalar(a)
        .addScaledVector(temp.fromBufferAttribute(attr, f + 1), b)
        .addScaledVector(temp.fromBufferAttribute(attr, f + 2), c);
    for (
      let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2)));
      y <= Math.min(n - 1, Math.max(y0, y1, y2));
      y++
    )
      for (
        let x = Math.max(0, Math.ceil(Math.min(x0, x1, x2)));
        x <= Math.min(n - 1, Math.max(x0, x1, x2));
        x++
      ) {
        const b = ((x - x0) * t - (y - y0) * s) / det,
          c = ((y - y0) * u - (x - x0) * v) / det,
          a = 1 - b - c;
        if (Math.min(a, b, c) < -1e-7) continue;
        const i = y * n + x;
        if (mask[i]) {
          if (Math.min(a, b, c) > 1e-6) overlap++;
          continue;
        }
        if (++done % 8192 === 0) progress(done + " pixels UV");
        blend(P, position, a, b, c);
        blend(N, normal, a, b, c).normalize();
        const scale = cage
          ? cage.data[
              4 *
                (Math.floor((y * cage.width) / n) * cage.width +
                  Math.floor((x * cage.width) / n))
            ] / 128
          : 1;
        const offset = front * scale;
        ray.origin.copy(P).addScaledVector(N, offset);
        ray.direction.copy(N).negate();
        const hit = tree.raycastFirst(ray, DoubleSide, 0, offset + back);
        if (!hit) {
          miss++;
          mask[i] = 2;
          put(m.RayFails, i, 1, 0, 0);
          put(m.Normal, i, 0.5, 0.5, 1);
          continue;
        }
        mask[i] = 1;
        hits++;
        put(m.RayFails, i, 0);
        blend(T, tangent, a, b, c);
        T.addScaledVector(N, -N.dot(T)).normalize();
        B.crossVectors(N, T).multiplyScalar(tangent.getW(f));
        S.copy(hit.normal || hit.face.normal).normalize();
        put(
          m.Normal,
          i,
          0.5 + 0.5 * S.dot(T),
          0.5 + 0.5 * S.dot(B) * (o.dx ? -1 : 1),
          0.5 + 0.5 * S.dot(N),
        );
        put(
          m.ObjectNormal,
          i,
          0.5 + 0.5 * S.x,
          0.5 + 0.5 * S.y,
          0.5 + 0.5 * S.z,
        );
        const height =
          0.5 + (0.5 * (offset - hit.distance)) / Math.max(front, back);
        if (height16)
          height16[i] = Math.max(
            0,
            Math.min(65535, Math.round(height * 65535)),
          );
        put(m.Height, i, height);
        if (texture) {
          const j =
            4 *
            (Math.min(n - 1, Math.floor((((hit.uv.x % 1) + 1) % 1) * n)) +
              n *
                Math.min(
                  n - 1,
                  Math.floor(((((1 - hit.uv.y) % 1) + 1) % 1) * n),
                ));
          put(
            m.BaseColor,
            i,
            texture[j] / 255,
            texture[j + 1] / 255,
            texture[j + 2] / 255,
          );
        } else put(m.BaseColor, i, 0.68);
        put(m.Metallic, i, o.metal);
        put(m.Roughness, i, o.rough);
        let blocked = 0;
        if (o.samples) {
          A.set(Math.abs(S.z) < 0.9 ? 0 : 1, 0, Math.abs(S.z) < 0.9 ? 1 : 0)
            .cross(S)
            .normalize();
          C.crossVectors(S, A);
          shadow.origin.copy(hit.point).addScaledVector(S, eps);
          for (let k = 0; k < o.samples; k++) {
            const r = Math.sqrt((k + 0.5) / o.samples),
              angle = 2.399963 * k + i * 1.618;
            shadow.direction
              .copy(S)
              .multiplyScalar(Math.sqrt(1 - r * r))
              .addScaledVector(A, r * Math.cos(angle))
              .addScaledVector(C, r * Math.sin(angle));
            if (
              tree.raycastFirst(
                shadow,
                DoubleSide,
                eps,
                (o.radius * size) / 100,
              )
            )
              blocked++;
          }
        }
        put(m.AO, i, 1 - blocked / (o.samples || 1));
      }
    if (f % (3 * step) === 0)
      progress(Math.round((100 * f) / position.count) + " % des faces");
  }
  if (!done) throw Error("UV hors du carré 0–1 ou dégénérés.");
  expand(m, mask, n, o.padding, height16);
  pack(m, n);
  return { maps: m, stats: { hits, miss, overlap, faces: position.count / 3 } };
}
