import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Builds a small gallery (index.html + src/main.jsx) that loads every
// self-contained tool in app/. The tools themselves stay single-file so they
// can still be pasted into a Claude artifact or any React sandbox unchanged.
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: { outDir: "dist", sourcemap: true },
  test: { include: ["tests/**/*.test.{js,jsx}"], environment: "node" },
});
