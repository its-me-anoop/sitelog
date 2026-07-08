import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Both workspace packages ship TypeScript source (no build step, see
  // ARCHITECTURE.md §2/§10) — transpilePackages lets webpack builds compile
  // them; Turbopack (dev) already transpiles workspace packages automatically.
  transpilePackages: ["@sitelog/core", "@sitelog/firebase-adapter"],
  // Both workspace packages write relative imports with an explicit `.js`
  // extension pointing at `.ts` source files (the standard Node ESM /
  // TypeScript "bundler" moduleResolution convention — see their
  // tsconfig.json `moduleResolution: "bundler"`). Neither webpack nor
  // Turbopack remaps `.js` specifiers to `.ts` files by default; this
  // `extensionAlias` tells both bundlers to try `.ts`/`.tsx` when a `.js`
  // specifier doesn't resolve literally, which is required for the app to
  // build at all with these packages as dependencies.
  experimental: {
    extensionAlias: {
      ".js": [".js", ".ts", ".tsx"],
    },
  },
};

export default nextConfig;
