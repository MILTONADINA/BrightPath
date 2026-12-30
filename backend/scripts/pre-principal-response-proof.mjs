import { createHash, createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const KIND = 'brightpath.pre-principal-response-proof.v1';
/**
 * The one registered 503 of ADR-007 AC-006 (`releaseAuthorityUnavailable()` in
 * backend/src/common/guards/release-admission.guard.ts). Every pre-principal
 * refusal, a missing subject-reference key included, answers exactly this.
 */
export const REGISTERED_503_BODY = Object.freeze({
  statusCode: 503,
  error: 'Service Unavailable',
  code: 'RELEASE_AUTHORITY_UNAVAILABLE',
  message: 'This BrightPath release is not authorized to serve product traffic.',
});
export const canonical = (v) =>
  JSON.stringify(v, function (_k, x) {
    return x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]])
        )
      : x;
  });
export const digest = (v) => `sha256:${createHash('sha256').update(v).digest('hex')}`;
/** Exact emitted tree, including non-JS assets and every local dependency. */
export function artifactTree(root) {
  const entries = {};
  function visit(dir, prefix = '') {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const key = `${prefix}${name}`;
      const stat = lstatSync(path);
      if (stat.isDirectory()) visit(path, `${key}/`);
      else if (stat.isFile()) entries[key] = digest(readFileSync(path));
      else throw new Error(`UNMEASURED_ARTIFACT_MEMBER:${key}`);
    }
  }
  visit(root);
  return digest(canonical(entries));
}

/** No provider or database is contacted. Only the emitted response boundary runs. */
export async function produceProof(root, artifact) {
  // A fresh process is essential: Node's ESM/CJS interop caches can outlive
  // require.cache eviction and otherwise prove old code against new bytes.
  const script = `import { probeArtifact } from ${JSON.stringify(import.meta.url)};
import { readFileSync, writeSync } from 'node:fs';
try { writeSync(3, JSON.stringify(await probeArtifact(process.argv[1], JSON.parse(readFileSync(0).toString('utf8'))))); }
catch (error) { console.error(error.message); process.exitCode = 1; }`;
  // The measured result travels on its own descriptor (3). The emitted modules
  // are loaded inside this subprocess and a built backend logs to stdout while
  // it loads, so stdout is diagnostics only: it can neither corrupt the result
  // nor stand in for it.
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script, resolve(root)], {
    input: JSON.stringify(artifact),
    encoding: 'utf8',
    timeout: 30000,
    stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(run.stderr.trim() || 'RESPONSE_PROOF_PROCESS_FAILED');
  const result = run.output[3];
  if (typeof result !== 'string' || result.length === 0)
    throw new Error('RESPONSE_PROOF_RESULT_MISSING');
  return JSON.parse(result);
}

