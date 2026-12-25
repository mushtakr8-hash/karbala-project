import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "icons.svg"],
     workbox: {
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
  skipWaiting: true,
  clientsClaim: true,
},
      manifest: {
        name: "مركز المفقودين - الإسكندرية",
        short_name: "المفقودين",
        description: "نظام إدارة وتسجيل الحالات المفقودة والعثور",
        theme_color: "#0A1420",
        background_color: "#0A1420",
        display: "standalone",
        orientation: "portrait",
        dir: "rtl",
        lang: "ar",
        icons: [
          {
            src: "/favicon.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/favicon.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
  server: {
    allowedHosts: [
      "localhost",
      "192.168.3.96",
    ],
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: [
      ".ngrok-free.app",
      ".ngrok-free.dev",
      ".ngrok.io",
    ],
  },
});