import test from "node:test";
import assert from "node:assert/strict";
import { stack } from "../src/layers.js";
import { photo } from "../src/image.js";
import { bake } from "../src/bake.js";
import { relief } from "../src/examples.js";
import { quilt } from "../src/seams.js";
const o = {
  size: 32,
  contrast: 1,
  variation: 0,
  strength: 1,
  rough: 0.4,
  metal: 0,
  ao: 1,
  equalize: 0,
  tile: 0,
  front: 5,
  back: 5,
  samples: 0,
  padding: 0,
};
const h = new Uint16Array(1024);
const make = () => photo(new Uint8ClampedArray(4096).fill(127), o, h);
const red = {
  visible: true,
  alpha: 1,
  color: "#ff0000",
  channels: "CM",
  metal: 1,
};
test("layer priority and packed channels", () => {
  const m = make();
  stack(m, h, o, [red, { ...red, color: "#00ff00", channels: "C" }]);
  assert.deepEqual([...m.BaseColor.slice(0, 3)], [0, 255, 0]);
  assert.equal(m.ORM[2], 255);
  assert.equal(m.ORM[1], 102);
});
test("painted mask and hidden layers", () => {
  const m = make();
  stack(m, h, o, [
    { ...red, visible: false },
    { ...red, paint: { width: 1, data: [0, 0, 0, 255] } },
  ]);
  assert.equal(m.BaseColor[0], 127);
  assert.equal(m.ORM[2], 0);
});
test("UV cage expands frontal range locally", () => {
  const low = relief(1),
    high = low.replaceAll(/ 0\nvt/g, " 0.1\nvt");
  assert.equal(bake({ low, high, o }).stats.miss, 1024);
  assert.equal(
    bake({ low, high, o, cage: { width: 1, data: [255, 255, 255, 255] } }).stats
      .hits,
    1024,
  );
});
test("adaptive cut preserves uniform images", () => {
  const a = new Uint8ClampedArray(4096).fill(180);
  quilt(a, 32, 0.5);
  assert.ok(a.every((x) => x === 180));
});
