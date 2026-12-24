import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = import.meta.dirname;

export default defineConfig({
  root,
  // Relative, so that fonts are found next to the stylesheet.
  base: "./",
  plugins: [react()],
  build: {
    outDir: path.resolve(root, "../../babybuddy/static/babybuddy/ui"),
    emptyOutDir: true,
    // Django adds hashes to the names of static files itself. That needs a
    // single script, because it can not update the imports between scripts.
    rollupOptions: {
      input: path.resolve(root, "src/main.tsx"),
      output: {
        format: "iife",
        entryFileNames: "app.js",
        assetFileNames: (asset) =>
          asset.names.some((name) => name.endsWith(".css"))
            ? "app.css"
            : "fonts/[name][extname]",
      },
    },
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1000,
  },
});
