import test from "node:test";
import assert from "node:assert/strict";
import { heightPNG } from "../src/png16.js";
import { tiff, tga, exr, gray16 } from "../src/formats.js";
import { TGALoader } from "three/addons/loaders/TGALoader.js";
import { TIFFLoader } from "three/addons/loaders/TIFFLoader.js";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
import { FloatType } from "three";
import { tilesFor, project } from "../src/tileset.js";
import { relief } from "../src/examples.js";
import { arrange } from "../src/tile.js";
import { blur } from "../src/image.js";
const height = new Uint16Array([0, 32767, 32768, 65535]);
const pixels = new Uint8Array([
  3, 5, 7, 255, 1, 2, 3, 255, 255, 0, 20, 255, 0, 255, 0, 255,
]);
test("PNG and TIFF retain 16-bit heights", () => {
  assert.deepEqual(gray16(heightPNG(height, 2)), height);
  const file = tiff(null, 2, height);
  assert.deepEqual(new Uint16Array(file.buffer, 168), height);
  assert.equal(new TIFFLoader().parse(file.buffer).width, 2);
});
test("TIFF, TGA, EXR RGBA orientation and channel order", () => {
  for (const [format, loader] of [
    [tiff, new TIFFLoader()],
    [tga, new TGALoader()],
  ]) {
    const loaded = loader.parse(format(pixels, 2).buffer);
    assert.deepEqual([...loaded.data], [...pixels]);
  }
  const loader = new EXRLoader().setDataType(FloatType);
  const image = loader.parse(exr(pixels, 2).buffer);
  assert.deepEqual(
    [...image.data].map((x) => Math.round(x * 255)),
    [...pixels.slice(8), ...pixels.slice(0, 8)],
  );
  const mono = loader.parse(exr(null, 2, height).buffer);
  assert.equal(Math.round(mono.data[0] * 65535), 32768);
});
test("UDIM cell boundaries and crossed triangles", () => {
  const mesh = relief(1);
  assert.deepEqual(tilesFor(mesh), [1001]);
  const tri =
    "v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 2 0\nvt 0 2\nf 1/1 2/2 3/3";
  assert.deepEqual(tilesFor(tri), [1001, 1002, 1011]);
});
test("4x AA resolves to target size", () => {
  const low = relief(1),
    height16 = new Uint16Array(256);
  const result = project({
    low,
    high: low,
    height16,
    o: {
      size: 16,
      aa: true,
      front: 5,
      back: 5,
      padding: 1,
      rough: 0.4,
      metal: 0,
      samples: 0,
    },
  });
  assert.equal(result.stats.hits, 1024);
  assert.ok(Object.values(result.maps).every((a) => a.length === 1024));
  assert.ok(height16.every((v) => Math.abs(v - 32768) <= 1));
});
test("clockwise normal rotation GL and DX", () => {
  for (const dx of [false, true]) {
    const h = height.slice(),
      Normal = new Uint8ClampedArray(pixels);
    arrange({ Normal }, h, { size: 2, turn: 1, dx });
    assert.deepEqual([...h], [32768, 0, 65535, 32767]);
    assert.deepEqual([...Normal.slice(0, 2)], dx ? [255, 255] : [0, 0]);
  }
});
test("toroidal box blur matches brute force", () => {
  const a = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i));
  const b = blur(a, 8, 2);
  for (let i = 0; i < 64; i++) {
    let sum = 0;
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++)
        sum +=
          a[(((i % 8) + x + 8) % 8) + 8 * ((Math.floor(i / 8) + y + 8) % 8)];
    assert.ok(Math.abs(b[i] - sum / 25) < 1e-6);
  }
});
