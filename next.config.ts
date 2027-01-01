import type { NextConfig } from "next";

const publicSupabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  process.env.SUPABASE_URL?.trim() ||
  undefined;
const publicSupabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
  undefined;
const publicSupabaseStorageBucket =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET?.trim() ||
  process.env.SUPABASE_STORAGE_BUCKET?.trim() ||
  undefined;

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: 'https',
    hostname: 'img.youtube.com',
    pathname: '/vi/**',
  },
  {
    protocol: 'https',
    hostname: 'yt3.googleusercontent.com',
  },
  {
    protocol: 'https',
    hostname: 'exhlkyjtfoxuzchditwp.supabase.co',
  },
  {
    protocol: 'https',
    hostname: 'images.unsplash.com',
  },
  {
    protocol: 'https',
    hostname: 'nihonlingo.com',
  },
  {
    protocol: 'https',
    hostname: 'nihonlingo.app',
  },
];

if (publicSupabaseUrl) {
  try {
    const hostname = new URL(publicSupabaseUrl).hostname;
    if (hostname && !remotePatterns.some((pattern) => pattern.hostname === hostname)) {
      remotePatterns.push({ protocol: 'https', hostname });
    }
  } catch {
    // Ignore invalid URLs at config load time.
  }
}

const nextEnv: Record<string, string> = {};
if (publicSupabaseUrl) {
  nextEnv.NEXT_PUBLIC_SUPABASE_URL = publicSupabaseUrl;
}
if (publicSupabasePublishableKey) {
  nextEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = publicSupabasePublishableKey;
}
if (publicSupabaseStorageBucket) {
  nextEnv.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET = publicSupabaseStorageBucket;
}

const nextConfig: NextConfig = {
  env: nextEnv,
  images: {
    remotePatterns,
    qualities: [75, 90],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
      allowedOrigins: [
        'localhost:3000',
        '*.app.github.dev',
        'animated-meme-x7v6wv5vqxj3pwx6-3000.app.github.dev',
        'nihonlingo.com',
        'nihonlingo.app',
        'lang.ai.kr',
      ]
    }
  }
};

export default nextConfig;
