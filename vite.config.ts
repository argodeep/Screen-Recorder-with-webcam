import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      // Same URL as the old Create React App worker, so returning visitors
      // get upgraded instead of being stuck on the cached old build.
      filename: "service-worker.js",
      // "prompt" never reloads an open page by itself. An automatic reload
      // would throw away a recording in progress.
      registerType: "prompt",
      injectRegister: "script-defer",
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png}"],
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: "Youtube Tutorial Maker",
        short_name: "Tutorial Maker",
        start_url: ".",
        display: "standalone",
        theme_color: "#000000",
        background_color: "#ffffff",
        icons: [
          { src: "logo192.png", sizes: "192x192", type: "image/png" },
          { src: "logo512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
  test: { environment: "jsdom" },
});
