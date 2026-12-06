import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Rumah Jahit Siju",
    short_name: "Jahit Siju",
    start_url: "/",
    display: "standalone",
    background_color: "#FCF3EC",
    theme_color: "#FCF3EC",
    icons: [
      { src: "/icons/shortcut-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/shortcut-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
