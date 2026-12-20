import assert from "node:assert/strict";
import { relief } from "../src/examples.js";
import { project } from "../src/tileset.js";

const high = relief(384);
const o = {
  size: 512,
  front: 5,
  back: 5,
  padding: 8,
  rough: 0.4,
  metal: 0,
  samples: 2,
  radius: 5,
  extra: true,
};
const result = project({
  low: relief(1),
  high,
  o,
  height16: new Uint16Array(o.size ** 2),
});
assert.equal(result.stats.hits, o.size ** 2);
assert.equal(result.stats.overlap + result.stats.miss, 0);
assert.equal(Object.keys(result.maps).length, 14);
console.log("294912 triangles", result.stats);
