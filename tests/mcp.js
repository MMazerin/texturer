import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { relief } from "../src/examples.js";
const root = mkdtempSync(join(tmpdir(), "mm-test-"));
writeFileSync(join(root, "low.obj"), relief(1));
const c = new Client({ name: "test", version: "1" });
await c.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["mcp/server.mjs", root],
  }),
);
try {
  async function check(name, args) {
    const r = await c.callTool({ name, arguments: args });
    assert.ok(!r.isError, r.content[0].text);
    const dir = r.content[0].text.split(" · ")[1];
    assert.equal(readFileSync(join(dir, "Texturer_Height16.png"))[24], 16);
    return dir;
  }
  const dir = await check("texture", { size: 256, copiesY: 2 });
  copyFileSync(join(dir, "Texturer_BaseColor.png"), join(root, "test.png"));
  await check("texture", { png: "test.png" });
  await check("project_obj", { low: "low.obj", high: "low.obj" });
  assert.ok(
    (await c.callTool({ name: "texture", arguments: { png: "../test.png" } }))
      .isError,
  );
  console.log("MCP OK");
} finally {
  await c.close();
}
