import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { railwayProxy } from "../scripts/railway-proxy";
const root = fileURLToPath(new URL(".", import.meta.url));
const railway = railwayProxy(process.env.GREENEDU_PREVIEW_API_TARGET || "https://greenedu.up.railway.app");
export default defineConfig({
  root,
  publicDir: fileURLToPath(new URL("../public", import.meta.url)),
  plugins: [react(), railway.plugin],
  server: { host: "127.0.0.1", port: 5180, strictPort: true, proxy: { "^/api(?:/|\\?|$)": railway.proxy } },
  build: {
    outDir: "../.local/garden-preview-build",
    emptyOutDir: true,
    rollupOptions: {
      input: { studio: `${root}index.html`, canvas: `${root}canvas.html`, proposal: `${root}de-xuat.html` },
    },
  },
});
