import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  offline: true,
  viewport: { width: 1480, height: 940 },
});
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.log(e.message);
});
p.setDefaultTimeout(30000);
const ready = async () => {
  await p.waitForSelector("#zip:enabled");
  console.log(await p.innerText("#info"), await p.innerText("#res"));
};
const download = async (fn) => {
  const wait = p.waitForEvent("download");
  await fn();
  return readFileSync(await (await wait).path());
};
try {
  await p.goto(pathToFileURL("Texturer.html").href);
  await ready();
  assert.ok(await p.locator(".brand").evaluate((img) => img.naturalWidth > 0));
  await p.selectOption("#size", "256");
  await p.selectOption("#seams", "cut");
  await p.check("#gpu");
  await ready();
  await p.click("#add");
  await p.click('[data-channel="H"]');
  await p.click("#brush");
  await p.click("#paint");
  await p.click("#apply");
  await p.click("#clone");
  await p.click("#lower");
  await p.selectOption("#blend", "multiply");
  await p.selectOption("#mask", "height");
  await ready();
  await p.screenshot({ path: ".qa/studio.png" });
  const pack = unzipSync(await download(() => p.click("#zip")));
  for (const [name, bytes] of Object.entries(pack))
    if (name.endsWith(".png")) writeFileSync(".qa/" + name, bytes);
  await p.click("#shelf");
  await p.click("#store");
  await p.waitForSelector("#cards button");
  const proj = await download(() => p.click("#downloadProject"));
  await p.click("#closeShelf");
  await p.click("#remove");
  await p.click("#shelf");
  await p.setInputFiles("#openProject", {
    name: "p.texturer",
    mimeType: "application/json",
    buffer: proj,
  });
  await p.waitForSelector("#library", { state: "hidden" });
  await ready();
  assert.equal(await p.locator("#stack .row").count(), 2);
  const restored = unzipSync(await download(() => p.click("#zip")));
  assert.deepEqual(
    restored["Texturer_BaseColor.png"],
    pack["Texturer_BaseColor.png"],
  );
  const lot = unzipSync(
    await download(() =>
      p.setInputFiles("#batch", [
        ".qa/Texturer_BaseColor.png",
        ".qa/Texturer_Normal_GL.png",
      ]),
    ),
  );
  assert.equal(Object.keys(lot).length, 20);
  console.log("lot ok");
  await p.click("#mesh");
  await ready();
  await p.click("#cageButton");
  await p.click("#paint");
  await p.click("#apply");
  await p.click("#run");
  await ready();
  for (const ext of ["glb", "fbx", "gltf"]) {
    const files = [".qa/plane." + ext];
    if (ext === "gltf") files.push(".qa/plane.bin");
    for (const id of ["low", "high"]) {
      await p.setInputFiles("#" + id, files);
      await p.waitForFunction(
        ([id, ext]) =>
          document.getElementById(id + "Name").textContent === "plane." + ext,
        [id, ext],
      );
    }
    await p.click("#run");
    await ready();
    assert.match(await p.innerText("#info"), /65536 impacts/);
    console.log(ext, "ok");
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(await p.innerText("body").catch(() => ""));
  await p.screenshot({ path: ".qa/fail.png" });
  throw e;
} finally {
  await b.close();
}
