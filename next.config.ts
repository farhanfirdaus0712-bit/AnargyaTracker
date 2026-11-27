import type { NextConfig } from "next";

// cacheComponents sengaja tidak diaktifkan: semua halaman butuh login dan data
// realtime, jadi tidak ada bagian yang bisa diprerender sebagai shell statis.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
