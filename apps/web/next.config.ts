import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Security headers (audit finding H2). CSP notes:
// - Next.js injects inline bootstrap scripts, so script-src needs
//   'unsafe-inline' without a nonce pipeline; 'unsafe-eval' is dev-only
//   (React Refresh). Tighten to nonces when a CSP reporting pipeline lands.
// - connect-src allows the Firebase Auth/Firestore REST + WebChannel
//   endpoints the client SDK talks to. Stripe runs entirely server-side
//   (Checkout is a redirect), so no Stripe origins are needed.
// - Fonts are self-hosted via next/font; images are local.
// - HSTS is applied by Vercel's edge; frame-ancestors 'none' + XFO DENY
//   cover clickjacking.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com" +
    (isDev ? " http://localhost:* http://127.0.0.1:* ws://localhost:*" : ""),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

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
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
