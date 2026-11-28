import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  // Cross-origin isolation unlocks SharedArrayBuffer, which the emulator's multi-threaded PS1 core
  // needs. The EmulatorJS CDN already sends `Cross-Origin-Resource-Policy: cross-origin` + CORS,
  // so its scripts and cores still load under `require-corp`.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;
