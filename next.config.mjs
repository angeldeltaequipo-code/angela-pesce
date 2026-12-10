/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { "/**": ["./content/**/*"] },
  images: { remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }] },
};
export default nextConfig;
