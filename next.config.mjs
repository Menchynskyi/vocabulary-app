const isDev = process.env.NODE_ENV === "development";

// The publishable key is `pk_<env>_<base64 of "<clerk host>$">`.
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
const clerkHost = Buffer.from(clerkKey.split("_")[2] ?? "", "base64")
  .toString("utf8")
  .replace(/\$$/, "");
const clerkOrigin = clerkHost && `https://${clerkHost}`;
const clerkCaptcha = "https://challenges.cloudflare.com";
const clerkTelemetry =
  clerkKey.startsWith("pk_test_") && "https://clerk-telemetry.com";

const directives = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    isDev && "'unsafe-eval'",
    clerkOrigin,
    clerkCaptcha,
  ],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", "https://img.clerk.com"],
  "font-src": ["'self'", "data:"],
  "media-src": ["'self'", "blob:"],
  "connect-src": ["'self'", isDev && "ws:", clerkOrigin, clerkTelemetry],
  "worker-src": ["'self'", "blob:"],
  "frame-src": ["'self'", clerkCaptcha],
  "form-action": ["'self'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "frame-ancestors": ["'none'"],
};

const contentSecurityPolicy = Object.entries(directives)
  .map(([name, sources]) => [name, ...sources.filter(Boolean)].join(" "))
  .join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
