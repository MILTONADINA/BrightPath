import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { copyFileSync, existsSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync } from './test-temp-root.mjs';
import { fixtureArtifact as createArtifact } from '../backend/scripts/pre-principal-response-fixture.mjs';
import {
  REGISTERED_503_BODY,
  artifactTree,
  canonical,
  digest,
  produceProof,
} from '../backend/scripts/pre-principal-response-proof.mjs';

function fixtureArtifact(options) {
  const fixture = createArtifact(options);
  after(fixture.cleanup);
  return fixture;
}

test('practice response proof removes its root on every outcome and chains cleanup failures', () => {
  const source = readFileSync(new URL('../deploy/selfhost/practice/practice-root-core.cjs', import.meta.url), 'utf8');
  const require = createRequire(import.meta.url);
  for (const outcome of ['success', 'serialization', 'write', 'process', 'parse', 'cleanup', 'serialization-cleanup']) {
    const roots = [];
    const original = new Error(`injected ${outcome}`);
    const cleanup = new Error('injected cleanup failure');
    const filesystem = {
      ...fs,
      mkdtempSync(prefix) {
        const root = fs.mkdtempSync(prefix);
        roots.push(root);
        return root;
      },
      writeFileSync(...args) {
        if (outcome === 'write') throw original;
        return fs.writeFileSync(...args);
      },
      rmSync(...args) {
        if (outcome.includes('cleanup')) throw cleanup;
        return fs.rmSync(...args);
      },
    };
    const context = {
      module: { exports: {} },
      process,
      require(name) {
        if (name === 'node:fs') return filesystem;
        if (name === 'node:child_process') return {
          spawnSync: () => ({ status: outcome === 'process' ? 1 : 0, stderr: 'injected process failure', stdout: outcome === 'parse' ? 'invalid' : '{}' }),
        };
        return require(name);
      },
    };
    const responseProof = runInNewContext(`${source}\nresponseProof;`, context);
    const body = { toJSON() {
      if (outcome.startsWith('serialization')) throw original;
      return {};
    } };
    try {
      if (outcome === 'success') assert.equal(JSON.stringify(responseProof('proof.mjs', '.', body)), '{}');
      else assert.throws(() => responseProof('proof.mjs', '.', body), (error) => {
        if (outcome.includes('cleanup')) {
          assert.match(error.message, /cleanup/i);
          assert.equal(error.cause, outcome.startsWith('serialization') ? original : cleanup);
        } else if (['serialization', 'write'].includes(outcome)) assert.equal(error, original);
        else assert.match(error.message, outcome === 'process' ? /injected process failure/ : /JSON|Unexpected token/);
        return true;
      });
      assert.equal(roots.length, 1);
      assert.equal(existsSync(roots[0]), outcome.includes('cleanup'), outcome);
    } finally {
      for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('suite-owned temp roots are removed after normal and failing test bodies', () => {
  const outer = mkdtempSync(join(tmpdir(), 'bp-temp-cleanup-proof-'));
  for (const failure of [false, true]) {
    const file = join(outer, `cleanup-${failure}.test.mjs`);
    writeFileSync(file, `import test from 'node:test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync, mkdtemp } from ${JSON.stringify(new URL('./test-temp-root.mjs', import.meta.url).href)};
test('owned fixture', async () => {
  for (const create of [mkdtempSync, mkdtemp]) {
    const root = await create(${JSON.stringify(join(outer, 'child-'))});
    writeFileSync(join(root, 'auth.json'), '{"fixture_auth":"nonproduction"}');
    console.log('OWNED_ROOT=' + root);
  }
  ${failure ? "throw new Error('injected body failure');" : ''}
});`);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { encoding: 'utf8', env });
    assert.equal(run.status, failure ? 1 : 0, run.stdout + run.stderr);
    if (failure) assert.match(run.stdout, /injected body failure/);
    const roots = [...run.stdout.matchAll(/OWNED_ROOT=(.+)/g)].map((match) => match[1].trim());
    assert.equal(roots.length, 2, run.stdout);
    for (const root of roots) {
      assert.equal(existsSync(join(root, 'auth.json')), false);
      assert.equal(existsSync(root), false);
    }
  }
});

test('response fixture removes its root and adjacent manifest', () => {
  const fixture = fixtureArtifact();
  try {
    assert.equal(existsSync(fixture.root), true);
    assert.equal(existsSync(fixture.path), true);
    fixture.cleanup();
    assert.equal(existsSync(fixture.root), false);
    assert.equal(existsSync(fixture.path), false);
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
    rmSync(fixture.path, { force: true });
  }
});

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
