import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { manifest } from "./src/manifest.ts";

// Served from https://taleemsquare.github.io/learning-app/ (GitHub Pages project site).
const base = process.env.PAGES_BASE ?? "/learning-app/";

export default defineConfig({
  base,
  build: {
    target: "es2022",
    rollupOptions: { input: { index: "index.html", privacy: "privacy.html", about: "about.html" } },
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: false, // written below from src/manifest.ts so tests and PWABuilder checks use the same object
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,ico,woff2,webmanifest,json}"],
        // Every image the app owns is precached so it works fully offline, including the Store tile art.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/privacy\.html$/, /about\.html$/, /\/privacy\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
    {
      name: "write-manifest",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "manifest.webmanifest", source: JSON.stringify(manifest(base), null, 2) });
      },
      configureServer(server) {
        server.middlewares.use(`${base}manifest.webmanifest`, (_req, res) => {
          res.setHeader("Content-Type", "application/manifest+json");
          res.end(JSON.stringify(manifest(base)));
        });
      },
    },
  ],
});
