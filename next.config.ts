import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@homebridge/node-pty-prebuilt-multiarch",
    "better-sqlite3",
  ],
  allowedDevOrigins: ["172.17.108.163"],
};

export default nextConfig;
