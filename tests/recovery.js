import { tga, tiff, exr } from "../src/formats.js";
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

  await ready();

  const pixels = Uint8Array.from({ length: 256 * 256 * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : (i % 4) * 75,
  );
  for (const [ext, fn] of Object.entries({ exr, tif: tiff, tga })) {
    await p.setInputFiles("#openFiles", [
      {
        name: "Test." + ext,
        mimeType: "application/octet-stream",
        buffer: Buffer.from(fn(pixels, 256)),
      },
    ]);
    await p.waitForFunction(
      (ext) =>
        document.querySelector("#fileName").textContent === "Test." + ext,
      ext,
    );
    await ready();
  }
  const save = async (val) => {
    const before = await p.getAttribute("#recover", "title");
    await p.locator("#metal").fill(val);
    await ready();
    await p.waitForFunction(
      (before) =>
        document.querySelector("#recover").title !== before &&
        document.querySelector("#recover").title.includes("Shift"),
      before,
    );
  };
  await save("0.3");
  await save("0.6");
  await p.reload();
  await ready();
  await p.click("#recover", { modifiers: ["Shift"] });
  await p.waitForFunction(
    () => document.querySelector("#metal").value === "0.3",
  );
  await ready();
  assert.deepEqual(errors, []);
  console.log("TIFF, EXR, TGA + recovery OK");
} finally {
  await b.close();
}
