import type { NextConfig } from "next";
import { createMDX } from 'fumadocs-mdx/next';
import { remark5eAutolink } from './lib/remark-5e-autolink';

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  async headers(){
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            // Block all framing: "frame-ancestors 'none';"
            // Allow only your own origin: "frame-ancestors 'self';"
            // Allow specific sites: "frame-ancestors 'self' https://example.com;"
            value: "frame-ancestors 'self';",
          },
          {
            key: 'X-Frame-Options',
            // Use DENY to block all iframes, or SAMEORIGIN to allow same-origin iframes
            value: 'SAMEORIGIN',
          },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images:{
    remotePatterns:[
      new URL("https://ao4cowzhmgwkktn4.public.blob.vercel-storage.com/**")
    ]
  }
};

const withMDX = createMDX();

export default withMDX(nextConfig);
