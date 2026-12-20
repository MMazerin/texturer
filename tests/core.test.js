import test from "node:test";
import assert from "node:assert/strict";
import { photo } from "../src/image.js";
import { bake } from "../src/bake.js";
import { combine } from "../src/combine.js";
import { relief } from "../src/examples.js";
const o = {
  size: 32,
  contrast: 1,
  strength: 1,
  variation: 0.5,
  tile: 0,
  equalize: 0,
  rough: 0.4,
  metal: 1,
  ao: 1,
  front: 5,
  back: 5,
  padding: 2,
  samples: 2,
  radius: 20,
};
const low = relief(1);
const pixels = () => new Uint8ClampedArray(32 * 32 * 4).fill(176);
test("flat input, AO and ORM channels", () => {
  const m = photo(pixels(), o);
  assert.deepEqual([...m.Normal.slice(0, 4)], [128, 128, 255, 255]);
  assert.deepEqual([...m.ORM.slice(0, 4)], [255, 102, 255, 255]);
});
test("DirectX flips only Y", () => {
  const a = pixels();
  a.fill(21, 0, 128);
  const gl = photo(a, o),
    dx = photo(a, { ...o, dx: true });
  assert.equal(gl.Normal[129] + dx.Normal[129], 255);
  assert.equal(gl.Normal[130], dx.Normal[130]);
});
test("edge matching", () => {
  const a = pixels();
  a.fill(50, 0, 4);
  const m = photo(a, { ...o, tile: 0.4 });
  assert.equal(m.BaseColor[0], m.BaseColor[124]);
});
test("flat projection and transfer", () => {
  const m = bake({ low, high: low, texture: pixels(), o });
  assert.equal(m.stats.hits, 1024);
  assert.equal(m.maps.BaseColor[0], 176);
  assert.equal(m.maps.Normal[2], 255);
  assert.equal(m.maps.AO[0], 255);
});
test("miss detection and UV validation", () => {
  const high = low.replaceAll(/ 0\nvt/g, " 2\nvt");
  assert.equal(bake({ low, high, o }).stats.miss, 1024);
  assert.throws(() => bake({ low: "f 1 2 3", high, o }), /UV/);
});
test("projection of relief and detail composition", () => {
  const { maps, stats } = bake({ low, high: relief(32), o });
  assert.equal(stats.miss, 0);
  assert.ok(maps.Height.some((v, i) => i % 4 === 0 && v > 170));
  const a = pixels();
  a.fill(10, 0, 1024);
  combine(maps, photo(a, o), { ...o, tiles: 2, detail: 1 }, false);
  assert.notDeepEqual(maps.Normal, maps.FormNormal);
  assert.equal(maps.BaseColor[0], 10);
});
