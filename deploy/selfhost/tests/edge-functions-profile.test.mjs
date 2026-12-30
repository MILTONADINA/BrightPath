// The optional edge runtime profile (docker-compose.yml services functions, functions-loopback, functions-warm)
// stays off by default, has no route out, serves the repository's functions read-only, and uses the vendored
// main router byte for byte. Evidence: docs/evidence/edge-functions-local-runtime-20261127.md.
//   node --test deploy/selfhost/tests/edge-functions-profile.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMPOSE = join(SELFHOST, 'docker-compose.yml');
const RUNTIME_SERVICES = ['functions', 'functions-loopback', 'functions-warm'];

function config(...profiles) {
  const args = ['compose', '-f', COMPOSE, '--env-file', '/dev/null'];
  for (const p of profiles) args.push('--profile', p);
  args.push('config', '--format', 'json');
  const env = { ...process.env };
  for (const name of ['COMPOSE_FILE', 'COMPOSE_PROFILES', 'COMPOSE_ENV_FILES']) delete env[name];
  return JSON.parse(execFileSync('docker', args, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
}

test('the default stack starts no edge runtime service', () => {
  const services = Object.keys(config().services);
  assert.ok(services.includes('api-gw'), 'the reader sees the default services');
  for (const name of RUNTIME_SERVICES) assert.ok(!services.includes(name), `${name} is in the default stack`);
});

test('the functions profile has no route out and no published port', () => {
  const c = config('functions');
  const fn = c.services.functions;
  const sidecar = c.services['functions-loopback'];
  assert.ok(fn && sidecar, 'functions and functions-loopback are in the profile');
  assert.equal(fn.network_mode, 'service:functions-loopback');
  assert.deepEqual(Object.keys(sidecar.networks), ['functions']);
  assert.deepEqual(sidecar.networks.functions.aliases, ['functions']);
  assert.equal(c.networks.functions.internal, true, 'the functions network must be internal');
  assert.ok(Object.keys(c.services['api-gw'].networks).includes('functions'), 'the gateway reaches the runtime');
  for (const s of [fn, sidecar]) assert.equal(s.ports, undefined, 'no host port is published');
});

test('the runtime serves the repository functions read-only behind a loopback SUPABASE_URL', () => {
  const fn = config('functions').services.functions;
  assert.match(fn.image, /^supabase\/edge-runtime:v1\.77\.9@sha256:[0-9a-f]{64}$/);
  const mount = fn.volumes.find((v) => v.target === '/home/deno/functions');
  assert.ok(mount && mount.read_only === true, 'supabase/functions is mounted read-only');
  assert.ok(mount.source.endsWith(join('supabase', 'functions')), mount.source);
  const main = fn.volumes.find((v) => v.target === '/home/deno/main');
  assert.ok(main && main.read_only === true, 'the main router is mounted read-only');
  assert.equal(fn.environment.SUPABASE_URL, 'http://127.0.0.1:8000');
  assert.ok(fn.command.includes('/home/deno/main'), 'main service path');
});

test('every profile image is pinned by digest', () => {
  const c = config('functions', 'functions-warm');
  for (const name of RUNTIME_SERVICES) {
    assert.match(c.services[name].image, /@sha256:[0-9a-f]{64}$/, `${name} image is not pinned by digest`);
  }
});

test('the cache-warm service gets no secret and no SUPABASE_URL', () => {
  const warm = config('functions-warm').services['functions-warm'];
  assert.deepEqual(Object.keys(warm.environment ?? {}), ['VERIFY_JWT']);
  assert.deepEqual(Object.keys(warm.networks), ['app']);
});

test('the vendored main router matches VENDORED.md', () => {
  const vendored = readFileSync(join(SELFHOST, 'volumes', 'VENDORED.md'), 'utf8');
  for (const file of ['volumes/functions/main/index.ts', 'volumes/functions/main/memory-pressure.ts']) {
    const row = vendored.match(new RegExp(`^\\| ${file.replace(/[.]/g, '\\.')} \\| ([0-9a-f]{64}) \\|$`, 'm'));
    assert.ok(row, `${file} is listed in VENDORED.md`);
    const digest = createHash('sha256').update(readFileSync(join(SELFHOST, file))).digest('hex');
    assert.equal(digest, row[1], `${file} differs from its VENDORED.md checksum`);
  }
});
