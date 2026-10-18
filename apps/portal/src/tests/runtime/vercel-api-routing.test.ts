/**
 * ADR-005 §5 / INV-SEC-028: the same-origin `/api` path must be rewritten to
 * the backend BEFORE the SPA fallback, in the root vercel.json (what Vercel
 * applies to the portal project) and in apps/portal/vercel.json (the fallback
 * if the Root Directory is repointed). Configuration shape only: real Vercel
 * proxying and Set-Cookie preservation are separate, still-open evidence.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BACKEND = 'https://brightpath-backend-delta.vercel.app';

describe.each([
  ['root vercel.json', resolve(process.cwd(), '../../vercel.json')],
  ['apps/portal/vercel.json', resolve(process.cwd(), 'vercel.json')],
])('%s same-origin API routing', (_name, path) => {
  const config = JSON.parse(readFileSync(path, 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
  };

  it('rewrites /api to the canonical HTTPS backend before the SPA fallback', () => {
    const api = config.rewrites.findIndex((rule) => rule.source === '/api/:path*');
    const spa = config.rewrites.findIndex((rule) => rule.destination === '/index.html');
    expect(api).toBe(0);
    expect(spa).toBe(config.rewrites.length - 1);
    expect(config.rewrites[api].destination).toBe(`${BACKEND}/api/:path*`);
    expect(new URL(config.rewrites[api].destination.replace(':path*', 'x')).protocol).toBe('https:');
  });

  it('sends no API path to the SPA document', () => {
    const first = config.rewrites.find((rule) =>
      new RegExp(`^${rule.source.replace(':path*', '.*').replace('(.*)', '.*')}$`).test(
        '/api/v1/auth/web-session/login',
      ),
    );
    expect(first?.destination).toBe(`${BACKEND}/api/:path*`);
  });
});
