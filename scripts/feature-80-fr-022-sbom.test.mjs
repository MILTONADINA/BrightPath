// Feature 80 FR-022 (INV-SEC-068, gate [79]): every deployable surface yields a
// CycloneDX 1.5 SBOM from its committed lockfile by an exact pinned generator;
// missing, wrong-format, empty or lockfile-mismatched SBOMs fail, an SBOM that
// omits a production package of the committed lockfile or lists a package the
// surface cannot reach fails, and the SBOM digest must be part of the
// provenance record (INV-SEC-069).
// Run: node --test scripts/feature-80-fr-022-sbom.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { recordProblem } from './build-provenance.mjs';
import { closureMismatch, npmProductionClosure, pnpmProductionClosure } from './sbom-lockfile-closure.mjs';
import {
  CYCLONEDX_NPM_VERSION,
  evaluateSbom,
  generateAll,
  LOCKFILE_PROPERTY,
  MIN_SURFACES,
  PNPM_SBOM_INTEGRITY,
  PNPM_SBOM_VERSION,
  sha256File,
  surfaceClosure,
  SURFACES,
  verifySurface,
} from './sbom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sbom(digest, components = [{ name: 'x' }]) {
  return { bomFormat: 'CycloneDX', specVersion: '1.5', components, metadata: { properties: [{ name: LOCKFILE_PROPERTY, value: digest }] } };
}

/** CycloneDX components for a set of `name@version` ids. */
function componentsOf(ids) {
  return [...ids].map((id) => {
    const at = id.lastIndexOf('@');
    const name = id.slice(0, at);
    const version = id.slice(at + 1);
    return { type: 'library', name, version, purl: `pkg:npm/${name.replace('@', '%40')}@${version}` };
  });
}

/** A correct SBOM for a real surface: exactly the committed lockfile's required closure. */
function surfaceSbom(name, mutate = (ids) => ids) {
  const lockfile = path.join(ROOT, SURFACES[name].lockfile);
  return sbom(sha256File(lockfile), componentsOf(mutate(new Set(surfaceClosure(name).required))));
}

function write(doc) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'bp80-fr022-')), 'sbom.json');
  writeFileSync(file, JSON.stringify(doc));
  return file;
}

test('FR-022 the generator is pinned to an exact version, never a range', () => {
  assert.match(CYCLONEDX_NPM_VERSION, /^\d+\.\d+\.\d+$/);
});

test('FR-022 backend, portal and marketing each resolve from a committed lockfile', () => {
  assert.deepEqual(Object.keys(SURFACES).sort(), ['backend', 'marketing', 'portal']);
  assert.ok(Object.keys(SURFACES).length >= MIN_SURFACES);
  assert.equal(SURFACES.backend.lockfile, 'backend/package-lock.json');
  assert.equal(SURFACES.portal.lockfile, 'pnpm-lock.yaml');
});

test('FR-022 missing, wrong-format, empty and mismatched SBOMs fail', () => {
  const d = 'a'.repeat(64);
  assert.equal(evaluateSbom(sbom(d), d).pass, true);
  assert.equal(evaluateSbom(null, d).rule, 'SBOM_MISSING');
  assert.equal(evaluateSbom({ ...sbom(d), bomFormat: 'SPDX' }, d).rule, 'SBOM_FORMAT');
  assert.equal(evaluateSbom(sbom(d, []), d).rule, 'SBOM_EMPTY');
  assert.equal(evaluateSbom(sbom('b'.repeat(64)), d).rule, 'SBOM_LOCKFILE_MISMATCH');
});

test('FR-022 verification binds the SBOM to the committed lockfile digest', () => {
  const ok = verifySurface('backend', write(surfaceSbom('backend')));
  assert.equal(ok.ok, true);
  assert.match(ok.digest, /^[0-9a-f]{64}$/);
  const stale = verifySurface('backend', write(sbom('0'.repeat(64))));
  assert.equal(stale.ok, false);
  assert.match(stale.message, /SBOM_LOCKFILE_MISMATCH backend/);
});

test('FR-022 a missing SBOM file and an unknown surface fail', () => {
  assert.match(verifySurface('portal', path.join(tmpdir(), 'bp80-no-such-sbom.json')).message, /SBOM_MISSING portal/);
  assert.throws(() => verifySurface('flutter', 'x.json'), /unknown surface flutter/);
});

