/**
 * PREFLIGHT G5.5 (docs/architecture/PREFLIGHT_CHECKLIST.md "Navigation/deep
 * links are current-capability/profile/resource scoped and cannot publish a
 * candidate feature"): server-side and old-client rejection of a REVOKED
 * scope, as HTTP against the BUILT release artifact.
 *
 * Companion of scripts/release-artifact-http-census.test.mjs (read it first):
 * same boot (`backend/dist/serverless.js`, NODE_ENV=production, placeholder
 * environment, 127.0.0.1, empty working directory, no database), but the build
 * allowlist here is the widest typed allowlist MINUS one revoked first-school
 * journey (attendance) closed under its dependents. The release build
 * exclusion (adr007-release-exclusion.helper) must then unmount exactly that
 * scope:
 *  - every revoked operation answers the registered 404
 *    RELEASE.OPERATION.DISABLED, byte-identical to a path no build ever had,
 *    whatever client identity or credential the caller presents (an old
 *    client, a stale bearer, a different method);
 *  - every retained typed operation is still mounted and is NOT that refusal;
 *  - the navigation projection route GET /me/capabilities is not in the
 *    release catalogue, so this artifact refuses it too (what this does and
 *    does not prove is in docs/evidence/preflight-g5-5-projection-revocation-20261203.md).
 *
 * The artifact must already be built: `cd backend && npm run build`.
 */
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BACKEND = resolve(ROOT, 'backend');
const DIST = resolve(BACKEND, 'dist');
const req = createRequire(resolve(BACKEND, 'package.json'));

assert.ok(
  existsSync(resolve(DIST, 'serverless.js')),
  `the release artifact is not built: ${DIST} (run \`npm run build\` in backend/)`
);

/** The revoked scope: the attendance journey's catalogue operations. */
const REVOKED_PREFIX = 'attendance.';
const PROJECTION_BINDING = 'GET /api/v1/me/capabilities';

const PLACEHOLDER_ENV = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://census:***@127.0.0.1:1/census?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'release-census-placeholder',
  SUPABASE_JWT_SECRET: 'release-census-placeholder-secret-32-characters',
  ENCRYPTION_KEY: 'release-census-placeholder-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'release-census-placeholder-cursor-secret-32ch',
  FRONTEND_URL: 'http://localhost:8080',
  // INV-TRUTH-247: the boot refuses without these (scripts/check-openapi-freshness.test.mjs).
  SUPABASE_INTERNAL_URL: 'https://test.supabase.co',
  TRUST_PROXY_HOPS: '1',
  API_PUBLIC_URL: 'https://api.census.example.org',
};
const AMBIENT =
  /^(VERCEL|RELEASE_|BRIGHTPATH_|SUPABASE_|BFF_|SWAGGER_|SENTRY_|REDIS|MEILI|FIREBASE|PORT$)/;

const REQUEST_ID = '0b5e6f51-5a8e-4c43-9d6c-1f0e5c0a0002';
const PARAM_VALUE = '00000000-0000-4000-8000-000000000001';
const NEVER_BUILT = 'GET /api/v1/no-such-route-in-any-build';
const UNAVAILABLE_CODE = 'RELEASE_AUTHORITY_UNAVAILABLE';
const DISABLED_CODE = 'RELEASE.OPERATION.DISABLED';

/** Old-client identity (docs: X-Client-* working labels) and a stale credential. */
const OLD_CLIENT_HEADERS = {
  'x-client-platform': 'web',
  'x-client-channel': 'stable',
  'x-client-build': '1',
  authorization: `Bearer ${['stale', 'revoked', 'session'].join('.')}`,
};

const isRecord = (v) => typeof v === 'object' && v !== null;

