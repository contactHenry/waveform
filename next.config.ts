import type { NextConfig } from "next";

// WaveForm runs entirely in the browser (audio, rendering and MP4 export are client-side),
// so it ships as a static export that any static host can serve.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
