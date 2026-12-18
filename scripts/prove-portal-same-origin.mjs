#!/usr/bin/env node
// Local A2 rehearsal only: a fresh Caddy, the real built portal, read-only GETs
// to an already running self-host backend. Never starts/resets shared Supabase.
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runPortalProductionBuild } from './portal-production-build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
assert.equal(
  args.length,
  2,
  'Usage: node scripts/prove-portal-same-origin.mjs --network LOCAL_SELFHOST_APP_NETWORK'
);
assert.equal(args[0], '--network');
assert.match(
  args[1],
  /^bp-[a-z0-9-]+_app$/,
  'Only an existing local self-host app network is permitted'
);
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  NODE_ENV: 'production',
  VITE_ENV: 'production',
  VITE_ENABLE_PWA: 'false',
};
const run = (command, values, cwd = root) => {
  const result = spawnSync(command, values, { cwd, env, encoding: 'utf8', timeout: 120000 });
  assert.equal(
    result.status,
    0,
    `${command} failed: ${result.stderr || result.error || result.stdout}`
  );
  return result.stdout.trim();
};
run('docker', ['network', 'inspect', args[1], '--format', '{{.Name}}']);
const scratchRoot = join(root, 'apps/portal/.vercel');
mkdirSync(scratchRoot, { recursive: true });
const scratch = mkdtempSync(join(scratchRoot, 'same-origin-proof-'));
try {
const portal = join(scratch, 'portal');
mkdirSync(portal);
const files = run('git', ['ls-files', '-z', '--', 'apps/portal']).split('\0').filter(Boolean);
for (const file of files) {
  const relative = file.slice('apps/portal/'.length);
  if (relative.split('/').some((part) => part.startsWith('.env') || part === '.vercel')) continue;
  const target = join(portal, relative);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(join(root, file), target);
}
symlinkSync(join(root, 'apps/portal/node_modules'), join(portal, 'node_modules'), 'dir');
console.log(
  'INFO: isolated portal inputs copied without environment files; no shared backend configuration is read.'
);
const build = await runPortalProductionBuild({ cwd: portal, env });
assert.equal(build.status, 0, 'Portal production build must succeed before serving it');
console.log('PASS: isolated portal production build completed without dotenv inputs.');
const image = readFileSync(join(root, 'deploy/selfhost/docker-compose.yml'), 'utf8').match(
  /image: (caddy:[^\s]+)/
)?.[1];
assert.ok(image, 'Use the Caddy image pinned by the self-host compose');
const project = `bp-a2-${process.pid}`;
const service = `a2-edge-${process.pid}`;
const composeFile = join(scratch, 'compose.json');
writeFileSync(
  composeFile,
  JSON.stringify({
    services: {
      [service]: {
        image,
        command: ['caddy', 'run', '--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile'],
        ports: ['127.0.0.1::8080'],
        volumes: [
          `${join(root, 'deploy/selfhost/Caddyfile')}:/etc/caddy/Caddyfile:ro`,
          `${join(portal, 'dist')}:/srv/portal:ro`,
        ],
        networks: ['app'],
        security_opt: ['no-new-privileges:true'],
        mem_limit: '128m',
      },
    },
    networks: { app: { external: true, name: args[1] } },
  })
);
const compose = (...values) =>
  run('docker', ['compose', '--project-name', project, '--file', composeFile, ...values], scratch);
try {
  compose('up', '--detach', '--pull', 'never', '--wait', '--wait-timeout', '30');
  const address = compose('port', service, '8080');
  assert.match(address, /^127\.0\.0\.1:\d+$/);
  const origin = `http://${address}`;
  const response = await fetch(`${origin}/api/v1/health`, {
    signal: AbortSignal.timeout(15000),
    redirect: 'manual',
  });
  assert.equal(response.status, 200, 'Real backend health must be 200 through Caddy');
  assert.match(response.headers.get('content-type'), /application\/json/);
  const health = await response.json();
  assert.ok(health && typeof health === 'object');
  console.log(
    'PASS: built portal origin /api/v1/health reached the existing local NestJS backend (200 JSON).'
  );
  const index = readFileSync(join(portal, 'dist/index.html'), 'utf8');
  const deep = await fetch(`${origin}/portal/settings`, { signal: AbortSignal.timeout(15000) });
  assert.equal(deep.status, 200);
  assert.equal(await deep.text(), index);
  const asset = index.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(asset, 'Built index must reference a hashed JavaScript entry');
  const js = await fetch(`${origin}${asset}`, { signal: AbortSignal.timeout(15000) });
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.match(js.headers.get('cache-control'), /immutable/);
  console.log(
    'PASS: Caddy served the actual built SPA deep link and immutable JavaScript, not HTML for assets.'
  );
  const missing = await fetch(`${origin}/api/v1/a2-nonexistent-read-only-probe`, {
    signal: AbortSignal.timeout(15000),
    redirect: 'manual',
  });
  assert.ok(missing.status >= 400, 'Unknown API path must not become SPA 200');
  assert.match(missing.headers.get('content-type'), /application\/json/);
  console.log('PASS: unknown API path stayed a backend JSON refusal, not SPA fallback.');
} finally {
  compose('down', '--timeout', '5');
  console.log('PASS: only the rehearsal-owned Caddy compose project was removed.');
}
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
