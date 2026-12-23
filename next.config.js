/** @type {import('next').NextConfig} */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const parsedSupabaseUrl = supabaseUrl ? new URL(supabaseUrl) : null;
if (parsedSupabaseUrl && !["http:", "https:"].includes(parsedSupabaseUrl.protocol)) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL must use http or https");
}
const supabaseOrigin = parsedSupabaseUrl ? parsedSupabaseUrl.origin : "";
const supabaseRealtimeOrigin = parsedSupabaseUrl
  ? `${parsedSupabaseUrl.protocol === "https:" ? "wss:" : "ws:"}//${parsedSupabaseUrl.host}`
  : "";

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  `connect-src 'self' ${supabaseOrigin} ${supabaseRealtimeOrigin} https://*.ingest.sentry.io`,
  "frame-src 'self' https://www.youtube-nocookie.com",
  "media-src 'self' https:",
  "font-src 'self'",
].join("; ");

const nextConfig = {
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    }];
  },
};

module.exports = process.env.NEXT_PUBLIC_SENTRY_DSN
  ? (() => {
      const { withSentryConfig } = require("@sentry/nextjs");
      return withSentryConfig(nextConfig, {
        silent: true,
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
      });
    })()
  : nextConfig;
