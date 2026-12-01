import assert from 'node:assert/strict';
import test from 'node:test';
import { copyFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
