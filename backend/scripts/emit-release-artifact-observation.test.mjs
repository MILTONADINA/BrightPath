import { mkdtempSync } from '../../scripts/test-temp-root.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BACKEND_ROOT,
  buildReleaseObservation,
  parseReleaseAllowlist,
  releaseRoutePath,
} from './emit-release-artifact-observation.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(SCRIPT_DIR, 'emit-release-artifact-observation.mjs');
const req = createRequire(resolve(BACKEND_ROOT, 'package.json'));
req('reflect-metadata');
const { Controller, Get } = req('@nestjs/common');

const ENTRIES = [
  { catalogue_operation_id: 'meta.health.liveness', binding: 'GET /api/v1/health' },
];
const ALLOWLIST = ['meta.health.liveness'];

function probe(...routes) {
  class Probe {}
  Controller()(Probe);
  for (const [method, path] of routes) {
    assert.equal(method, 'GET');
    const name = `read_${path.replace(/\W/g, '_')}`;
    Object.defineProperty(Probe.prototype, name, {
      value: () => 'ok',
      configurable: true,
    });
    Get(path)(
      Probe.prototype,
      name,
      Object.getOwnPropertyDescriptor(Probe.prototype, name),
    );
  }
  return Probe;
}

function openapi(paths) {
  return { openapi: '3.1.0', paths };
}

function observe(controllers, paths = { '/api/v1/health': { get: {} } }) {
  return buildReleaseObservation({
    artifact: { controllers, openapi: openapi(paths) },
    allowlist: ALLOWLIST,
    allowlistSource: 'test',
    entries: ENTRIES,
  });
}

test('an artifact whose routes and OpenAPI paths equal the allowlist is admitted', () => {
  const observation = observe([probe(['GET', 'health'])]);
  assert.deepEqual(observation.findings, []);
  assert.equal(observation.admitted, true);
  assert.deepEqual(observation.registered_routes, ['GET /api/v1/health']);
  assert.deepEqual(observation.openapi_paths, ['GET /api/v1/health']);
});

test('an extra registered route fails the observation', () => {
  const observation = observe([probe(['GET', 'health']), probe(['GET', 'extra'])]);
  assert.deepEqual(observation.findings, ['ROUTE:EXTRA:GET /api/v1/extra']);
  assert.equal(observation.admitted, false);
});

test('a missing registered route fails the observation', () => {
  const observation = observe([probe()]);
  assert.deepEqual(observation.findings, ['ROUTE:MISSING:GET /api/v1/health']);
  assert.equal(observation.admitted, false);
});

test('an extra OpenAPI path fails the observation', () => {
  const observation = observe([probe(['GET', 'health'])], {
    '/api/v1/health': { get: {} },
    '/api/v1/extra': { get: {} },
  });
  assert.deepEqual(observation.findings, ['OPENAPI:EXTRA:GET /api/v1/extra']);
  assert.equal(observation.admitted, false);
});

test('a missing OpenAPI path fails the observation', () => {
  const observation = observe([probe(['GET', 'health'])], {});
  assert.deepEqual(observation.findings, ['OPENAPI:MISSING:GET /api/v1/health']);
  assert.equal(observation.admitted, false);
});

test('an empty or duplicated allowlist is refused instead of widening', () => {
  assert.throws(() => parseReleaseAllowlist('[]'), /INVALID_RELEASE_BUILD_ALLOWLIST/);
  assert.throws(
    () => parseReleaseAllowlist('["meta.health.liveness","meta.health.liveness"]'),
    /DUPLICATE_RELEASE_OPERATION:meta\.health\.liveness/,
  );
});

const ARTIFACT_EQUAL = `module.exports = (() => {
  require('reflect-metadata');
  const { Controller, Get } = require('@nestjs/common');
  class Probe {}
  Controller()(Probe);
  Probe.prototype.health = function () { return 'ok'; };
  Get('health')(Probe.prototype, 'health', Object.getOwnPropertyDescriptor(Probe.prototype, 'health'));
  return {
    controllers: [Probe],
    openapi: { openapi: '3.1.0', paths: { '/api/v1/health': { get: {} } } },
  };
})();
`;
const ARTIFACT_EXTRA = ARTIFACT_EQUAL.replace(
  'return {',
  `Probe.prototype.extra = function () { return 'ok'; };
  Get('extra')(Probe.prototype, 'extra', Object.getOwnPropertyDescriptor(Probe.prototype, 'extra'));
  return {`,
);

