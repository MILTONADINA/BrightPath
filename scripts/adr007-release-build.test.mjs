import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeFileSync, unlinkSync, rmdirSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const req = createRequire(resolve(root, 'backend/package.json'));
req('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
const { verifyReleaseBuild } = req(
  resolve(root, 'backend/src/release-catalogue/adr007-release-build.helper.ts')
);
const { RELEASE_CATALOGUE_ENTRIES } = req(
  resolve(root, 'backend/src/release-catalogue/release-catalogue.entries.ts')
);

function fixture() {
  // Catalogue order is not authority: the compiled probe below is /health,
  // even when a newly catalogued dispatch operation precedes it.
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (candidate) => candidate.catalogue_operation_id === 'meta.health.liveness'
  );
  assert.ok(entry, 'the health probe must remain explicitly catalogued');
  return {
    contract: {
      entries: [entry],
      allowlist: [entry.catalogue_operation_id],
      artifactMembers: ['backend'],
    },
    observed: {
      compiled: [{ binding: entry.binding, artifact_member: 'backend' }],
      router: [entry.binding],
      discovery: [entry.catalogue_operation_id],
      published: [entry.catalogue_operation_id],
    },
  };
}

test('RELEASE-AUTH-AC-001 exact release observations pass without admitting development candidates', () => {
  const { contract, observed } = fixture();
  assert.deepEqual(verifyReleaseBuild(contract, observed), []);
});

for (const surface of ['compiled', 'router', 'discovery', 'published']) {
  test(`RELEASE-AUTH-AC-001 ${surface} rejects an extra candidate and a missing released binding`, () => {
    const { contract, observed } = fixture();
    observed[surface] = [
      ...observed[surface],
      surface === 'compiled'
        ? { binding: 'job:unreleased', artifact_member: 'backend' }
        : 'candidate.unreleased.operation',
    ];
    assert.ok(
      verifyReleaseBuild(contract, observed).some((s) =>
        s.startsWith(`${surface.toUpperCase()}:EXTRA:`)
      )
    );
    observed[surface] = [];
    assert.ok(
      verifyReleaseBuild(contract, observed).some((s) =>
        s.startsWith(`${surface.toUpperCase()}:MISSING:`)
      )
    );
  });
}

test('RELEASE-AUTH-AC-001 release CLI refuses missing observation evidence', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/check-release-catalogue.mjs', '--release-build'],
    {
      cwd: root,
      encoding: 'utf8',
    }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /usage: --release-build <artifact-observation.json>/);
});

test('RELEASE-AUTH-AC-001 invalid observation never falls back to report-only inventory', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/check-release-catalogue.mjs', '--release-build', 'backend/package.json'],
    { cwd: root, encoding: 'utf8' }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /release-catalogue: ERROR/);
});

test('RELEASE-AUTH-AC-001 CLI extracts the loaded artifact instead of trusting supplied compiled observations', () => {
  const directory = mkdtempSync(resolve(root, 'backend/scripts/adr007-release-test-'));
  const artifact = resolve(directory, 'artifact.cjs');
  const observation = resolve(directory, 'observation.json');
  try {
    writeFileSync(
      artifact,
      `require('reflect-metadata');
const { Controller, Get } = require('@nestjs/common');
class Probe { health() { return 'ok'; } }
Controller()(Probe);
Get('health')(Probe.prototype, 'health', Object.getOwnPropertyDescriptor(Probe.prototype, 'health'));
exports.controllers = [Probe];
exports.registrations = [];
`
    );
    const input = fixture();
    input.observed.compiled = [];
    writeFileSync(
      observation,
      JSON.stringify({ ...input, executable_module: './artifact.cjs', artifact_member: 'backend' })
    );
    const run = () =>
      spawnSync(
        process.execPath,
        ['scripts/check-release-catalogue.mjs', '--release-build', observation],
        { cwd: root, encoding: 'utf8' }
      );
    const passing = run();
    assert.equal(passing.status, 0, passing.stderr);
    assert.match(passing.stdout, /release-build: findings=0/);
    writeFileSync(artifact, 'exports.controllers = []; exports.registrations = [];');
    const missing = run();
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /COMPILED:MISSING:GET \/api\/v1\/health/);
  } finally {
    for (const file of [artifact, observation]) unlinkSync(file);
    rmdirSync(directory);
  }
});

