import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const req = createRequire(resolve(root, 'backend/package.json'));
req('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
const { verifyReleaseBuild } = req(resolve(root, 'backend/src/release-catalogue/adr007-release-build.helper.ts'));
const { RELEASE_CATALOGUE_ENTRIES } = req(resolve(root, 'backend/src/release-catalogue/release-catalogue.entries.ts'));

function fixture() {
  const entry = RELEASE_CATALOGUE_ENTRIES[0];
  return {
    contract: { entries: [entry], allowlist: [entry.catalogue_operation_id], artifactMembers: ['backend'] },
    observed: {
      compiled: [{ binding: entry.binding, artifact_member: 'backend' }],
      router: [entry.binding], discovery: [entry.catalogue_operation_id], published: [entry.catalogue_operation_id],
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
    observed[surface] = [...observed[surface], surface === 'compiled'
      ? { binding: 'job:unreleased', artifact_member: 'backend' } : 'candidate.unreleased.operation'];
    assert.ok(verifyReleaseBuild(contract, observed).some((s) => s.startsWith(`${surface.toUpperCase()}:EXTRA:`)));
    observed[surface] = [];
    assert.ok(verifyReleaseBuild(contract, observed).some((s) => s.startsWith(`${surface.toUpperCase()}:MISSING:`)));
  });
}

test('RELEASE-AUTH-AC-001 release CLI refuses missing observation evidence', () => {
  const result = spawnSync(process.execPath, ['scripts/check-release-catalogue.mjs', '--release-build'], {
    cwd: root, encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /usage: --release-build <artifact-observation.json>/);
});

test('RELEASE-AUTH-AC-001 invalid observation never falls back to report-only inventory', () => {
  const result = spawnSync(process.execPath, ['scripts/check-release-catalogue.mjs', '--release-build',
    'backend/package.json'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /release-catalogue: ERROR/);
});

test('RELEASE-AUTH-AC-001 CLI extracts the loaded artifact instead of trusting supplied compiled observations', () => {
  const directory = mkdtempSync(resolve(root, 'backend/scripts/adr007-release-test-'));
  const artifact = resolve(directory, 'artifact.cjs');
  const observation = resolve(directory, 'observation.json');
  try {
    writeFileSync(artifact, `require('reflect-metadata');
const { Controller, Get } = require('@nestjs/common');
class Probe { health() { return 'ok'; } }
Controller()(Probe);
Get('health')(Probe.prototype, 'health', Object.getOwnPropertyDescriptor(Probe.prototype, 'health'));
exports.controllers = [Probe];
exports.registrations = [];
`);
    const input = fixture();
    input.observed.compiled = [];
    writeFileSync(observation, JSON.stringify({ ...input,
      executable_module: './artifact.cjs', artifact_member: 'backend' }));
    const run = () => spawnSync(process.execPath,
      ['scripts/check-release-catalogue.mjs', '--release-build', observation],
      { cwd: root, encoding: 'utf8' });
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
