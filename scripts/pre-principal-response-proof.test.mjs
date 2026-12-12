import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { copyFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtureArtifact } from '../backend/scripts/pre-principal-response-fixture.mjs';
import {
  REGISTERED_503_BODY,
  artifactTree,
  canonical,
  digest,
  produceProof,
} from '../backend/scripts/pre-principal-response-proof.mjs';

test('conforming emitted controller produces deterministic exact-artifact evidence', async () => {
  const { root, artifact } = fixtureArtifact();
  const proof = await produceProof(root, artifact);
  assert.equal(proof.artifact_manifest_digest, digest(canonical(artifact)));
  assert.equal(proof.catalogue_digest, artifact.catalogue_digest);
  assert.deepEqual(proof, await produceProof(root, artifact));
  const { evidence_digest, ...payload } = proof;
  assert.equal(evidence_digest, digest(canonical(payload)));
});

test('an emitted answer carrying userId produces no evidence', async () => {
  const { root, artifact } = fixtureArtifact({ leak: true });
  await assert.rejects(produceProof(root, artifact), /PRE_PRINCIPAL_RESPONSE_RULE:login/);
});

test('a controller that answers without the configured key produces no evidence', async () => {
  const { root, artifact } = fixtureArtifact({ fallbackKey: true });
  await assert.rejects(produceProof(root, artifact), /MISSING_SUBJECT_KEY_NOT_REFUSED:login/);
});

test('the producer refuses another artifact backend digest', async () => {
  const { root, artifact } = fixtureArtifact();
  const other = fixtureArtifact({ leak: true });
  await assert.rejects(produceProof(root, other.artifact), /ARTIFACT_BACKEND_DIGEST_MISMATCH/);
  writeFileSync(join(root, 'changed.json'), '{}');
  await assert.rejects(produceProof(root, artifact), /ARTIFACT_BACKEND_DIGEST_MISMATCH/);
});

test('a rebuilt leaking controller cannot reuse an earlier cached passing controller', async () => {
  const { root, artifact } = fixtureArtifact();
  await produceProof(root, artifact);
  const bad = fixtureArtifact({ leak: true });
  copyFileSync(
    join(bad.root, 'auth/bff-web-session.controller.js'),
    join(root, 'auth/bff-web-session.controller.js')
  );
  artifact.members[0].digest = artifactTree(root);
  await assert.rejects(produceProof(root, artifact), /PRE_PRINCIPAL_RESPONSE_RULE:login/);
});

test('an artifact cannot follow a symlink to unmeasured external bytes', () => {
  const { root } = fixtureArtifact();
  symlinkSync(join(root, 'auth'), join(root, 'external'));
  assert.throws(() => artifactTree(root), /UNMEASURED_ARTIFACT_MEMBER:external/);
});

test('a controller that refuses a missing key with a second 503 body produces no evidence', async () => {
  const { root, artifact } = fixtureArtifact({ secondBody: true });
  await assert.rejects(produceProof(root, artifact), /MISSING_SUBJECT_KEY_NOT_REFUSED:login/);
});

test('the missing-key refusal is exactly the one registered 503 body', async () => {
  const { root, artifact } = fixtureArtifact();
  const proof = await produceProof(root, artifact);
  assert.ok(proof.observations.includes('missing-key-refused'));
  assert.deepEqual(REGISTERED_503_BODY, {
    statusCode: 503,
    error: 'Service Unavailable',
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    message: 'This BrightPath release is not authorized to serve product traffic.',
  });
});

test('an emitted module that logs to stdout while loading cannot corrupt the evidence', async () => {
  const quiet = fixtureArtifact();
  const noisy = fixtureArtifact({
    stdoutNoise:
      '[Nest] 41  - 12/09/2026, 9:00:00 PM     LOG [NestFactory] Starting Nest application...\n',
  });
  const proof = await produceProof(noisy.root, noisy.artifact);
  const { evidence_digest, ...payload } = proof;
  assert.equal(evidence_digest, digest(canonical(payload)));
  assert.equal(proof.backend_digest, artifactTree(noisy.root));
  assert.deepEqual(
    proof.observations,
    (await produceProof(quiet.root, quiet.artifact)).observations
  );
});

test('an emitted module cannot put its own evidence on stdout in place of the measured one', async () => {
  const forged = JSON.stringify({
    kind: 'brightpath.pre-principal-response-proof.v1',
    forged: true,
  });
  const { root, artifact } = fixtureArtifact({ leak: true, stdoutNoise: `${forged}\n` });
  // The leaking controller must still be refused: stdout is not the result channel.
  await assert.rejects(produceProof(root, artifact), /PRE_PRINCIPAL_RESPONSE_RULE:login/);
  const clean = fixtureArtifact({ stdoutNoise: `${forged}\n` });
  const proof = await produceProof(clean.root, clean.artifact);
  assert.equal(proof.forged, undefined);
  assert.equal(proof.backend_digest, artifactTree(clean.root));
});

// Runbook gap P6 at the boundary the release-root generator reads: it runs
// `<script> <built backend> <artifact body json>` and parses that command's
// stdout as the proof (deploy/selfhost/practice/practice-root-core.cjs,
// responseProof). The stand-in below prints what the real built backend prints:
// the framework logger's coloured WARN line, once per missing-key refusal.
const PRODUCER = fileURLToPath(
  new URL('../backend/scripts/pre-principal-response-proof.mjs', import.meta.url)
);
const REFUSAL_WARN =
  '\u001b[33m[Nest] 41  - \u001b[39m12/11/2026, 2:04:13 AM \u001b[33m   WARN\u001b[39m ' +
  '\u001b[38;5;3m[PreprincipalUnavailable] \u001b[39m' +
  '\u001b[33mpreprincipal_unavailable cause=subject_reference_key_missing\u001b[39m\n';
const command = (fixture) =>
  spawnSync(process.execPath, [PRODUCER, fixture.root, fixture.path], {
    encoding: 'utf8',
    timeout: 120_000,
  });

test('the command prints the proof and nothing else when the built backend logs during the probe', async () => {
  const noisy = fixtureArtifact({
    stdoutNoise: '[Nest] 41  - 12/11/2026, 2:04:13 AM     LOG [NestFactory] Starting...\n',
    refusalNoise: REFUSAL_WARN,
  });
  const run = command(noisy);
  assert.equal(run.status, 0, run.stderr);
  // Byte for byte: one canonical JSON document and its newline. A consumer that
  // parses stdout must never have to skip, filter or guess past diagnostics.
  const expected = await produceProof(noisy.root, noisy.artifact);
  assert.equal(run.stdout, `${canonical(expected)}\n`);
  assert.deepEqual(JSON.parse(run.stdout), expected);
  assert.equal(expected.backend_digest, artifactTree(noisy.root));
  assert.ok(expected.observations.includes('missing-key-refused'));
});

test('a refused run of the command leaves stdout empty, so diagnostics can never be read as a proof', () => {
  const forged = JSON.stringify({
    kind: 'brightpath.pre-principal-response-proof.v1',
    forged: true,
  });
  const leaking = fixtureArtifact({
    leak: true,
    stdoutNoise: `${forged}\n`,
    refusalNoise: REFUSAL_WARN,
  });
  const run = command(leaking);
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /PRE_PRINCIPAL_RESPONSE_RULE:login/);
});
