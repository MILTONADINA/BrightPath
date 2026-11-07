#!/usr/bin/env node
// Copies the Cloudflare Pages routing file (apps/portal/cloudflare/_headers) into
// the portal build output. There is deliberately no _redirects: Pages applies it
// even when a static asset matches, so a catch-all rule would replace /assets/*
// with index.html. The SPA fallback is Pages' built-in behaviour when the output
// has no top-level 404.html, which this script refuses (INV-SEC-048). They live outside apps/portal/public
// because INV-SEC-047 bans any `/api` path reference under public/, and the CSP
// hosts contain one. Run after `vite build`; fails if the build output is missing.
import { copyFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const portalRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/portal');
const outDir = resolve(portalRoot, 'dist');
const FILES = ['_headers'];

await stat(outDir);
for (const forbidden of ['404.html', '_redirects']) {
  const found = await stat(resolve(outDir, forbidden)).then(() => true, () => false);
  if (found) {
    console.error(`refusing: apps/portal/dist/${forbidden} would disable or override the Pages SPA fallback (INV-SEC-048)`);
    process.exit(1);
  }
}
for (const file of FILES) {
  await copyFile(resolve(portalRoot, 'cloudflare', file), resolve(outDir, file));
  console.log(`copied apps/portal/cloudflare/${file} -> apps/portal/dist/${file}`);
}
