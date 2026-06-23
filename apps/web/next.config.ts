import type { NextConfig } from 'next';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readRootEnvValue(name: string): string | undefined {
  const envPath = resolve(process.cwd(), '../../.env');
  if (!existsSync(envPath)) return undefined;

  const line = readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((entry) => entry.startsWith(`${name}=`));

  return line?.slice(name.length + 1).trim() || undefined;
}

function getApiOrigin(): string {
  const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? readRootEnvValue('NEXT_PUBLIC_API_BASE_URL');
  if (!apiBaseUrl) {
    throw new Error('Configuration error:\nNEXT_PUBLIC_API_BASE_URL: Required');
  }

  const apiUrl = new URL(apiBaseUrl);
  return apiUrl.origin;
}

const apiOrigin = getApiOrigin();

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  connect-src 'self' ${apiOrigin};
`
  .replace(/\s{2,}/g, ' ')
  .trim();

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
