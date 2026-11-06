#!/usr/bin/env node
// Copies the Cloudflare Pages routing files (apps/portal/cloudflare/_headers and
// _redirects) into the portal build output. They live outside apps/portal/public
// because INV-SEC-047 bans any `/api` path reference under public/, and the CSP
// hosts contain one. Run after `vite build`; fails if the build output is missing.
import { copyFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const portalRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/portal');
const outDir = resolve(portalRoot, 'dist');
const FILES = ['_headers', '_redirects'];

await stat(outDir);
for (const file of FILES) {
  await copyFile(resolve(portalRoot, 'cloudflare', file), resolve(outDir, file));
  console.log(`copied apps/portal/cloudflare/${file} -> apps/portal/dist/${file}`);
}
