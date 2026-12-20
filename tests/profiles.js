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
  for (const profile of ["Pixotope", "Redshift"]) {
    await p.selectOption("#target", profile);
    await ready();
    const zip = unzipSync(await download(() => p.click("#zip")));
    const channels =
      profile === "Pixotope"
        ? ["BaseColor", "Normal_DX", "ORM"]
        : ["BaseColor", "Normal_GL", "Roughness", "Metallic"];
    const dir = ".qa/" + profile;
    mkdirSync(dir, { recursive: true });
    for (const channel of channels) {
      const name = Object.keys(zip).find((k) =>
        k.endsWith("_" + channel + ".png"),
      );
      assert.ok(name, Object.keys(zip).join(", "));
      writeFileSync(dir + "/Texturer_" + channel + ".png", zip[name]);
    }
    console.log(profile, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
