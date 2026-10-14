import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons.svg"],
      manifest: {
        name: "مفقودين الأربعين",
        short_name: "مفقودين",
        description: "نظام إدارة الحالات المفقودة والعثور",
        theme_color: "#0A1420",
        background_color: "#0A1420",
        display: "standalone",
        orientation: "portrait",
        dir: "rtl",
        lang: "ar",
        icons: [
          {
            src: "/karbala-1129-logo.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/karbala-1129-logo.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    allowedHosts: [
      ".ngrok-free.app",
      ".ngrok-free.dev",
      ".ngrok.io",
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