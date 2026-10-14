/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@siteplan/domain',
    '@siteplan/geometry',
    '@siteplan/cad-import',
    '@siteplan/persistence',
  ],
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