test('FR-022 a run that drops surfaces below the floor fails before generating', () => {
  const r = generateAll(mkdtempSync(path.join(tmpdir(), 'bp80-fr022-all-')), ['backend']);
  assert.equal(r.ok, false);
  assert.match(r.messages[0], new RegExp(`floor ${MIN_SURFACES}`));
});

test('FR-022 a provenance record must carry an SBOM digest for every artifact surface', () => {
  assert.equal(recordProblem('main', { portal: 'dist' }, { portal: 'sbom.json' }), null);
  assert.match(recordProblem('main', { portal: 'dist', marketing: '.next' }, { portal: 'sbom.json' }), /SBOM_NOT_RECORDED for marketing/);
  assert.match(recordProblem('dev', {}, {}), /NO_ARTIFACTS/);
  assert.match(recordProblem('feature/x', { portal: 'dist' }, { portal: 'sbom.json' }), /not protected/);
});

test('FR-022 pnpm surfaces use the pinned, integrity-checked pnpm sbom; backend the pinned cyclonedx-npm', () => {
  assert.match(PNPM_SBOM_VERSION, /^\d+\.\d+\.\d+$/);
  assert.match(PNPM_SBOM_INTEGRITY, /^sha512-[A-Za-z0-9+/]{86}==$/);
  assert.equal(SURFACES.backend.generator, 'cyclonedx-npm');
  assert.equal(SURFACES.portal.generator, 'pnpm');
  assert.equal(SURFACES.marketing.generator, 'pnpm');
  assert.equal(SURFACES.portal.importer, 'apps/portal');
  assert.equal(SURFACES.marketing.importer, 'apps/marketing');
});

test('FR-022 an SBOM that omits a production package of the committed lockfile fails', () => {
  for (const name of Object.keys(SURFACES)) {
    assert.equal(verifySurface(name, write(surfaceSbom(name))).ok, true, name);
    const dropped = verifySurface(name, write(surfaceSbom(name, (ids) => new Set([...ids].slice(1)))));
    assert.equal(dropped.ok, false, name);
    assert.match(dropped.message, new RegExp(`SBOM_COMPONENT_MISSING ${name} 1: `));
  }
});

test('FR-022 an SBOM component absent from the surface lockfile fails', () => {
  for (const name of Object.keys(SURFACES)) {
    const invented = verifySurface(name, write(surfaceSbom(name, (ids) => new Set([...ids, 'bp-not-in-any-lockfile@0.0.1']))));
    assert.equal(invented.ok, false, name);
    assert.match(invented.message, new RegExp(`SBOM_COMPONENT_UNKNOWN ${name} 1: bp-not-in-any-lockfile@0.0.1`));
  }
});

const PNPM_FIXTURE = `lockfileVersion: '9.0'

importers:

  .:
    devDependencies:
      tool:
        specifier: 1.0.0
        version: 1.0.0

  apps/web:
    dependencies:
      '@scope/lib':
        specifier: ^2.0.0
        version: 2.0.0(peer-opt@3.0.0)
      shared:
        specifier: workspace:*
        version: link:../../packages/shared
    devDependencies:
      peer-opt:
        specifier: 3.0.0
        version: 3.0.0

  packages/shared:
    dependencies:
      leaf:
        specifier: 1.2.3
        version: 1.2.3

packages:

  '@scope/lib@2.0.0':
    resolution: {integrity: sha512-x}
    peerDependencies:
      peer-opt: '*'
      peer-req: '*'
    peerDependenciesMeta:
      peer-opt:
        optional: true

  leaf@1.2.3:
    resolution: {integrity: sha512-x}

  peer-opt@3.0.0:
    resolution: {integrity: sha512-x}

  peer-req@1.0.0:
    resolution: {integrity: sha512-x}

  tool@1.0.0:
    resolution: {integrity: sha512-x}

snapshots:

  '@scope/lib@2.0.0(peer-opt@3.0.0)':
    dependencies:
      peer-req: 1.0.0
    optionalDependencies:
      peer-opt: 3.0.0

  leaf@1.2.3: {}

  peer-opt@3.0.0: {}

  peer-req@1.0.0: {}

  tool@1.0.0: {}
`;

