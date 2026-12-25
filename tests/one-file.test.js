// The website's host can see every file a browser asks for. If a tool loaded its own file when it
// was opened, the host's visit records would show which tool a person opened. So the build must
// put every tool in one script. See PRIVACY.md.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

it("builds every tool into one script, so opening a tool asks the host for nothing", async () => {
  const result = await build({ root, logLevel: "silent", build: { write: false, sourcemap: false } });
  const output = [result].flat().flatMap((r) => r.output);
  const scripts = output.filter((f) => f.type === "chunk");
  expect(scripts.map((f) => f.name)).toEqual(["index"]);
  expect(scripts[0].dynamicImports).toEqual([]);

  const tools = readdirSync(new URL("../app/", import.meta.url)).filter((f) => f.endsWith(".jsx"));
  expect(tools.length).toBeGreaterThanOrEqual(20);
  const inside = Object.keys(scripts[0].modules);
  for (const tool of tools) {
    expect(inside.some((id) => id.endsWith(`/app/${tool}`)), tool).toBe(true);
    // No file the browser asks for is named after a tool.
    expect(output.some((f) => f.fileName.includes(tool.replace(/\.jsx$/, ""))), tool).toBe(false);
  }
}, 60000);
