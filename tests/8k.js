import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1500, height: 960 },
  });
  p.setDefaultTimeout(360000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("crash", () => console.log("crash"));
  await p.goto(pathToFileURL("Texturer.html").href);
  await p.waitForSelector("#zip:enabled");
  await p.selectOption("#size", "8192");
  await p.waitForFunction(() =>
    document.querySelector("#info").textContent.startsWith("Aperçu 1K"),
  );
  const t = Date.now();
  await p.click("#run");
  await p.waitForFunction(
    () =>
      !document.querySelector("#zip").disabled ||
      document.querySelector("#info.error"),
  );
  console.log(await p.innerText("#info"), Date.now() - t);
  const d = p.waitForEvent("download");
  await p.click("#zip");
  const pack = unzipSync(readFileSync(await (await d).path()));
  assert.equal(Object.keys(pack).length, 10);
  for (const [k, v] of Object.entries(pack))
    if (k.endsWith(".png")) {
      const a = new DataView(v.buffer, v.byteOffset);
      assert.equal(a.getUint32(16), 8192);
      assert.equal(a.getUint32(20), 8192);
      assert.equal(v[24], k.includes("Height") ? 16 : 8);
    }
  console.log("8K ZIP OK");
} finally {
  await browser.close();
}
