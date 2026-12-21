
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },

  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },

    resolveAlias: {
      fs: {
        browser: "./empty.js",
      },
      path: {
        browser: "./empty.js",
      },
      crypto: {
        browser: "./empty.js",
      },
    },
  },

  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      crypto: false,
    };

    return config;
  },

  serverExternalPackages: [
    "pdfjs-dist",
    "@napi-rs/canvas",
    "@napi-rs/canvas-win32-x64-msvc",
    "sharp",
  ],
};

export default nextConfig;
