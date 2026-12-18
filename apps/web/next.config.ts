import type { NextConfig } from "next";
const config: NextConfig = {
  transpilePackages: ["@restante/fiber", "@restante/relay"],
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
  experimental: { optimizePackageImports: ["framer-motion"] },
};
export default config;
