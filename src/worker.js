import { arrange } from "./tile.js";
import { finish } from "./material.js";
import { pack } from "./image.js";
import { stack } from "./layers.js";
import { heightPNG } from "./png16.js";
import { photo } from "./image.js";
import { project } from "./tileset.js";
import { combine } from "./combine.js";
// Encode one large map at a time. Only 1K previews go to WebGL.
async function encodeLarge(result, n) {
  const source = new OffscreenCanvas(n, n),
    preview = new OffscreenCanvas(1024, 1024);
  const src = source.getContext("2d", { willReadFrequently: true }),
    dst = preview.getContext("2d", { willReadFrequently: true });
  result.files = {};
  const names = Object.keys(result.maps);
  for (const [i, name] of names.entries()) {
    postMessage({
      msg: "Encodage " + (i + 1) + " / " + names.length + " · " + name,
    });
    src.putImageData(new ImageData(result.maps[name], n, n), 0, 0);
    dst.clearRect(0, 0, 1024, 1024);
    dst.drawImage(source, 0, 0, 1024, 1024);
    result.maps[name] = dst.getImageData(0, 0, 1024, 1024).data;
    if (name !== "Height")
      result.files[name] = await source.convertToBlob({ type: "image/png" });
  }
  result.previewSize = 1024;
}
self.onmessage = async ({ data }) => {
  try {
    data.height16 = new Uint16Array(data.o.size ** 2);
    if (data.o.size >= 4096)
      postMessage({
        msg: data.low
          ? "Construction de la structure 3D…"
          : "HD · Calcul du relief et des cartes…",
      });
    const result = data.low
      ? project(data, (msg) => postMessage({ msg }))
      : {
          maps: photo(
            data.image,
            data.o,
            data.height16,
            false,
            data.pbr?.Height,
            data.precise,
          ),
        };
    if (data.grain) {
      const { o, base } = data;
      const grain = photo(
        data.grain,
        { ...base, size: o.size, dx: o.dx },
        null,
        true,
      );
      combine(result.maps, grain, o, !!data.texture);
    }
    if (data.pbr) {
      for (const [k, map] of Object.entries(data.pbr)) {
        if (k === "ORM") {
          for (let i = 0; i < map.length; i += 4)
            for (const [j, id] of ["AO", "Roughness", "Metallic"].entries())
              result.maps[id].fill(map[i + j], i, i + 3);
        } else if (k === "Height") {
          for (let i = 0; i < map.length; i += 4)
            data.height16[i / 4] = data.precise?.[i / 4] ?? map[i] * 257;
          result.maps.Height = map;
        } else if (k in result.maps) result.maps[k] = map;
      }
    }
    if (data.layers?.length)
      stack(result.maps, data.height16, data.o, data.layers);
    if (data.o.fx) finish(result.maps, data.o);
    if (data.pbr || data.o.fx?.led) pack(result.maps, data.o.size);
    if (!data.low) arrange(result.maps, data.height16, data.o);
    result.engine = data.o.engine;
    if (data.o.size >= 4096)
      postMessage({ msg: "HD · Encodage de la hauteur 16 bits…" });
    result.height = heightPNG(data.height16, data.o.size);
    if (data.batch || data.o.size >= 4096)
      await encodeLarge(result, data.o.size);
    if (data.batch) result.maps = {};
    postMessage(result, [
      result.height.buffer,
      ...Object.values(result.maps).map((a) => a.buffer),
    ]);
  } catch (e) {
    postMessage({ error: e.message });
  }
};
