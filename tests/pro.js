import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
const b = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: process.env.HARDWARE
    ? ["--use-angle=d3d11", "--enable-gpu"]
    : ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  offline: true,
  viewport: { width: 1540, height: 960 },
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.log(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 600));
});
p.setDefaultTimeout(90000);
const ready = async () => {
  await p.waitForSelector("#zip:enabled");
  console.log(await p.innerText("#info"), await p.innerText("#res"));
};
const download = async (id) => {
  const wait = p.waitForEvent("download");
  await p.click(id);
  return readFileSync(await (await wait).path());
};
try {
  await p.goto(pathToFileURL("Texturer.html").href);
  await ready();
  const values = () =>
    p.evaluate(() =>
      [...document.querySelectorAll("select")].map((e) => e.value),
    );
  const before = await values();
  await p.click("#lang");
  assert.equal(await p.getAttribute("html", "lang"), "en");
  assert.match(await p.innerText("#zip"), /export/i);
  assert.deepEqual(await values(), before);
  await p.click("#lang");
  assert.match(await p.innerText("#zip"), /Exporter/);
  assert.deepEqual(await values(), before);
  console.log(
    await p.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      return gl?.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  );
  await p.selectOption("#size", "256");
  await ready();
  for (const ext of ["obj", "fbx", "glb"]) {
    const files =
      ext === "obj"
        ? [
            {
              name: "plane.obj",
              mimeType: "text/plain",
              buffer: Buffer.from(
                "v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3",
              ),
            },
          ]
        : [
            ".qa/plane." + ext,
            ".qa/Texturer_BaseColor.png",
            ".qa/Texturer_Roughness.png",
          ];
    await p.setInputFiles("#openFiles", files);
    await p.waitForFunction(
      (ext) =>
        document.querySelector("#lowName").textContent === "plane." + ext,
      ext,
    );
    await ready();
    const pack = unzipSync(await download("#zip"));
    assert.ok(pack["plane.obj"] && pack["plane.mtl"]);
    console.log(ext, "direct + OBJ pack OK");
  }
  await p.click("#smart");
  await ready();
  await p.click("#backward");
  await ready();
  await p.click("#forward");
  await ready();
  await p.click("#paint3");
  await p.click("#gl");
  await p.click("#paint3");
  await ready();
  await p.click("#create summary");
  await p.selectOption("#pattern", "Marbre");
  await p.click("#make");
  await ready();
  await p.click("#ml summary");
  for (const id of ["aiLight", "aiHeight", "aiDetail", "heal", "shuffle"])
    await p.check("#" + id);
  await ready();
  await p.click("#cluster");
  await ready();
  await p.click("#fx summary");
  await p.locator("#fx-curve").fill("0.3");
  await ready();
  await p.click("#compare");
  await p.click("#compare");
  assert.equal(PNG.sync.read(await download("#shot")).width, 2048);
  await p.screenshot({ path: ".qa/pro.png" });
  await p.click("#mesh");
  await p.click("#demo");
  await ready();
  await p.click("#advanced summary");
  await p.check("#extra");
  await p.locator("#samples").fill("0");
  let reference;
  for (const gpu of [false, true]) {
    await p.setChecked("#rayGPU", gpu);
    const start = Date.now();
    await p.click("#run");
    await ready();
    console.log("ms", Date.now() - start);
    const pack = unzipSync(await download("#zip"));
    assert.equal(Object.keys(pack).length, 15);
    const n = PNG.sync.read(Buffer.from(pack["plane_Normal_GL.png"])).data;
    if (!gpu) reference = n;
    else {
      let d = 0;
      for (let i = 0; i < n.length; i++) d += Math.abs(n[i] - reference[i]);
      console.log("mean byte difference", d / n.length);
      assert.ok(d / n.length < 1);
      assert.match(await p.innerText("#res"), /BVH WebGL/);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