/** Internal worker entry: called only in the producer's isolated subprocess. */
export async function probeArtifact(root, artifact) {
  const backendDigest = artifactTree(root);
  if (
    artifact.members.filter((m) => m.kind === 'backend' && m.digest === backendDigest).length !== 1
  )
    throw new Error('ARTIFACT_BACKEND_DIGEST_MISMATCH');
  const require = createRequire(join(resolve(root), 'probe.cjs'));
  const { BffWebSessionController } = require(
    join(resolve(root), 'auth/bff-web-session.controller.js')
  );
  const { BffSubjectReference } = require(
    join(resolve(root), 'auth/bff-subject-reference.helper.js')
  );
  // TEST-only deterministic key (32 bytes). The reference is derived by the
  // artifact's own BffSubjectReference; the expectation below is computed here.
  const key = Buffer.from('TEST-only-deterministic-response-proof-key'.padEnd(32, '.').slice(0, 32));
  const keyed = () =>
    BffSubjectReference.fromEnv({ BFF_SUBJECT_REFERENCE_KEY: key.toString('base64url') });
  const unkeyed = () => BffSubjectReference.fromEnv({});
  const csrf = 'TEST-csrf';
  const handle = 'TEST-session-in-hand';
  let subject = 'TEST-raw-account-A';
  let configured = keyed();
  let logoutCalls = 0;
  let csrfCalls = 0;
  const runtime = {
    get subjectReference() {
      return configured;
    },
    idleMs: 60000,
    lifecycle: {
      passwordLogin: async () => session(),
      refresh: async (given) => {
        if (given !== handle) throw new Error('WRONG_REFRESH_HANDLE');
        return session();
      },
      logout: async (given) => {
        if (given !== handle) throw new Error('WRONG_LOGOUT_HANDLE');
        logoutCalls++;
      },
    },
    policy: {
      sessionHandle: () => handle,
      sessionCookie: () => 'TEST-cookie',
      clearCookie: () => 'TEST-cleared',
      csrfToken: () => {
        csrfCalls++;
        return csrf;
      },
    },
  };
  const session = () => ({
    handle,
    principal: {
      userId: subject,
      tenant_id: 'TEST-tenant',
      role: 'TEST-role',
      mustChangePassword: true,
    },
    absoluteExpiresAt: new Date('2030-01-01'),
  });
  const response = { set() {}, setHeader() {} };
  const controller = new BffWebSessionController(runtime);
  const invoke = (op) =>
    op === 'login'
      ? controller.login({ email: 'fixture@example.invalid', password: 'TEST-password' }, response)
      : controller.refresh({}, response);
  const references = [];
  for (const op of ['login', 'refresh']) {
    for (const account of ['TEST-raw-account-A', 'TEST-raw-account-A', 'TEST-raw-account-B']) {
      subject = account;
      const answer = await invoke(op);
      const expected = createHmac('sha256', key).update(account).digest('base64url');
      if (
        !answer ||
        canonical(Object.keys(answer).sort()) !== canonical(['csrfToken', 'subjectReference']) ||
        answer.subjectReference !== expected ||
        answer.csrfToken !== csrf
      )
        throw new Error(`PRE_PRINCIPAL_RESPONSE_RULE:${op}`);
      references.push(answer.subjectReference);
    }
    configured = unkeyed();
    let refused = false;
    try {
      await invoke(op);
    } catch (error) {
      // The registered 503 of ADR-007 AC-006, byte for byte: a second body
      // would tell a caller which dependency refused.
      const answer = typeof error?.getResponse === 'function' ? error.getResponse() : null;
      refused =
        error?.getStatus?.() === 503 &&
        answer !== null &&
        canonical(answer) === canonical(REGISTERED_503_BODY) &&
        !canonical(answer).includes(subject);
    }
    if (!refused) throw new Error(`MISSING_SUBJECT_KEY_NOT_REFUSED:${op}`);
    configured = keyed();
  }
  const beforeLogout = csrfCalls;
  const logout = await controller.logout({}, response);
  if (logout !== undefined || logoutCalls !== 1 || csrfCalls !== beforeLogout)
    throw new Error('PRE_PRINCIPAL_RESPONSE_RULE:logout');
  if (references[0] !== references[1] || references[0] === references[2])
    throw new Error('SUBJECT_REFERENCE_NOT_PER_ACCOUNT');
  if (artifactTree(root) !== backendDigest) throw new Error('ARTIFACT_CHANGED_DURING_PROOF');
  const proof = {
    kind: KIND,
    artifact_manifest_digest: digest(canonical(artifact)),
    catalogue_digest: artifact.catalogue_digest,
    backend_digest: backendDigest,
    observations: [
      'login-keyed-opaque-only',
      'refresh-keyed-opaque-only',
      'missing-key-refused',
      'logout-session-in-hand-empty',
    ],
  };
  return { ...proof, evidence_digest: digest(canonical(proof)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [root, artifactPath] = process.argv.slice(2);
    if (!root || !artifactPath)
      throw new Error('USAGE: pre-principal-response-proof.mjs <built-dist> <artifact-body.json>');
    console.log(
      canonical(await produceProof(resolve(root), JSON.parse(readFileSync(artifactPath, 'utf8'))))
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
