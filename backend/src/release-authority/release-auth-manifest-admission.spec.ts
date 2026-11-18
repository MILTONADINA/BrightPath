/**
 * ADR-007 sections 3-5 (INV-AUTHZ-041): signed artifact/profile manifest
 * schemas and admission with immutable receipts. Throwaway keys only.
 */
import { sha256Digest } from './release-authority-canonical.helper';
import {
  admitArtifactManifest,
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

const artifactSigner = testSigner('owner-artifact');
const profileSigner = testSigner('owner-profile');
const revoked = testSigner('revoked-key');
const stranger = testSigner('not-in-policy');
const policy = testPolicy([
  { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
  { signer: profileSigner, roles: ['PROFILE_SIGNER'] },
  { signer: revoked, roles: ['PROFILE_SIGNER'], revoked: true },
]);
const ctx: AdmissionContext = {
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const artifact = testArtifactBody();
const artifactDigest = manifestDigest(artifact);
const admitted = new Set([artifactDigest]);
const profileFindings = (overrides: Parameters<typeof testProfileBody>[1] = {}, signers = [profileSigner], prior = null as Parameters<typeof admitProfileManifest>[3]) => {
  const verdict = admitProfileManifest(signEnvelope(testProfileBody(artifactDigest, overrides), signers), ctx, admitted, prior);
  return verdict.ok ? [] : verdict.findings;
};

describe('ADR-007 section 3 artifact manifest admission', () => {
  it('admits a correctly signed artifact manifest with an immutable content-addressed receipt', () => {
    const verdict = admitArtifactManifest(signEnvelope(artifact, [artifactSigner]), ctx);
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) return;
    expect(verdict.receipt.manifest_digest).toBe(artifactDigest);
    expect(verdict.receipt.signer_key_ids).toEqual(['owner-artifact']);
    expect(Object.isFrozen(verdict.receipt)).toBe(true);
    expect(Object.isFrozen(verdict.receipt.signer_key_ids)).toBe(true);
    expect(() => {
      (verdict.receipt as { manifest_digest: string }).manifest_digest = 'x';
    }).toThrow();
  });

  it.each([
    ['wrong catalogue digest', { catalogue_digest: sha256Digest('other') }, 'CATALOGUE_DIGEST_MISMATCH'],
    ['wrong target', { target: { kind: 'VERCEL', project_id: 'prj', environment: 'production' } }, 'WRONG_TARGET'],
    ['duplicate member kind', { members: [{ kind: 'backend', digest: sha256Digest('a') }, { kind: 'backend', digest: sha256Digest('b') }] }, 'MEMBERS_INVALID'],
    ['mutable tag in place of digest', { members: [{ kind: 'backend', digest: 'latest' }] }, 'MEMBERS_INVALID'],
  ] as const)('refuses %s', (_n, override, finding) => {
    const verdict = admitArtifactManifest(signEnvelope(testArtifactBody(override as never), [artifactSigner]), ctx);
    expect(verdict.ok ? [] : verdict.findings).toContain(finding);
  });

  it('a profile signer cannot admit an artifact manifest', () => {
    const verdict = admitArtifactManifest(signEnvelope(artifact, [profileSigner]), ctx);
    expect(verdict.ok ? [] : verdict.findings).toEqual(['SIGNER_UNAUTHORIZED:owner-profile', 'QUORUM_INSUFFICIENT']);
  });

  it('a manifest that declares its own trusted key is refused (closed shape)', () => {
    const bytes = signEnvelope({ ...artifact, trusted_keys: [stranger.publicKeyB64] } as never, [artifactSigner]);
    const verdict = admitArtifactManifest(bytes, ctx);
    expect(verdict.ok ? [] : verdict.findings).toContain('body:UNKNOWN_FIELD:trusted_keys');
  });
});

describe('ADR-007 section 4 profile manifest admission', () => {
  it('admits a valid profile; the receipt binds artifact, sequence and policy', () => {
    const verdict = admitProfileManifest(signEnvelope(testProfileBody(artifactDigest), [profileSigner]), ctx, admitted, null);
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.receipt).toEqual(expect.objectContaining({
        kind: 'PROFILE',
        artifact_manifest_digest: artifactDigest,
        sequence: 1,
        policy_digest: ctx.policy_digest,
      }));
    }
  });

  it.each([
    ['unknown signer', [stranger], 'SIGNER_UNKNOWN:not-in-policy'],
    ['revoked signer', [revoked], 'SIGNER_REVOKED:revoked-key'],
    ['no signature', [], 'QUORUM_INSUFFICIENT'],
  ] as const)('refuses an %s', (_n, signers, finding) => {
    expect(profileFindings({}, [...signers])).toContain(finding);
  });

  it('refuses a tampered body (signature no longer verifies)', () => {
    const bytes = signEnvelope(testProfileBody(artifactDigest), [profileSigner]).replace('profile-1', 'profile-2');
    const verdict = admitProfileManifest(bytes, ctx, admitted, null);
    expect(verdict.ok ? [] : verdict.findings).toEqual(['SIGNATURE_INVALID:owner-profile', 'QUORUM_INSUFFICIENT']);
  });

  it.each([
    ['an operation absent from the catalogue', { enabled_operations: ['backend:GET /api/v1/widgets', 'backend:GET /api/v1/ghost'], dependencies: {} }, 'OPERATION_NOT_CATALOGUED:backend:GET /api/v1/ghost'],
    ['a duplicate operation', { enabled_operations: ['backend:GET /api/v1/widgets', 'backend:GET /api/v1/widgets'], dependencies: {} }, 'OPERATION_DUPLICATE'],
    ['an incomplete dependency closure', { enabled_operations: ['backend:POST /api/v1/widgets/:id'] }, 'DEPENDENCY_NOT_CLOSED:backend:POST /api/v1/widgets/:id->backend:GET /api/v1/widgets'],
    ['a control-plane operation', { enabled_operations: ['backend:GET /api/v1/health'], dependencies: {} }, 'CONTROL_PLANE_OPERATION_IN_PROFILE:backend:GET /api/v1/health'],
    ['an unadmitted artifact', { artifact_manifest_digest: sha256Digest('unadmitted') }, 'ARTIFACT_NOT_ADMITTED'],
    ['a wrong target', { target: { kind: 'SELF_HOSTED', instance_id: 'other', environment: 'local-test' } }, 'WRONG_TARGET'],
    ['an inverted window', { effective_from: '2027-01-02T00:00:00Z', effective_to: '2027-01-01T00:00:00Z' }, 'EFFECTIVE_WINDOW_INVALID'],
    ['an expired window', { effective_to: '2026-02-01T00:00:00Z' }, 'EFFECTIVE_WINDOW_EXPIRED'],
    ['a malformed cohort', { cohort: { cohort_id: 'c', revision: 0 } }, 'COHORT_INVALID'],
    ['a first manifest naming a predecessor', { predecessor_digest: sha256Digest('ghost') }, 'PREDECESSOR_UNKNOWN'],
  ] as const)('refuses %s', (_n, override, finding) => {
    expect(profileFindings(override as never)).toContain(finding);
  });

  it('refuses a non-monotonic sequence and a wrong predecessor (anti-rollback)', () => {
    const prior = { manifest_digest: sha256Digest('prior'), sequence: 5 };
    expect(profileFindings({ predecessor_digest: prior.manifest_digest, sequence: 5 }, [profileSigner], prior)).toEqual(['SEQUENCE_NOT_MONOTONIC']);
    expect(profileFindings({ predecessor_digest: sha256Digest('other'), sequence: 6 }, [profileSigner], prior)).toEqual(['PREDECESSOR_MISMATCH']);
    expect(profileFindings({ predecessor_digest: prior.manifest_digest, sequence: 6 }, [profileSigner], prior)).toEqual([]);
  });

  it('refuses unknown fields and unknown schema versions', () => {
    const extra = signEnvelope({ ...testProfileBody(artifactDigest), quorum: 0 } as never, [profileSigner]);
    expect(admitProfileManifest(extra, ctx, admitted, null)).toEqual(expect.objectContaining({ ok: false }));
    const v2 = signEnvelope({ ...testProfileBody(artifactDigest), schema: 'brightpath.release-profile-manifest.v2' }, [profileSigner]);
    expect(admitProfileManifest(v2, ctx, admitted, null)).toEqual({ ok: false, findings: ['SCHEMA_UNKNOWN'] });
    expect(admitProfileManifest('not json', ctx, admitted, null)).toEqual({ ok: false, findings: ['MANIFEST_UNPARSEABLE'] });
  });
});
