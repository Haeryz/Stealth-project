import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Avoid unstable Segment Explorer wiring issues in local dev on Windows.
    devtoolSegmentExplorer: false,
    // Keep routing behavior simple for this MVP and reduce dev-time cache bugs.
    clientSegmentCache: false,
  },
};

export default nextConfig;
