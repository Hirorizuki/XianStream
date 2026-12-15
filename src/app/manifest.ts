import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "XianStream - Nonton Donghua Sub Indo",
    short_name: "XianStream",
    description: "Platform streaming donghua subtitle Indonesia gratis dan ringan.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090B",
    theme_color: "#7C3AED",
    orientation: "portrait",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
