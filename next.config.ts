
import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  // Low-overhead browser security headers.
  // Avoid a CSP until Firebase, Groq/API, font, and inline-script
  // requirements have been audited.
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=31536000",
            },
          ]
        : []),
    ];

    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },

  experimental: {
    serverActions: {
      allowedOrigins: ["my-health-app-drab.vercel.app"],
    },
  },

  // Keep OCR and PDF processing packages external to the server bundle.
  serverExternalPackages: [
    "tesseract.js",
    "pdfjs-dist",
    "unpdf",
  ],

  // Include Tesseract worker files and language data in the
  // deployed API route so document analysis can find them.
  outputFileTracingIncludes: {
    "/api/analyze-document": [
      "./tessdata/**/*",
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
    ],
  },

  // Prevent the optional Node-only canvas package from being
  // resolved in the browser bundle.
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        canvas: false,
      };
    }

    return config;
  },

  // Allow images hosted by placehold.co.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "placehold.co",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
