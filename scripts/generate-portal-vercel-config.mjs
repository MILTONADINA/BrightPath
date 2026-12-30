#!/usr/bin/env node
// INV-SEC-142 / ADR-005: render before invoking Vercel, not during its build.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BACKEND_ORIGIN_TOKEN = '${BACKEND_ORIGIN}';

export function validateBackendOrigin(raw) {
  const message =
    'BACKEND_ORIGIN must be an HTTPS origin without credentials, path, query or fragment (HTTP loopback is allowed for local proof).';
  if (typeof raw !== 'string' || raw.length === 0)
    throw new Error('BACKEND_ORIGIN is required; configuration was not generated.');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(message);
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    ![url.origin, `${url.origin}/`].includes(raw)
  )
    throw new Error(message);
  return url.origin;
}

export function generatePortalVercelConfig(template, backendOrigin) {
  const origin = validateBackendOrigin(backendOrigin);
  const config = structuredClone(template);
  const api = config.rewrites?.[0];
  if (api?.source !== '/api/(.*)' || api.destination !== `${BACKEND_ORIGIN_TOKEN}/api/$1`) {
    throw new Error(
      'The first rewrite must forward /api/(.*) through BACKEND_ORIGIN with the /api prefix intact.'
    );
  }
  api.destination = `${origin}/api/$1`;
  if (JSON.stringify(config).includes(BACKEND_ORIGIN_TOKEN))
    throw new Error('Unresolved BACKEND_ORIGIN token.');
  return config;
}

export function writePortalVercelConfig(output, backendOrigin) {
  const template = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'));
  const config = generatePortalVercelConfig(template, backendOrigin);
  const target = resolve(output);
  if ([resolve(root, 'vercel.json'), resolve(root, 'apps/portal/vercel.json')].includes(target)) {
    throw new Error('Refusing to overwrite a checked-in configuration template.');
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 4 || process.argv[2] !== '--output') {
      throw new Error('Usage: node scripts/generate-portal-vercel-config.mjs --output PATH');
    }
    writePortalVercelConfig(process.argv[3], process.env.BACKEND_ORIGIN);
    console.log('PASS: generated portal Vercel configuration; API rewrite precedes SPA fallback.');
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
