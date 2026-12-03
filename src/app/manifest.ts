import type { MetadataRoute } from "next";

// Lets phones and tablets "Add to Home Screen" and open the app full-screen in landscape.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PS1 Arcade",
    short_name: "PS1 Arcade",
    description: "Play your own PlayStation games on your home network.",
    start_url: "/",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#0b0d12",
    theme_color: "#0b0d12",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
