import { chromium } from "playwright";
import { unzipSync } from "fflate";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { relief } from "../src/examples.js";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 850 },
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 240));
  });
  p.setDefaultTimeout(60000);
  await p.goto(pathToFileURL("Texturer.html").href);
  const ready = async () => {
    await p.waitForSelector("#zip:enabled");
    console.log(await p.innerText("#info"));
  };
  const snap = (name) => p.screenshot({ path: ".qa/" + name + ".png" });
  const download = async (id) => {
    const wait = p.waitForEvent("download");
    await p.click(id);
    return await (await wait).path();
  };
  await ready();
  await snap("photo");
  assert.equal(await p.locator("#strip button").count(), 9);
  assert.equal(await p.isEnabled("#view"), true);
  const file = await download("#png");
  await p.setInputFiles("#input", {
    name: "test.png",
    mimeType: "image/png",
    buffer: readFileSync(file),
  });
  await p.waitForFunction(
    () => document.querySelector("#fileName").textContent === "test.png",
  );
  await ready();
  await p.selectOption("#size", "256");
  await p.selectOption("#format", { index: 1 });
  await ready();
  await p.click("#strip button:nth-child(2)");
  await p.selectOption("#repeat", { index: 1 });
  await snap("normal");
  const pack = unzipSync(readFileSync(await download("#zip")));
  assert.equal(Object.keys(pack).length, 10);
  assert.equal(pack["Texturer_Height16.png"][24], 16);
  await p.setInputFiles("#input", {
    name: "height.png",
    mimeType: "image/png",
    buffer: Buffer.from(pack["Texturer_Height16.png"]),
  });
  await p.waitForFunction(
    () => document.querySelector("#fileName").textContent === "height.png",
  );
  await ready();
  assert.equal(
    new DataView(pack["Texturer_Normal_DX.png"].buffer).getUint32(16),
    256,
  );
  await p.fill("#prefix", "Mur 01");
  await p.selectOption("#packMode", "orm");
  const small = unzipSync(readFileSync(await download("#zip")));
  assert.deepEqual(Object.keys(small).sort(), [
    "Mur_01_BaseColor.png",
    "Mur_01_Normal_DX.png",
    "Mur_01_ORM.png",
    "settings.json",
  ]);
  await p.selectOption("#packMode", "separate");
  assert.equal(
    Object.keys(unzipSync(readFileSync(await download("#zip")))).length,
    7,
  );
  await p.selectOption("#crop", "stretch");
  await ready();
  await p.click("#mesh");
  await ready();
  await snap("mesh");
  for (const [id, n] of [
    ["low", 1],
    ["high", 12],
  ])
    await p.setInputFiles("#" + id, {
      name: id + ".obj",
      mimeType: "text/plain",
      buffer: Buffer.from(relief(n)),
    });
  await p.click("#run");
  await ready();
  assert.match(await p.innerText("#info"), /65536 impacts/);
  await p.locator("#detail").fill("1");
  const cfg = readFileSync(await download("#save"));
  await p.locator("#detail").fill("0");
  await p.setInputFiles("#load", {
    name: "recipe.json",
    mimeType: "application/json",
    buffer: cfg,
  });
  await p.waitForFunction(
    () => document.querySelector("#detail").value === "1",
  );
  await p.click("#run");
  await ready();
  assert.equal(await p.locator("#strip button").count(), 10);
  await p.selectOption("#size", "1024");
  await p.click("#run");
  await p.click("#cancel");
  assert.equal(await p.isEnabled("#zip"), false);
  await p.selectOption("#size", "256");
  await p.click("#run");
  await ready();
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
