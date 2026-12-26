export default function manifest() {
  return {
    name: "Memory Lane",
    short_name: "Memory Lane",
    description: "A private timeline and diary for two.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF1E7",
    theme_color: "#FBF1E7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
