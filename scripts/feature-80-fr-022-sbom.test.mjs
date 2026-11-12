// Feature 80 FR-022 (INV-SEC-068, gate [79]): every deployable surface yields a
// CycloneDX 1.5 SBOM from its committed lockfile by an exact pinned generator;
// missing, wrong-format, empty or lockfile-mismatched SBOMs fail, and the SBOM
// digest must be part of the provenance record (INV-SEC-069).
// Run: node --test scripts/feature-80-fr-022-sbom.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { recordProblem } from './build-provenance.mjs';
import {
  CYCLONEDX_NPM_VERSION,
  evaluateSbom,
  generateAll,
  LOCKFILE_PROPERTY,
  MIN_SURFACES,
  sha256File,
  SURFACES,
  verifySurface,
} from './sbom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sbom(digest, components = [{ name: 'x' }]) {
  return { bomFormat: 'CycloneDX', specVersion: '1.5', components, metadata: { properties: [{ name: LOCKFILE_PROPERTY, value: digest }] } };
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
  const digest = sha256File(path.join(ROOT, SURFACES.backend.lockfile));
  const ok = verifySurface('backend', write(sbom(digest)));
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