test('the CLI emits the observation and exits non-zero on a route difference', () => {
  const directory = mkdtempSync(resolve(SCRIPT_DIR, 'release-observation-'));
  const artifact = resolve(directory, 'artifact.cjs');
  const entries = resolve(directory, 'entries.ts');
  const allowlist = resolve(directory, 'allowlist.json');
  const observation = resolve(directory, 'observation.json');
  try {
    writeFileSync(entries, `export const RELEASE_CATALOGUE_ENTRIES = [
  { catalogue_operation_id: 'meta.health.liveness', binding: 'GET /api/v1/health' },
];
`);
    writeFileSync(allowlist, JSON.stringify(ALLOWLIST));
    writeFileSync(artifact, ARTIFACT_EQUAL);
    const run = () =>
      spawnSync(
        process.execPath,
        [SCRIPT, '--artifact', artifact, '--allowlist-file', allowlist,
          '--entries', entries, '--out', observation],
        { cwd: BACKEND_ROOT, encoding: 'utf8' },
      );

    const passing = run();
    assert.equal(passing.status, 0, passing.stderr);
    assert.match(passing.stdout, /admitted=true/);
    const emitted = JSON.parse(readFileSync(observation, 'utf8'));
    assert.deepEqual(emitted.findings, []);
    assert.deepEqual(emitted.registered_routes, ['GET /api/v1/health']);

    writeFileSync(artifact, ARTIFACT_EXTRA);
    const failing = run();
    assert.equal(failing.status, 1);
    assert.match(failing.stderr, /ROUTE:EXTRA:GET \/api\/v1\/extra/);
    const refused = JSON.parse(readFileSync(observation, 'utf8'));
    assert.equal(refused.admitted, false);
  } finally {
    for (const file of [artifact, entries, allowlist, observation]) {
      if (existsSync(file)) unlinkSync(file);
    }
    rmdirSync(directory);
  }
});

test('LB-06-F15 published OpenAPI parameters are compared in release route identity', () => {
  assert.equal(
    releaseRoutePath('/api/v1/things/{id}/parts/{partId}'),
    '/api/v1/things/:id/parts/:partId',
  );
  class ParameterProbe {
    read() {
      return 'ok';
    }
  }
  Controller()(ParameterProbe);
  Get('things/:id')(
    ParameterProbe.prototype,
    'read',
    Object.getOwnPropertyDescriptor(ParameterProbe.prototype, 'read'),
  );
  const observation = buildReleaseObservation({
    artifact: {
      controllers: [ParameterProbe],
      openapi: { openapi: '3.1.0', paths: { '/api/v1/things/{id}': { get: {} } } },
    },
    allowlist: ['meta.things.read'],
    allowlistSource: 'test',
    entries: [
      {
        catalogue_operation_id: 'meta.things.read',
        binding: 'GET /api/v1/things/:id',
      },
    ],
  });
  assert.deepEqual(observation.findings, []);
  assert.deepEqual(observation.openapi_paths, ['GET /api/v1/things/:id']);
});

test('LB-06-F15 the CLI measures a built artifact module that exports a thenable', () => {
  const directory = mkdtempSync(resolve(SCRIPT_DIR, 'release-observation-'));
  const artifact = resolve(directory, 'artifact.cjs');
  const entries = resolve(directory, 'entries.ts');
  const allowlist = resolve(directory, 'allowlist.json');
  try {
    writeFileSync(
      entries,
      `export const RELEASE_CATALOGUE_ENTRIES = [
  { catalogue_operation_id: 'meta.health.liveness', binding: 'GET /api/v1/health' },
];
`,
    );
    writeFileSync(allowlist, JSON.stringify(ALLOWLIST));
    // The release artifact exports a promise: its OpenAPI document can only be
    // built from a Nest application, so the emitter awaits the module.
    writeFileSync(
      artifact,
      ARTIFACT_EQUAL.replace('module.exports =', 'module.exports = Promise.resolve(').replace(/;\n$/, ');\n'),
    );
    const result = spawnSync(
      process.execPath,
      [SCRIPT, '--artifact', artifact, '--allowlist-file', allowlist, '--entries', entries],
      { cwd: BACKEND_ROOT, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /"admitted": true/);
  } finally {
    for (const file of [artifact, entries, allowlist]) {
      if (existsSync(file)) unlinkSync(file);
    }
    rmdirSync(directory);
  }
});

test('the CLI refuses to run without an explicit allowlist', () => {
  const result = spawnSync(
    process.execPath,
    [SCRIPT, '--artifact', resolve(SCRIPT_DIR, 'emit-release-artifact-observation.mjs')],
    { cwd: BACKEND_ROOT, encoding: 'utf8', env: { ...process.env, RELEASE_BUILD_ALLOWLIST_JSON: '' } },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /MISSING_RELEASE_ALLOWLIST/);
});