function walkModules(start, seen, controllers) {
  let mod = start;
  if (!mod) return;
  if (isRecord(mod) && typeof mod.forwardRef === 'function') mod = mod.forwardRef();
  if (isRecord(mod) && mod.module) {
    (mod.controllers ?? []).forEach((c) => controllers.add(c));
    (mod.imports ?? []).forEach((m) => walkModules(m, seen, controllers));
    mod = mod.module;
  }
  if (seen.has(mod) || (typeof mod !== 'function' && !isRecord(mod))) return;
  seen.add(mod);
  (Reflect.getMetadata('controllers', mod) ?? []).forEach((c) => controllers.add(c));
  (Reflect.getMetadata('imports', mod) ?? []).forEach((m) => walkModules(m, seen, controllers));
}

function compiledBindings() {
  req('reflect-metadata');
  const { AppModule } = req(resolve(DIST, 'app.module.js'));
  const { discoverReleaseControllers } = req(
    resolve(DIST, 'release-catalogue/adr007-release-inventory.helper.js')
  );
  const { handlerBindings } = req(
    resolve(DIST, 'release-catalogue/release-catalogue-binding.helper.js')
  );
  const controllers = new Set();
  walkModules(AppModule, new Set(), controllers);
  const out = new Set();
  for (const d of discoverReleaseControllers(
    [...controllers].filter((c) => typeof c === 'function')
  ))
    for (const handler of d.handlers)
      for (const b of handlerBindings(d.metatype, handler)) out.add(b);
  return out;
}

/** Widest typed allowlist, minus `revoked` ids, closed under dependencies. */
function allowlistWithout(entries, compiled, revoked) {
  const byId = new Map(entries.map((e) => [e.catalogue_operation_id, e]));
  let ids = new Set(
    entries
      .filter((e) => e.operation_class !== 'GENERIC_SYNC' && compiled.has(e.binding) && !revoked(e))
      .map((e) => e.catalogue_operation_id)
  );
  for (;;) {
    const next = new Set(
      [...ids].filter((id) => byId.get(id).dependencies.every((d) => ids.has(d)))
    );
    if (next.size === ids.size) return [...next].sort();
    ids = next;
  }
}

function concretePath(binding) {
  const path = binding.slice(binding.indexOf(' ') + 1);
  return path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, PARAM_VALUE);
}

let server;
let base;
let revokedBindings = [];
let retainedBindings = [];

