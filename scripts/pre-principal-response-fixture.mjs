// Synthetic emitted artifact for response-rule tests, NEVER release evidence.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { artifactTree, canonical, digest } from './pre-principal-response-proof.mjs';

export function fixtureArtifact({ leak = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'bp-response-artifact-'));
  mkdirSync(join(root, 'auth'));
  writeFileSync(
    join(root, 'auth/bff-web-session.controller.js'),
    `
const { createHmac } = require('node:crypto');
class BffWebSessionController {
  constructor(runtime) { this.runtime = runtime; }
  async project(session) {
    const key = this.runtime.subjectReferenceKey;
    if (!key) { const e = new Error('unavailable'); e.getResponse = () => ({ code: 'SUBJECT_REFERENCE_UNAVAILABLE' }); throw e; }
    return { ${leak ? 'userId: session.principal.userId,' : ''}
      subjectReference: createHmac('sha256', key).update(session.principal.userId).digest('base64url'),
      csrfToken: this.runtime.policy.csrfToken(session.handle), outcome: 'SUCCESS' };
  }
  async login(dto) { return this.project(await this.runtime.lifecycle.passwordLogin(dto.email, dto.password)); }
  async refresh(req) { return this.project(await this.runtime.lifecycle.refresh(this.runtime.policy.sessionHandle(req))); }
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
  const path = join(root, '..', `${root.split('/').pop()}-artifact.json`);
  writeFileSync(path, canonical(artifact));
  return { root, artifact, path };
}