// LB-06-F15 wiring: the release build measures a built artifact itself, so a
// registered route set or OpenAPI path set that differs from the release
// allowlist fails the build instead of being merely reported.
const RELEASE_BUILD_ENTRIES = [
  ['meta.health.liveness', 'GET /api/v1/health'],
  ['meta.version.policy', 'GET /api/v1/version'],
];

function releaseArtifactModule(paths) {
  const handlers = paths
    .map((path, index) => {
      const name = `handler${index}`;
      return [
        `Probe.prototype.${name} = function () { return 'ok'; };`,
        `Get('${path}')(Probe.prototype, '${name}', Object.getOwnPropertyDescriptor(Probe.prototype, '${name}'));`,
      ].join('\n');
    })
    .join('\n');
  const published = Object.fromEntries(paths.map((path) => [`/api/v1/${path}`, { get: {} }]));
  return `require('reflect-metadata');
const { Controller, Get } = require('@nestjs/common');
class Probe {}
Controller()(Probe);
${handlers}
exports.controllers = [Probe];
exports.openapi = { openapi: '3.1.0', paths: ${JSON.stringify(published)} };
`;
}

function releaseArtifactFixture(artifactSource, { allowlist = true } = {}) {
  const directory = mkdtempSync(resolve(root, 'backend/scripts/adr007-release-artifact-'));
  const artifact = resolve(directory, 'artifact.cjs');
  const entries = resolve(directory, 'entries.ts');
  const allowlistFile = resolve(directory, 'allowlist.json');
  writeFileSync(artifact, artifactSource);
  writeFileSync(
    entries,
    `export const RELEASE_CATALOGUE_ENTRIES = [\n${RELEASE_BUILD_ENTRIES.map(
      ([id, binding]) => `  { catalogue_operation_id: '${id}', binding: '${binding}' },`
    ).join('\n')}\n];\n`
  );
  writeFileSync(allowlistFile, JSON.stringify(RELEASE_BUILD_ENTRIES.map(([id]) => id)));
  const args = [
    'scripts/check-release-catalogue.mjs',
    '--release-build',
    '--artifact',
    artifact,
    '--entries',
    entries,
  ];
  if (allowlist) args.push('--allowlist-file', allowlistFile);
  const run = () =>
    spawnSync(process.execPath, args, {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, RELEASE_BUILD_ALLOWLIST_JSON: '' },
    });
  const cleanup = () => {
    for (const file of [artifact, entries, allowlistFile]) unlinkSync(file);
    rmdirSync(directory);
  };
  return { run, cleanup };
}

test('RELEASE-AUTH-AC-001 release build passes when the artifact route and OpenAPI sets equal the allowlist', () => {
  const fixture = releaseArtifactFixture(releaseArtifactModule(['health', 'version']));
  try {
    const result = fixture.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /release-build: findings=0 registered_routes=2 openapi_paths=2/);
  } finally {
    fixture.cleanup();
  }
});

test('RELEASE-AUTH-AC-001 release build fails on a registered route the allowlist does not admit', () => {
  const fixture = releaseArtifactFixture(releaseArtifactModule(['health', 'version', 'extra']));
  try {
    const result = fixture.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /release-artifact-observation: ROUTE:EXTRA:GET \/api\/v1\/extra/);
    assert.match(result.stdout, /release-build: findings=2 registered_routes=3 openapi_paths=3/);
  } finally {
    fixture.cleanup();
  }
});

test('RELEASE-AUTH-AC-001 release build fails when an allowlisted route is absent from the artifact', () => {
  const fixture = releaseArtifactFixture(releaseArtifactModule(['health']));
  try {
    const result = fixture.run();
    assert.equal(result.status, 1);
    assert.match(
      result.stderr,
      /release-artifact-observation: ROUTE:MISSING:GET \/api\/v1\/version/
    );
    assert.match(result.stdout, /release-build: findings=2 registered_routes=1 openapi_paths=1/);
  } finally {
    fixture.cleanup();
  }
});

test('RELEASE-AUTH-AC-001 release build refuses an artifact with no explicit allowlist', () => {
  const fixture = releaseArtifactFixture(releaseArtifactModule(['health', 'version']), {
    allowlist: false,
  });
  try {
    const result = fixture.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /release-artifact-observation: ERROR MISSING_RELEASE_ALLOWLIST/);
    assert.match(result.stdout, /release-build: findings=unmeasured/);
  } finally {
    fixture.cleanup();
  }
});
