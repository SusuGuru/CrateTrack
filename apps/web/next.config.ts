import type { NextConfig } from 'next';
import path from 'node:path';

const api = process.env.CRATETRACK_API_PORT || '3001';
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
];
const config: NextConfig = {
  ...(process.env.CRATETRACK_GUIDED_DEMO === '1' ? { distDir: '.next-demo' } : {}),
  poweredByHeader: false,
  turbopack: { root: path.join(process.cwd(), '../..') },
  rewrites: async () => [{ source: '/api/v1/:path*', destination: 'http://127.0.0.1:' + api + '/api/v1/:path*' }],
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ],
};
export default config;
