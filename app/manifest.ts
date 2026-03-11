import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LifeMaxing",
    short_name: "LifeMax",
    description: "A personal operating system for goals, actions, momentum, and weekly review.",
    start_url: "/",
    display: "standalone",
    background_color: "#050505",
    theme_color: "#050505",
    orientation: "portrait",
    icons: [
      { src: "/icon?size=192", sizes: "192x192", type: "image/png" },
      { src: "/icon?size=512", sizes: "512x512", type: "image/png" },
      { src: "/icon?size=512", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
