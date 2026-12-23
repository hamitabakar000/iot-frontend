import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: process.env.DATABASE_URL ? [] : [{ source: "/", destination: "/demo.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
