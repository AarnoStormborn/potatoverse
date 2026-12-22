import type { NextConfig } from "next";

const config: NextConfig = {
  // Left out of the Next.js bundle so OpenNext can pick the build made for Workers.
  serverExternalPackages: ["@libsql/client", "@modelcontextprotocol/server"],
  // Cloudflare also answers plain http. Send it to https; only on workers.dev, so local runs are
  // unaffected (a custom domain has its own "Always Use HTTPS" setting).
  redirects: async () => [
    {
      source: "/:path*",
      has: [
        { type: "header", key: "x-forwarded-proto", value: "http" },
        { type: "host", value: "(?<host>.+\\.workers\\.dev)" },
      ],
      destination: "https://:host/:path*",
      permanent: true,
    },
  ],
  turbopack: { root: import.meta.dirname },
};

export default config;
