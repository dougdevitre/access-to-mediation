// The website's host can see every file a browser asks for. If a tool loaded its own file when it
// was opened, the host's visit records would show which tool a person opened. So the build must
// put every tool in one script, and every page of pages/ in index.html. See PRIVACY.md.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { expect, it } from "vitest";
import { PAGE_IDS, SPANISH_PAGE_IDS } from "../scripts/pages.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

it("builds every tool and page into one page and one script, so opening one asks the host for nothing", async () => {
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

  const html = output.filter((f) => f.fileName.endsWith(".html"));
  expect(html.map((f) => f.fileName)).toEqual(["index.html"]);
  for (const id of PAGE_IDS) expect(html[0].source, id).toContain(`id="${id}" data-page`);
  for (const id of SPANISH_PAGE_IDS) expect(html[0].source, id).toContain(`id="${id}" lang="es" data-page`);
  // index.html, the script and the styles. Nothing else is asked for, whatever a person opens.
  expect(output.map((f) => f.fileName.replace(/^assets\/index-[\w-]+/, "index")).sort()).toEqual(["index.css", "index.html", "index.js"]);
}, 60000);
