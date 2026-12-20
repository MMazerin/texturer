import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { PNG } from "pngjs";
import { join } from "node:path";
import {
  realpathSync,
  lstatSync,
  readFileSync,
  mkdtempSync,
  writeFileSync,
} from "node:fs";
import { generate } from "../src/material.js";
import { arrange } from "../src/tile.js";
import { photo } from "../src/image.js";
import { bake } from "../src/bake.js";
import { heightPNG } from "../src/png16.js";
if (!process.argv[2]) throw Error("Dossier requis / Directory required");
const root = realpathSync(process.argv[2]);
const server = new McpServer({ name: "mm-texturer", version: "1.0.0" });
function read(name, ext) {
  if (
    !/^[\p{L}\d_-][\p{L}\d ._-]*$/u.test(name) ||
    !name.toLowerCase().endsWith(ext) ||
    /^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name)
  )
    throw Error("Nom invalide / Invalid name");
  const file = join(root, name),
    info = lstatSync(file);
  if (!info.isFile() || info.size > 16777216 || info.nlink !== 1)
    throw Error("Fichier refusé / File rejected");
  return readFileSync(file);
}
const dim = z.union([256, 512, 1024, 2048].map((n) => z.literal(n)));
const repeat = z.number().int().min(1).max(32).default(1);
function tool(name, description, inputSchema, run) {
  server.registerTool(
    name,
    {
      description,
      inputSchema: { ...inputSchema, dx: z.boolean().default(false) },
    },
    (args) => {
      try {
        const o = {
          contrast: 1,
          strength: 1,
          variation: 0.5,
          tile: 0,
          equalize: 0,
          rough: 0.4,
          metal: 0,
          ao: 1,
          front: 5,
          back: 5,
          padding: 2,
          samples: 2,
          radius: 20,
          ...args,
        };
        const { maps, height } = run(o);
        const dir = mkdtempSync(join(root, "Texturer-"));
        for (const [k, map] of Object.entries(maps)) {
          const channel =
            k === "Height"
              ? "Height16"
              : k === "Normal"
                ? o.dx
                  ? "Normal_DX"
                  : "Normal_GL"
                : k;
          writeFileSync(
            join(dir, "Texturer_" + channel + ".png"),
            k === "Height"
              ? heightPNG(height, o.size)
              : PNG.sync.write({
                  width: o.size,
                  height: o.size,
                  data: Buffer.from(map),
                }),
            { flag: "wx" },
          );
        }
        return {
          content: [{ type: "text", text: "Dossier / Folder · " + dir }],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Échec. Vérifiez le format, la taille et le dossier. / Failed. Check format, size and folder.",
            },
          ],
        };
      }
    },
  );
}
const kinds = {
  wood: "Bois",
  metal: "Métal",
  fabric: "Tissu",
  marble: "Marbre",
  concrete: "Béton",
  bricks: "Briques",
};
tool(
  "texture",
  "PNG carré ou motif vers PBR / Square PNG or pattern to PBR",
  {
    png: z.string().optional(),
    pattern: z.enum(Object.keys(kinds)).default("wood"),
    size: dim.default(512),
    copiesX: repeat,
    copiesY: repeat,
  },
  (o) => {
    let image;
    if (o.png !== undefined) {
      const bytes = read(o.png, ".png");
      const n = dim.parse(bytes.readUInt32BE(16));
      if (bytes.readUInt32BE(20) !== n) throw Error();
      o.size = n;
      image = new Uint8ClampedArray(
        PNG.sync.read(bytes, { checkCRC: true }).data,
      );
    } else image = generate(kinds[o.pattern], o.size);
    const height = new Uint16Array(o.size ** 2),
      maps = photo(image, o, height);
    arrange(maps, height, o);
    return { maps, height };
  },
);
tool(
  "project_obj",
  "Projection de deux OBJ / Bake two OBJ meshes",
  { low: z.string(), high: z.string(), size: dim.default(256) },
  (o) => {
    const height = new Uint16Array(o.size ** 2);
    const { maps } = bake({
      low: read(o.low, ".obj").toString(),
      high: read(o.high, ".obj").toString(),
      o: { ...o, extra: true },
      height16: height,
    });
    return { maps, height };
  },
);
await server.connect(new StdioServerTransport());
