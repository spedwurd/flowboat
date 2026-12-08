// Next.js configuration.
//
// We deliberately do NOT enable `cacheComponents`: every page in Familiar shows one family's private
// data, so nothing should be cached or prerendered across users. Plain dynamic rendering is simpler
// to reason about (and to explain).
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Small privacy/security headers applied to every page.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Don't leak page URLs (or signed photo URLs) to other sites.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Only our own pages may use the microphone; camera/location are never needed.
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
