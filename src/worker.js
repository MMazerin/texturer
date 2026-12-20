import { heightPNG } from "./png16.js";
import { photo } from "./image.js";
import { bake } from "./bake.js";
import { combine } from "./combine.js";
self.onmessage = ({ data }) => {
  try {
    data.height16 = new Uint16Array(data.o.size ** 2);
    const result = data.low
      ? bake(data, (msg) => postMessage({ msg }))
      : { maps: photo(data.image, data.o, data.height16) };
    if (data.grain) {
      const { o, base } = data;
      const grain = photo(data.grain, { ...base, size: o.size, dx: o.dx });
      combine(result.maps, grain, o, !!data.texture);
    }
    result.height = heightPNG(data.height16, data.o.size);
    postMessage(result, [
      result.height.buffer,
      ...Object.values(result.maps).map((a) => a.buffer),
    ]);
  } catch (e) {
    postMessage({ error: e.message });
  }
};
