/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Design Hills demo: keep the Vercel preview toolbar out of the app, so
  // visitors only see the owners' app itself.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "script-src 'self' 'unsafe-inline' 'unsafe-eval'; frame-src 'none'",
          },
        ],
      },
    ];
  },
  experimental: {
    // Keep prefetched + visited dynamic routes warm in the client
    // router cache for 5 minutes — bottom-tab switches read straight
    // from this cache instead of hitting the server.
    staleTimes: {
      dynamic: 300,
      static: 600,
    },
  },
};

export default nextConfig;
