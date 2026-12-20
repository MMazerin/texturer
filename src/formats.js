import { unzlibSync } from "fflate";
import { TGALoader } from "three/addons/loaders/TGALoader.js";
import { TIFFLoader } from "three/addons/loaders/TIFFLoader.js";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
import { FloatType } from "three";

// Grayscale, non-interlaced PNG, including all five scanline filters.
export function gray16(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    bytes.length < 33 ||
    d.getUint32(0) !== 0x89504e47 ||
    bytes[24] !== 16 ||
    bytes[25] !== 0 ||
    bytes[28]
  )
    return;
  const n = d.getUint32(16);
  if (n !== d.getUint32(20) || !n || n > 8192) return;
  const compressed = new Uint8Array(bytes.length);
  let count = 0;
  for (let i = 8; i + 12 <= bytes.length;) {
    const length = d.getUint32(i);
    if (i + length + 12 > bytes.length)
      throw Error("PNG incomplet / Incomplete PNG");
    if (d.getUint32(i + 4) === 0x49444154) {
      compressed.set(bytes.subarray(i + 8, i + 8 + length), count);
      count += length;
    }
    i += length + 12;
  }
  const stride = n * 2 + 1;
  const raw = unzlibSync(compressed.subarray(0, count), {
    out: new Uint8Array(n * stride),
  });
  if (raw.length !== n * stride) throw Error("PNG invalide / Invalid PNG");
  const values = new Uint16Array(n * n);
  for (let y = 0; y < n; y++) {
    const start = y * stride + 1,
      f = raw[start - 1];
    if (f > 4) throw Error("Filtre PNG / PNG filter");
    for (let x = 0; x < 2 * n; x++) {
      const i = start + x;
      if (f) {
        const a = x < 2 ? 0 : raw[i - 2],
          b = y ? raw[i - stride] : 0,
          c = y && x >= 2 ? raw[i - stride - 2] : 0;
        const pa = Math.abs(b - c),
          pb = Math.abs(a - c),
          pc = Math.abs(a + b - c * 2);
        raw[i] +=
          f === 1
            ? a
            : f === 2
              ? b
              : f === 3
                ? (a + b) >> 1
                : pa <= pb && pa <= pc
                  ? a
                  : pb <= pc
                    ? b
                    : c;
      }
      if (x % 2) values[y * n + (x >> 1)] = raw[i - 1] * 256 + raw[i];
    }
  }
  return values;
}

export async function pictureFile(file) {
  if (!/\.(tiff?|tga|exr)$/i.test(file.name)) return createImageBitmap(file);
  const exr = /\.exr$/i.test(file.name);
  const loader = exr
    ? new EXRLoader().setDataType(FloatType)
    : /\.tga$/i.test(file.name)
      ? new TGALoader()
      : new TIFFLoader();
  const { width: w, height: h, data } = loader.parse(await file.arrayBuffer());
  if (!w || !h || w * h > 8192 ** 2)
    throw Error("Image trop grande / Image too large");
  const out = new Uint8ClampedArray(w * h * 4),
    channels = data.length / (w * h);
  if (!exr) out.set(data);
  else
    for (let i = 0; i < w * h; i++) {
      const j = ((h - 1 - Math.floor(i / w)) * w + (i % w)) * channels;
      for (let k = 0; k < 3; k++)
        out[4 * i + k] = 255 * data[j + (channels < 3 ? 0 : k)];
      out[4 * i + 3] = channels === 4 ? 255 * data[j + 3] : 255;
    }
  return createImageBitmap(new ImageData(out, w, h));
}

export function tga(rgba, n) {
  const out = new Uint8Array(18 + rgba.length);
  out[2] = 2;
  out[12] = out[14] = n & 255;
  out[13] = out[15] = n >> 8;
  out[16] = 32;
  out[17] = 40;
  for (let i = 0; i < rgba.length; i += 4) {
    out[i + 18] = rgba[i + 2];
    out[i + 19] = rgba[i + 1];
    out[i + 20] = rgba[i];
    out[i + 21] = rgba[i + 3];
  }
  return out;
}
export function tiff(rgba, n, height) {
  const channels = height ? 1 : 4,
    len = n * n * (height ? 2 : 4);
  const tags = [
    [256, 4, n],
    [257, 4, n],
    [258, 3, height ? 16 : 160, channels],
    [259, 3, 1],
    [262, 3, height ? 1 : 2],
    [273, 4, 168],
    [277, 3, channels],
    [278, 4, n],
    [279, 4, len],
    [284, 3, 1],
  ];
  if (!height) tags.push([338, 3, 2]);
  const out = new Uint8Array(168 + len),
    d = new DataView(out.buffer);
  out.set([73, 73, 42, 0, 8, 0, 0, 0, tags.length, 0]);
  tags.forEach(([tag, type, v, count = 1], i) => {
    const j = 10 + 12 * i;
    d.setUint16(j, tag, true);
    d.setUint16(j + 2, type, true);
    d.setUint32(j + 4, count, true);
    d.setUint32(j + 8, v, true);
  });
  out.set([8, 0, 8, 0, 8, 0, 8, 0], 160);
  if (height)
    for (let i = 0; i < height.length; i++)
      d.setUint16(168 + 2 * i, height[i], true);
  else out.set(rgba, 168);
  return out;
}
// Uncompressed OpenEXR scanlines, FLOAT samples in alphabetical channel order.
export function exr(rgba, n, height) {
  const head = [118, 47, 49, 1, 2, 0, 0, 0];
  const str = (s) => [...new TextEncoder().encode(s), 0],
    int = (x) => [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, x >>> 24];
  const attr = (name, type, data) =>
    head.push(...str(name), ...str(type), ...int(data.length), ...data);
  const channels = height ? ["Y"] : ["A", "B", "G", "R"];
  attr("channels", "chlist", [
    ...channels.flatMap((c) => [
      ...str(c),
      ...int(2),
      ...int(0),
      ...int(1),
      ...int(1),
    ]),
    0,
  ]);
  attr("compression", "compression", [0]);
  for (const name of ["dataWindow", "displayWindow"])
    attr(name, "box2i", [...int(0), ...int(0), ...int(n - 1), ...int(n - 1)]);
  attr("lineOrder", "lineOrder", [0]);
  attr("pixelAspectRatio", "float", [0, 0, 128, 63]);
  attr("screenWindowCenter", "v2f", [...int(0), ...int(0)]);
  attr("screenWindowWidth", "float", [0, 0, 128, 63]);
  head.push(0);
  const size = n * 4 * channels.length,
    base = head.length + 8 * n;
  const out = new Uint8Array(base + (size + 8) * n),
    d = new DataView(out.buffer);
  out.set(head);
  for (let y = 0; y < n; y++) {
    let pos = base + (size + 8) * y;
    d.setUint32(head.length + 8 * y, pos, true);
    d.setUint32(pos, y, true);
    d.setUint32(pos + 4, size, true);
    pos += 8;
    for (let c = 0; c < channels.length; c++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        d.setFloat32(
          pos,
          height ? height[i] / 65535 : rgba[4 * i + 3 - c] / 255,
          true,
        );
        pos += 4;
      }
  }
  return out;
}
