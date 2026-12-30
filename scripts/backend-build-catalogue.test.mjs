/**
 * PREFLIGHT G2.2 (INV-AUTHZ-028): the production build itself rejects a
 * missing, duplicate or orphan operation and emits the hashed catalogue.
 *
 * backend/scripts/verify-build-catalogue.js runs inside `npm run build`. These
 * tests drive it with real Nest decorators over fixture backends (each defect
 * fails alone, a release-restricted absence does not), then measure the real
 * built artifact against the committed backend/operation-catalogue.json.
 *
 * The real-artifact test needs a build: `cd backend && npm run build`.
 */
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BACKEND = resolve(ROOT, 'backend');
const require = createRequire(join(BACKEND, 'package.json'));
const { verifyBuildCatalogue, digestOperations } = require('./scripts/verify-build-catalogue.js');
require('reflect-metadata');
const { Controller, Get, Post } = require('@nestjs/common');

function controller(name, prefix, routes) {
  const Class = { [name]: class {} }[name];
  for (const [verb, path, method] of routes) {
    Class.prototype[method] = function handler() {
      return method;
    };
    const decorate = verb === 'GET' ? Get : Post;
    decorate(path)(Class.prototype, method, Object.getOwnPropertyDescriptor(Class.prototype, method));
  }
  Controller(prefix)(Class);
  return Class;
}

const Health = controller('HealthController', 'health', [['GET', '', 'live']]);
const Jobs = controller('JobsController', 'internal/jobs', [['GET', 'drain', 'drain']]);
// Compiled into the artifact but left unregistered by the build environment.
const Withheld = controller('WithheldController', 'departments', [['GET', '', 'list']]);

function http(id) {
  const [method, path] = id.slice('backend:'.length).split(' ');
  return { id, surface: 'backend-http', method, path };
}

const BASE_OPS = [
  http('backend:GET /api/v1/departments'),
  http('backend:GET /api/v1/health'),
  http('backend:GET /api/v1/internal/jobs/drain'),
  { id: 'edge:notify', surface: 'edge-function', method: 'ANY', path: '/functions/v1/notify' },
  { id: 'job:GET /api/v1/internal/jobs/drain', surface: 'scheduled-job', method: 'GET', path: '/api/v1/internal/jobs/drain' },
];

