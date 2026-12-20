import { heightPNG } from "../src/png16.js";
import { gray16 } from "../src/formats.js";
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
p.setDefaultTimeout(90000);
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

  await ready();

  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(0, 700));
      errors.push(m.text());
    }
  });
  await p.click("#prefs");
  await p.locator("#parallax").fill("0.04");
  await p.locator("#key-flat").fill("k");
  await p.click("#preferences .hot");
  await p.keyboard.press("k");
  assert.ok(await p.isVisible("#map"));
  await p.click("#view");
  await p.click("#smart");
  await ready();
  await p.selectOption("#mask", "noise");
  await ready();
  await p.click('[data-channel="A"]');
  await ready();
  await p.locator("#tiling summary").click();
  await p.selectOption("#turn", "1");
  await ready();
  await p.evaluate(() => (document.querySelector("aside").scrollTop = 0));
  await p.screenshot({ path: ".qa/studio-fr.png" });
  await p.click("#lang");
  await p.screenshot({ path: ".qa/studio-en.png" });
  console.log(
    await p.evaluate(() =>
      document.body.innerText.split("\n").filter((t) => /[éèàçùâêîôÉ]/.test(t)),
    ),
  );
  await p.click("#lang");
  await p.click("#remove");
  await p.selectOption("#turn", "0");
  const h = Uint16Array.from({ length: 65536 }, (_, i) => i);
  await p.setInputFiles("#openFiles", [
    {
      name: "Precise_Height16.png",
      mimeType: "image/png",
      buffer: Buffer.from(heightPNG(h, 256)),
    },
  ]);
  await p.waitForFunction(
    () => document.querySelector("#pbrList").textContent === "Height",
  );
  await ready();
  const pack = unzipSync(await download(() => p.click("#zip")));
  assert.deepEqual(gray16(pack["Texturer_Height16.png"]), h);
  console.log("16-bit round-trip OK");
  await p.locator("#strip button").nth(2).click();
  for (const kind of ["tif", "exr", "tga"]) {
    await p.selectOption("#fileFormat", kind);
    const file = await download(() => p.click("#otherExport"));
    assert.ok(file.length > 65536);
  }
  const mesh =
    "v 0 0 0\nv 2 0 0\nv 2 1 0\nv 0 1 0\nvt 0 0\nvt 2 0\nvt 2 1\nvt 0 1\nf 1/1 2/2 3/3 4/4";
  await p.setInputFiles(
    "#openFiles",
    ["low", "high"].map((k) => ({
      name: "Floor_" + k + ".obj",
      mimeType: "text/plain",
      buffer: Buffer.from(mesh),
    })),
  );
  await p.waitForFunction(
    () => document.getElementById("highName").textContent === "Floor_high.obj",
  );
  await p.click("#advanced summary");
  await p.check("#aa");
  await p.check("#rayGPU");
  await p.selectOption("#packMode", "orm");
  const tiles = unzipSync(await download(() => p.click("#tilesZip")));
  const stats = JSON.parse(new TextDecoder().decode(tiles["udim.json"]));
  assert.deepEqual(
    stats.tiles.map((t) => [t.id, t.hits]),
    [
      [1001, 262144],
      [1002, 262144],
    ],
  );
  assert.ok(tiles["Floor_low_Normal_GL.1002.png"]);
  console.log("UDIM AA OK");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
