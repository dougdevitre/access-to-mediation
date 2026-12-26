import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { insertPages } from "./scripts/pages.mjs";

/** Puts the pages in pages/ into index.html. scripts/pages.mjs says why they are not files of their own. */
function pages() {
  const folder = fileURLToPath(new URL("./pages/", import.meta.url));
  return {
    name: "pages",
    transformIndexHtml: { order: "pre", handler: (html) => insertPages(html) },
    // While you work on a page, show it again each time it is saved.
    configureServer(server) {
      server.watcher.add(folder);
      server.watcher.on("change", (file) => {
        if (file.startsWith(folder)) server.ws.send({ type: "full-reload" });
      });
    },
  };
}

// Builds one page: index.html, the pages in pages/, and src/main.jsx, which loads every
// self-contained tool in app/. The tools themselves stay single-file so they
// can still be pasted into a Claude artifact or any React sandbox unchanged.
export default defineConfig({
  plugins: [pages(), react()],
  base: "./",
  build: { outDir: "dist", sourcemap: true },
  test: { include: ["tests/**/*.test.{js,jsx}"], environment: "node" },
});
