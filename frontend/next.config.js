/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server in .next/standalone, used by the Docker image.
  output: 'standalone',
  // The CV is the landing page until a dedicated home page exists. Handled before
  // rendering, so the response always carries a Location header (a redirect() in a
  // prerendered page is cached without one). Temporary, so a real home page can replace it.
  async redirects() {
    return [{ source: '/', destination: '/cv', permanent: false }];
  },
};

module.exports = nextConfig;