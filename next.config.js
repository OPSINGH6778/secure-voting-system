/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next.js 15+: serverExternalPackages replaces experimental.serverComponentsExternalPackages
  serverExternalPackages: ['mongoose', 'nodemailer', 'bcryptjs'],

  images: {
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },

  poweredByHeader: false,
};

module.exports = nextConfig;