test.before(async () => {
  for (const key of Object.keys(process.env)) if (AMBIENT.test(key)) delete process.env[key];
  Object.assign(process.env, PLACEHOLDER_ENV);
  process.chdir(mkdtempSync(join(tmpdir(), 'brightpath-release-revocation-')));

  const compiled = compiledBindings();
  const { RELEASE_CATALOGUE_ENTRIES } = req(
    resolve(DIST, 'release-catalogue/release-catalogue.entries.js')
  );
  const isRevoked = (e) => e.catalogue_operation_id.startsWith(REVOKED_PREFIX);
  const allowlist = allowlistWithout(RELEASE_CATALOGUE_ENTRIES, compiled, isRevoked);
  const kept = new Set(allowlist);
  revokedBindings = RELEASE_CATALOGUE_ENTRIES.filter(
    (e) => isRevoked(e) && compiled.has(e.binding)
  ).map((e) => e.binding);
  retainedBindings = RELEASE_CATALOGUE_ENTRIES.filter(
    (e) =>
      e.operation_class === 'BUSINESS_HTTP' &&
      compiled.has(e.binding) &&
      kept.has(e.catalogue_operation_id)
  ).map((e) => e.binding);

  process.env.RELEASE_BUILD_ALLOWLIST_JSON = JSON.stringify(allowlist);
  const handler = req(resolve(DIST, 'serverless.js')).default;
  server = createServer((q, s) => {
    handler(q, s).catch((error) => {
      s.statusCode = 599;
      s.end(`BOOT FAILED: ${error instanceof Error ? error.message : String(error)}`);
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((done) => server?.close(done));
});

async function call(binding, headers = {}, method = null) {
  const verb = method ?? binding.slice(0, binding.indexOf(' '));
  const path = concretePath(binding);
  const hasBody = verb !== 'GET' && verb !== 'HEAD';
  const res = await fetch(`${base}${path}`, {
    method: verb,
    headers: {
      'x-request-id': REQUEST_ID,
      ...(hasBody ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: hasBody ? '{}' : undefined,
  });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { verb, path, status: res.status, body, text };
}

/** Everything except `meta` (which echoes only the caller's own request). */
const refusalBytes = (res) => {
  const { meta, ...rest } = res.body ?? {};
  assert.deepEqual(Object.keys(meta ?? {}).sort(), ['method', 'path', 'timestamp']);
  assert.equal(meta.path, res.path);
  assert.equal(meta.method, res.verb);
  return JSON.stringify(rest);
};

test('G5.5 revocation: the revoked scope and the retained scope are both non-empty and attendance is the revoked one', () => {
  assert.ok(revokedBindings.length >= 5, `revoked=${revokedBindings.length}`);
  assert.ok(retainedBindings.length >= 50, `retained=${retainedBindings.length}`);
  assert.ok(
    revokedBindings.every((b) => b.includes('/attendance/')),
    revokedBindings.join(', ')
  );
  assert.ok(retainedBindings.every((b) => !b.includes('/attendance/')));
});

test('G5.5 revocation: every revoked operation answers the byte-identical 404 RELEASE.OPERATION.DISABLED as a path no build ever had', async () => {
  const never = await call(NEVER_BUILT);
  assert.equal(never.status, 404);
  assert.equal(never.body?.error?.code, DISABLED_CODE);
  const reference = refusalBytes(never);
  const wrong = [];
  for (const binding of revokedBindings) {
    const res = await call(binding);
    if (res.status !== 404 || refusalBytes(res) !== reference)
      wrong.push(`${binding} -> ${res.status} ${res.body?.error?.code}`);
  }
  console.log(
    `G5.5 revoked scope: operations=${revokedBindings.length} refused-404-disabled=${revokedBindings.length - wrong.length}`
  );
  assert.deepEqual(wrong, []);
});

test('G5.5 revocation: an old client (stale build identity, stale bearer, any method) is refused the same on every revoked operation', async () => {
  const never = await call(NEVER_BUILT);
  const reference = refusalBytes(never);
  const wrong = [];
  for (const binding of revokedBindings) {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = await call(binding, OLD_CLIENT_HEADERS, method);
      if (res.status !== 404 || refusalBytes(res) !== reference)
        wrong.push(`${method} ${binding} -> ${res.status} ${res.body?.error?.code}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('G5.5 revocation: every retained first-school operation is still mounted and is not the disabled refusal, for an old client too', async () => {
  const answers = new Map();
  for (const binding of retainedBindings) {
    for (const headers of [{}, OLD_CLIENT_HEADERS]) {
      const res = await call(binding, headers);
      const key = `${res.status} ${res.body?.error?.code ?? '-'}`;
      answers.set(key, (answers.get(key) ?? 0) + 1);
    }
  }
  console.log('G5.5 retained answers:', [...answers].map(([k, n]) => `${k} x${n}`).join(', '));
  // No boot policy is installed: the ADR-007 containment answers first, and a
  // stale client identity changes nothing (no verified client policy: no 426).
  assert.deepEqual([...answers.keys()], [`503 ${UNAVAILABLE_CODE}`]);
});

test('G5.5 revocation: the navigation projection GET /me/capabilities is refused by the release artifact (not catalogued)', async () => {
  const plain = await call(PROJECTION_BINDING);
  const oldClient = await call(PROJECTION_BINDING, OLD_CLIENT_HEADERS);
  const never = await call(NEVER_BUILT);
  assert.equal(plain.status, 404);
  assert.equal(plain.body?.error?.code, DISABLED_CODE);
  assert.equal(oldClient.status, 404);
  assert.equal(JSON.stringify(plain.body?.error), JSON.stringify(never.body?.error));
  assert.equal(JSON.stringify(oldClient.body?.error), JSON.stringify(never.body?.error));
});
