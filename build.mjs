import { build } from "esbuild";
import { readFileSync as read, writeFileSync } from "node:fs";
const bundle = async (entry) =>
  (
    await build({
      entryPoints: ["src/" + entry + ".js"],
      bundle: true,
      minify: true,
      write: false,
      legalComments: "inline",
      target: "es2022",
    })
  ).outputFiles[0].text;
const licenses = ["three", "fflate", "three-mesh-bvh"]
  .map(
    (name) => name + "\n" + read("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n\n");
const js =
  "const workerSource=" +
  JSON.stringify(await bundle("worker")) +
  ";" +
  (await bundle("app"));
writeFileSync(
  "Texturer.html",
  read("src/page.html", "utf8")
    .replace(
      "</body>",
      () =>
        "<pre hidden>" +
        licenses.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</pre></body>",
    )
    .replace(
      'src="mm.png"',
      'src="data:image/png;base64,' +
        read("src/mm.png").toString("base64") +
        '"',
    )
    .replace(
      'href="mm.ico"',
      'href="data:image/x-icon;base64,' +
        read("src/mm.ico").toString("base64") +
        '"',
    )
    .replace("<!--panel-->", () => read("src/panel.html", "utf8"))
    .replace(
      "/*style*/",
      () =>
        read("src/style.css", "utf8") +
        read("src/panel.css", "utf8") +
        read("src/workbench.css", "utf8"),
    )
    .replace("/*app*/", () => js.replaceAll(/<\/script/gi, "<\\/script")),
);
