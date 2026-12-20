import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1360, height: 850 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message);
  });
  p.setDefaultTimeout(180000);
  await p.goto(pathToFileURL("Texturer.html").href);
  await p.waitForSelector("#zip:enabled");
  for (const model of [false, true]) {
    if (model) {
      await p.click("#mesh");
      await p.locator("#samples").fill("0");
      await p.locator("#detail").fill("0.6");
    } else {
      await p.selectOption("#size", "4096");
      await p.waitForFunction(() =>
        document.querySelector("#info").textContent.startsWith("Aperçu 1K"),
      );
      assert.equal(await p.isEnabled("#zip"), false);
    }
    const start = Date.now();
    await p.click("#run");
    await p.waitForFunction(
      () =>
        document.querySelector("#zip").disabled === false ||
        document.querySelector("#info.error"),
    );
    console.log(
      model ? "OBJ" : "Photo",
      Date.now() - start,
      await p.innerText("#info"),
    );
    assert.ok(await p.isEnabled("#zip"));
    await p.screenshot({
      path: ".qa/" + (model ? "mesh4k" : "photo4k") + ".png",
    });
    await p.click("#strip button:nth-child(2)");
    await p.click("#native");
    await p.waitForFunction(
      () => document.querySelector("#full").naturalWidth === 4096,
    );
    await p.click("#native");
    const single = p.waitForEvent("download");
    await p.click("#png");
    const normal = readFileSync(await (await single).path());
    assert.equal(normal.readUInt32BE(16), 4096);
    const dl = p.waitForEvent("download");
    await p.click("#zip");
    const pack = unzipSync(readFileSync(await (await dl).path()));
    assert.equal(
      JSON.parse(new TextDecoder().decode(pack["settings.json"])).options.size,
      4096,
    );
    assert.equal(Object.keys(pack).length, model ? 11 : 10);
    for (const [name, bytes] of Object.entries(pack)) {
      if (!name.endsWith(".png")) continue;
      const view = new DataView(bytes.buffer, bytes.byteOffset);
      assert.equal(view.getUint32(16), 4096);
      assert.equal(view.getUint32(20), 4096);
      assert.equal(bytes[24], name.includes("Height") ? 16 : 8);
    }
    console.log("ZIP vérifié", Object.keys(pack).length);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
