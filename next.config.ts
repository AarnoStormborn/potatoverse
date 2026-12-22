import type { NextConfig } from "next";

const config: NextConfig = {
  // Left out of the Next.js bundle so OpenNext can pick the build made for Workers.
  serverExternalPackages: ["@libsql/client", "@modelcontextprotocol/server"],
  turbopack: { root: import.meta.dirname },
};

export default config;
