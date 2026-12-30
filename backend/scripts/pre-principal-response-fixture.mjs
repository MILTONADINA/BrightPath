// Synthetic emitted artifact for response-rule tests, NEVER release evidence.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { artifactTree, canonical, digest } from './pre-principal-response-proof.mjs';

export function fixtureArtifact({
  leak = false,
  fallbackKey = false,
  secondBody = false,
  // Text the emitted controller module prints to stdout while it loads, as a real
  // built backend does with its framework logger.
  stdoutNoise = null,
  // Text the emitted subject-reference helper prints to stdout each time it
  // refuses. The real built backend does exactly this through its framework
  // logger: one WARN line per missing-key refusal, so the noise arrives during
  // the probe, after every module has loaded.
  refusalNoise = null,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'bp-response-artifact-'));
  const path = join(root, '..', `${root.split('/').pop()}-artifact.json`);
  // Ownership transfers to the caller, which must call cleanup in its teardown.
  const cleanup = () => {
    rmSync(root, { recursive: true, force: true });
    rmSync(path, { force: true });
  };
  try {
  mkdirSync(join(root, 'auth'));
  // TEST-only stand-ins with the emitted names and shapes of the real pair
  // (BffSubjectReference in auth/bff-subject-reference.helper.js and the controller).
  writeFileSync(
    join(root, 'auth/bff-subject-reference.helper.js'),
    `
const { createHmac } = require('node:crypto');
const unavailable = () => ${refusalNoise === null ? '' : `(process.stdout.write(${JSON.stringify(refusalNoise)}), 0) || `}Object.assign(new Error('registered refusal'), {
  getStatus: () => 503,
  getResponse: () => (${secondBody
    ? "{ message: 'Authentication is unavailable', error: 'Service Unavailable', statusCode: 503 }"
    : "{ statusCode: 503, error: 'Service Unavailable', code: 'RELEASE_AUTHORITY_UNAVAILABLE', message: 'This BrightPath release is not authorized to serve product traffic.' }"}),
});
class BffSubjectReference {
  constructor(key) { this.key = key; }
  static fromEnv(env) {
    const raw = env.BFF_SUBJECT_REFERENCE_KEY;
    const key = raw === undefined ? null : Buffer.from(raw, 'base64url');
    return new BffSubjectReference(key && key.length >= 32 ? key : null);
  }
  assertConfigured() { if (!this.key) throw unavailable(); }
  of(id) { this.assertConfigured(); return createHmac('sha256', this.key).update(id, 'utf8').digest('base64url'); }
}
exports.BffSubjectReference = BffSubjectReference;
`
  );
  writeFileSync(
    join(root, 'auth/bff-web-session.controller.js'),
    `
${stdoutNoise === null ? '' : `process.stdout.write(${JSON.stringify(stdoutNoise)});`}
class BffWebSessionController {
  constructor(runtime) { this.runtime = runtime; }
  project(session) {
    ${fallbackKey
      ? "const subjectReference = this.runtime.subjectReference.key ? this.runtime.subjectReference.of(session.principal.userId) : require('node:crypto').createHmac('sha256', 'generated-at-boot').update(session.principal.userId).digest('base64url');"
      : 'const subjectReference = this.runtime.subjectReference.of(session.principal.userId);'}
    return { ${leak ? 'userId: session.principal.userId,' : ''}
      subjectReference, csrfToken: this.runtime.policy.csrfToken(session.handle) };
  }
  async login(dto) { ${fallbackKey ? '' : 'this.runtime.subjectReference.assertConfigured();'} return this.project(await this.runtime.lifecycle.passwordLogin(dto.email, dto.password)); }
  async refresh(req) { ${fallbackKey ? '' : 'this.runtime.subjectReference.assertConfigured();'} return this.project(await this.runtime.lifecycle.refresh(this.runtime.policy.sessionHandle(req))); }
  async logout(req, res) { await this.runtime.lifecycle.logout(this.runtime.policy.sessionHandle(req)); res.setHeader('Set-Cookie', this.runtime.policy.clearCookie()); }
}
exports.BffWebSessionController = BffWebSessionController;
`
  );
  const artifact = {
    schema: 'brightpath.release-artifact-manifest.v1',
    artifact_manifest_id: 'TEST-response-fixture',
    target: { kind: 'SELF_HOSTED', instance_id: 'test-instance-1', environment: 'local-test' },
    catalogue_digest: digest('test-catalogue'),
    members: [{ kind: 'backend', digest: artifactTree(root) }],
    client_contracts: ['portal@1'],
    provenance_digest: digest('TEST-only-fixture-provenance'),
  };
  writeFileSync(path, canonical(artifact));
  return { root, artifact, path, cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