test('FR-022 closure floor: an empty production closure never certifies an SBOM (gate [35])', () => {
  const empty = { required: new Set(), reachable: new Set() };
  assert.deepEqual(closureMismatch(sbom('d', componentsOf(['leaf@1.2.3'])), empty), {
    rule: 'SBOM_CLOSURE_EMPTY',
    detail: 'the lockfile production closure is empty',
  });
  // An empty closure and an empty document must not read as a match either.
  assert.equal(closureMismatch(sbom('d', []), empty).rule, 'SBOM_CLOSURE_EMPTY');
  // Control: the same document against its real closure still matches.
  const c = pnpmProductionClosure(PNPM_FIXTURE, 'apps/web');
  assert.equal(closureMismatch(sbom('d', componentsOf(c.required)), c), null);
});

test('FR-022 pnpm closure: workspace links, required peers and dev-only optional peers', () => {
  const c = pnpmProductionClosure(PNPM_FIXTURE, 'apps/web');
  assert.deepEqual([...c.required].sort(), ['@scope/lib@2.0.0', 'leaf@1.2.3', 'peer-req@1.0.0']);
  assert.deepEqual([...c.reachable].sort(), ['@scope/lib@2.0.0', 'leaf@1.2.3', 'peer-opt@3.0.0', 'peer-req@1.0.0']);
  assert.equal(closureMismatch(sbom('d', componentsOf(c.required)), c), null);
  assert.equal(closureMismatch(sbom('d', componentsOf(c.reachable)), c), null);
  // A devDependency of any importer is not part of the surface.
  assert.equal(closureMismatch(sbom('d', componentsOf([...c.required, 'tool@1.0.0'])), c).rule, 'SBOM_COMPONENT_UNKNOWN');
});

test('FR-022 a dependency planted in the lockfile without regenerating the SBOM fails', () => {
  const before = pnpmProductionClosure(PNPM_FIXTURE, 'apps/web');
  const doc = sbom('d', componentsOf(before.required));
  const planted = PNPM_FIXTURE.replace(
    '      shared:\n        specifier: workspace:*',
    '      planted:\n        specifier: 9.9.9\n        version: 9.9.9\n      shared:\n        specifier: workspace:*',
  )
    .replace('  tool@1.0.0:\n    resolution', '  planted@9.9.9:\n    resolution: {integrity: sha512-x}\n\n  tool@1.0.0:\n    resolution')
    .replace('  tool@1.0.0: {}', '  planted@9.9.9: {}\n\n  tool@1.0.0: {}');
  assert.notEqual(planted, PNPM_FIXTURE);
  assert.deepEqual(closureMismatch(doc, pnpmProductionClosure(planted, 'apps/web')), { rule: 'SBOM_COMPONENT_MISSING', detail: '1: planted@9.9.9' });

  const npmLock = {
    lockfileVersion: 3,
    packages: {
      '': { dependencies: { a: '^1.0.0' }, devDependencies: { d: '1.0.0' } },
      'node_modules/a': { version: '1.0.0', dependencies: { b: '^2.0.0' } },
      'node_modules/a/node_modules/b': { version: '2.0.0' },
      'node_modules/b': { version: '1.0.0', dev: true },
      'node_modules/d': { version: '1.0.0', dev: true, dependencies: { b: '^1.0.0' } },
    },
  };
  const npmBefore = npmProductionClosure(npmLock);
  assert.deepEqual([...npmBefore.required].sort(), ['a@1.0.0', 'b@2.0.0']);
  const npmDoc = sbom('d', componentsOf(npmBefore.required));
  assert.equal(closureMismatch(npmDoc, npmBefore), null);
  npmLock.packages[''].dependencies.c = '3.0.0';
  npmLock.packages['node_modules/c'] = { version: '3.0.0' };
  assert.deepEqual(closureMismatch(npmDoc, npmProductionClosure(npmLock)), { rule: 'SBOM_COMPONENT_MISSING', detail: '1: c@3.0.0' });
  assert.equal(closureMismatch(sbom('d', componentsOf([...npmBefore.required, 'd@1.0.0'])), npmBefore).rule, 'SBOM_COMPONENT_UNKNOWN');
});
