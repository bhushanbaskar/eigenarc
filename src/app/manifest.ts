import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EigenArc",
    short_name: "EigenArc",
    description: "Think beyond the code. Daily evidence-based code review challenges.",
    start_url: "/",
    display: "standalone",
    background_color: "#080809",
    theme_color: "#080809",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