function sorted(ops) {
  return [...ops].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function catalogueOf(ops, overrides = {}) {
  return {
    schema: 'brightpath.operation-catalogue.v1',
    digest: digestOperations(ops),
    count: ops.length,
    unclassified_count: 0,
    operations: ops,
    ...overrides,
  };
}

/** A backend/ directory holding only a catalogue and an empty dist/. */
function fixture(catalogue) {
  const backendRoot = mkdtempSync(join(tmpdir(), 'brightpath-build-catalogue-'));
  mkdirSync(join(backendRoot, 'dist'));
  writeFileSync(join(backendRoot, 'operation-catalogue.json'), `${JSON.stringify(catalogue, null, 2)}\n`);
  return backendRoot;
}

function run(catalogue, { registered = [Health, Jobs], compiled = [Withheld] } = {}) {
  const backendRoot = fixture(catalogue);
  return verifyBuildCatalogue({
    backendRoot,
    loadArtifact: async () => ({ controllers: registered }),
    loadCompiled: () => compiled,
  }).then((result) => ({ ...result, backendRoot }));
}

test('G2.2 a catalogue equal to the built routes passes and the build writes its hashed receipt', async () => {
  const catalogue = catalogueOf(sorted(BASE_OPS));
  const result = await run(catalogue);
  assert.deepEqual(result.errors, []);
  const receipt = JSON.parse(readFileSync(join(result.backendRoot, 'dist/operation-catalogue.build.json'), 'utf8'));
  assert.equal(receipt.catalogue_digest, catalogue.digest);
  assert.match(receipt.catalogue_sha256, /^sha256:[0-9a-f]{64}$/);
  assert.equal(receipt.built_route_count, 2);
  // A compiled controller the environment leaves unregistered is a
  // release-restricted absence: recorded, not failed.
  assert.deepEqual(receipt.withheld_by_runtime, ['backend:GET /api/v1/departments']);
});

test('G2.2 missing: a built route absent from the catalogue fails the build and writes no receipt', async () => {
  const ops = sorted(BASE_OPS.filter((op) => op.id !== 'backend:GET /api/v1/health'));
  const result = await run(catalogueOf(ops));
  assert.equal(result.ok, false);
  assert.deepEqual(result.errors, [
    'missing: built route backend:GET /api/v1/health (HealthController.live) is not in the catalogue',
  ]);
  assert.equal(existsSync(join(result.backendRoot, 'dist/operation-catalogue.build.json')), false);
});

test('G2.2 orphan: a catalogued operation with no compiled handler fails the build', async () => {
  const ops = sorted([...BASE_OPS, http('backend:POST /api/v1/health/removed')]);
  const result = await run(catalogueOf(ops));
  assert.equal(result.ok, false);
  assert.equal(existsSync(join(result.backendRoot, 'dist/operation-catalogue.build.json')), false);
  assert.deepEqual(result.errors, [
    'orphan: catalogue operation backend:POST /api/v1/health/removed has no handler in the built artifact',
  ]);
});

test('G2.2 orphan: a scheduled job whose GET route is not served fails the build', async () => {
  const ops = sorted([
    ...BASE_OPS,
    { id: 'job:GET /api/v1/internal/cron/gone', surface: 'scheduled-job', method: 'GET', path: '/api/v1/internal/cron/gone' },
  ]);
  const result = await run(catalogueOf(ops));
  assert.deepEqual(result.errors, ['orphan: scheduled job job:GET /api/v1/internal/cron/gone has no built GET route']);
});

test('G2.2 duplicate: a repeated catalogue id fails the build', async () => {
  const ops = sorted([...BASE_OPS, http('backend:GET /api/v1/health')]);
  const result = await run(catalogueOf(ops));
  assert.deepEqual(result.errors, ['duplicate catalogue operation id: backend:GET /api/v1/health']);
});

test('G2.2 duplicate: two built handlers bound to one method and path fail the build', async () => {
  const Shadow = controller('ShadowHealthController', 'health', [['GET', '', 'shadow']]);
  const result = await run(catalogueOf(sorted(BASE_OPS)), { registered: [Health, Jobs, Shadow] });
  assert.equal(result.ok, false);
  assert.equal(existsSync(join(result.backendRoot, 'dist/operation-catalogue.build.json')), false);
  assert.deepEqual(result.errors, [
    'duplicate built binding backend:GET /api/v1/health (HealthController.live, ShadowHealthController.shadow)',
  ]);
});

test('G2.2 a catalogue whose digest is not the content address of its operations fails the build', async () => {
  const ops = sorted(BASE_OPS);
  const forged = { ...catalogueOf(ops), digest: `sha256:${'0'.repeat(64)}` };
  const result = await run(forged);
  assert.deepEqual(result.errors, [
    `catalogue digest sha256:${'0'.repeat(64)} is not the content address ${digestOperations(ops)}`,
  ]);
});

test('G2.2 removing a route from the built artifact fails without a receipt', async () => {
  const removed = await run(catalogueOf(sorted(BASE_OPS)), { registered: [Jobs] });
  assert.equal(removed.ok, false);
  assert.deepEqual(removed.errors, ['orphan: catalogue operation backend:GET /api/v1/health has no handler in the built artifact']);
  assert.equal(existsSync(join(removed.backendRoot, 'dist/operation-catalogue.build.json')), false);
});

/** A registered controller holding a legacy family door stripped outside the build. */
function legacyDoorController(keepBinding) {
  const Legacy = controller('LegacyDoorController', 'security', [['GET', 'stats', 'stats']]);
  const handler = Legacy.prototype.stats;
  if (keepBinding) {
    // What FamilyRouteInBuild (common/department-family-release.helper.ts) keeps.
    Reflect.defineMetadata(
      'brightpath:family-withheld-route',
      { path: Reflect.getMetadata('path', handler), method: Reflect.getMetadata('method', handler) },
      handler,
    );
  }
  Reflect.deleteMetadata('path', handler);
  Reflect.deleteMetadata('method', handler);
  return Legacy;
}

test('G2.2 a legacy family door stripped by FamilyRouteInBuild is withheld, not orphaned', async () => {
  const ops = sorted([...BASE_OPS, http('backend:GET /api/v1/security/stats')]);
  const result = await run(catalogueOf(ops), { registered: [Health, Jobs, legacyDoorController(true)] });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.receipt.withheld_by_runtime, [
    'backend:GET /api/v1/departments',
    'backend:GET /api/v1/security/stats',
  ]);
  assert.equal(result.receipt.built_route_count, 2);
});

test('G2.2 orphan: a handler stripped of its route with no withheld binding still fails the build', async () => {
  const ops = sorted([...BASE_OPS, http('backend:GET /api/v1/security/stats')]);
  const result = await run(catalogueOf(ops), { registered: [Health, Jobs, legacyDoorController(false)] });
  assert.deepEqual(result.errors, [
    'orphan: catalogue operation backend:GET /api/v1/security/stats has no handler in the built artifact',
  ]);
});

test('G2.2 the production build command runs the catalogue check after the artifact check', () => {
  const backendPackage = JSON.parse(readFileSync(join(BACKEND, 'package.json'), 'utf8'));
  assert.match(
    backendPackage.scripts.build,
    / && node scripts\/verify-build-artifact\.js && node scripts\/verify-build-catalogue\.js$/,
  );
  // The self-hosted image builds with backend/ as its whole context and runs
  // `npm run build`; the check may read nothing outside backend/.
  const source = readFileSync(join(BACKEND, 'scripts/verify-build-catalogue.js'), 'utf8');
  assert.doesNotMatch(source, /['"`]\.\.\/\.\.|join\([^)]*['"]\.\.['"]/);
  assert.doesNotMatch(source, /process\.env/);
});

test('G2.2 the committed catalogue matches the real built artifact', async () => {
  const entry = join(BACKEND, 'dist/release-artifact/release-artifact.entry.js');
  assert.ok(existsSync(entry), `the backend is not built: ${entry} (run \`npm run build\` in backend/)`);
  const result = await verifyBuildCatalogue({ backendRoot: BACKEND, writeReceipt: false });
  assert.deepEqual(result.errors, []);
  const committed = JSON.parse(readFileSync(join(BACKEND, 'operation-catalogue.json'), 'utf8'));
  assert.equal(result.receipt.catalogue_digest, committed.digest);
  assert.ok(result.receipt.built_route_count > 1000, `saw ${result.receipt.built_route_count} built routes`);
});
