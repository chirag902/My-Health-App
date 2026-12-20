// src/app/manifest.ts
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyHealthApp", short_name: "MyHealth", start_url: "/diagnosis", display: "standalone",
    background_color: "#F6F8F7", theme_color: "#F6F8F7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}