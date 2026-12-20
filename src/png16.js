import { zlibSync } from "fflate";
const crcTable = Uint32Array.from({ length: 256 }, (_, c) => {
  for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  return c;
});
function chunk(name, data) {
  const bytes = new Uint8Array(data.length + 12),
    view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(name), 4);
  bytes.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < bytes.length - 4; i++)
    crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
  view.setUint32(bytes.length - 4, ~crc);
  return bytes;
}
export function heightPNG(values, n) {
  const header = new Uint8Array(13),
    view = new DataView(header.buffer);
  view.setUint32(0, n);
  view.setUint32(4, n);
  header[8] = 16;
  const stride = 2 * n + 1;
  const data = new Uint8Array(stride * n),
    pixels = new DataView(data.buffer);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      pixels.setUint16(y * stride + 1 + 2 * x, values[y * n + x]);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", zlibSync(data, { level: 3 })),
    chunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    png.set(p, offset);
    offset += p.length;
  }
  return png;
}
