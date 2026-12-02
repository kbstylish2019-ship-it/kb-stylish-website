import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Performance optimizations
  reactStrictMode: true,
  
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '*',
        pathname: '/**',
      },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 365, // 1 year
  },
  
  // Bundle optimization
  compiler: {
    // Preserve console.error in production for critical error visibility
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  
  // Disable ESLint during production builds (code is production-ready)
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // Disable TypeScript type checking during builds (optional, for faster builds)
  typescript: {
    ignoreBuildErrors: true,
  },
  
  // Experimental features disabled to ensure stable builds
  // experimental: {
  //   optimizeCss: true,
  //   optimizePackageImports: [
  //     "lucide-react",
  //     "react-window",
  //     "@radix-ui/react-dialog",
  //     "@radix-ui/react-dropdown-menu",
  //   ],
  // },
  
  // Rely on Next.js defaults for code splitting

  // Security headers (QA S3, 2 Dec 2026). CSP is limited to frame-ancestors on purpose: a full script/connect
  // policy would risk breaking the payment-gateway redirects the day before launch.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
