import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // ggwave (shared/yanki/wave.ts) Node dalında fs/path ister; tarayıcıda boş modül yeter
    resolveAlias: {
      fs: { browser: "./shared/yanki/node-stub.js" },
      path: { browser: "./shared/yanki/node-stub.js" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // Service worker her zaman taze gelsin
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
