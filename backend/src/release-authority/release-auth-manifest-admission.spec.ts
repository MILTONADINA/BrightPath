/**
 * ADR-007 sections 3-5 (INV-AUTHZ-041): signed artifact/profile manifest
 * schemas and admission with immutable receipts. Throwaway keys only.
 */
import {
  hasDuplicateJsonKeys,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  admitArtifactManifest,
  admitProfileManifest,
  manifestDigest,
  quorumFindings,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testProfileContract,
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
  { signer: profileSigner, roles: ['PROFILE_SIGNER', 'OWNER_APPROVER'] },
  { signer: revoked, roles: ['PROFILE_SIGNER'], revoked: true },
]);
const ctx: AdmissionContext = {
  profile_contract: testProfileContract(),
  observed_build: testBuildObservation(),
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
const profileFindings = (
  overrides: Parameters<typeof testProfileBody>[1] = {},
  signers = [profileSigner],
  prior = null as Parameters<typeof admitProfileManifest>[3],
) => {
  const verdict = admitProfileManifest(
    signEnvelope(testProfileBody(artifactDigest, overrides), signers),
    ctx,
    admitted,
    prior,
  );
  return verdict.ok ? [] : verdict.findings;
};

describe('ADR-007 section 3 artifact manifest admission', () => {
  it('admits a correctly signed artifact manifest with an immutable content-addressed receipt', () => {
    const verdict = admitArtifactManifest(
      signEnvelope(artifact, [artifactSigner]),
      ctx,
    );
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
    [
      'wrong catalogue digest',
      { catalogue_digest: sha256Digest('other') },
      'CATALOGUE_DIGEST_MISMATCH',
    ],
    [
      'wrong target',
      {
        target: {
          kind: 'VERCEL',
          project_id: 'prj',
          environment: 'production',
        },
      },
      'WRONG_TARGET',
    ],
    [
      'duplicate member kind',
      {
        members: [
          { kind: 'backend', digest: sha256Digest('a') },
          { kind: 'backend', digest: sha256Digest('b') },
        ],
      },
      'MEMBERS_INVALID',
    ],
    [
      'mutable tag in place of digest',
      { members: [{ kind: 'backend', digest: 'latest' }] },
      'MEMBERS_INVALID',
    ],
  ] as const)('refuses %s', (_n, override, finding) => {
    const verdict = admitArtifactManifest(
      signEnvelope(testArtifactBody(override as never), [artifactSigner]),
      ctx,
    );
    expect(verdict.ok ? [] : verdict.findings).toContain(finding);
  });

  it('a profile signer cannot admit an artifact manifest', () => {
    const verdict = admitArtifactManifest(
      signEnvelope(artifact, [profileSigner]),
      ctx,
    );
    expect(verdict.ok ? [] : verdict.findings).toEqual([
      'SIGNER_UNAUTHORIZED:owner-profile',
      'QUORUM_INSUFFICIENT',
    ]);
  });

  it('a manifest that declares its own trusted key is refused (closed shape)', () => {
    const bytes = signEnvelope(
      { ...artifact, trusted_keys: [stranger.publicKeyB64] } as never,
      [artifactSigner],
    );
    const verdict = admitArtifactManifest(bytes, ctx);
    expect(verdict.ok ? [] : verdict.findings).toContain(
      'body:UNKNOWN_FIELD:trusted_keys',
    );
  });
});

describe('ADR-007 section 4 profile manifest admission', () => {
  it('admits a valid profile; the receipt binds artifact, sequence and policy', () => {
    const verdict = admitProfileManifest(
      signEnvelope(testProfileBody(artifactDigest), [profileSigner]),
      ctx,
      admitted,
      null,
    );
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.receipt).toEqual(
        expect.objectContaining({
          kind: 'PROFILE',
          artifact_manifest_digest: artifactDigest,
          sequence: 1,
          policy_digest: ctx.policy_digest,
        }),
      );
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
    const bytes = signEnvelope(testProfileBody(artifactDigest), [
      profileSigner,
    ]).replace('profile-1', 'profile-2');
    const verdict = admitProfileManifest(bytes, ctx, admitted, null);
    expect(verdict.ok ? [] : verdict.findings).toEqual([
      'SIGNATURE_INVALID:owner-profile',
      'QUORUM_INSUFFICIENT',
    ]);
  });

  it.each([
    [
      'an operation absent from the catalogue',
      {
        enabled_operations: [
          'backend:GET /api/v1/widgets',
          'backend:GET /api/v1/ghost',
        ],
        dependencies: {},
      },
      'OPERATION_NOT_CATALOGUED:backend:GET /api/v1/ghost',
    ],
    [
      'a duplicate operation',
      {
        enabled_operations: [
          'backend:GET /api/v1/widgets',
          'backend:GET /api/v1/widgets',
        ],
        dependencies: {},
      },
      'OPERATION_DUPLICATE',
    ],
    [
      'an incomplete dependency closure',
      { enabled_operations: ['backend:POST /api/v1/widgets/:id'] },
      'DEPENDENCY_NOT_CLOSED:backend:POST /api/v1/widgets/:id->backend:GET /api/v1/widgets',
    ],
    [
      'a control-plane operation',
      { enabled_operations: ['backend:GET /api/v1/health'], dependencies: {} },
      'CONTROL_PLANE_OPERATION_IN_PROFILE:backend:GET /api/v1/health',
    ],
    [
      'an unadmitted artifact',
      { artifact_manifest_digest: sha256Digest('unadmitted') },
      'ARTIFACT_NOT_ADMITTED',
    ],
    [
      'a wrong target',
      {
        target: {
          kind: 'SELF_HOSTED',
          instance_id: 'other',
          environment: 'local-test',
        },
      },
      'WRONG_TARGET',
    ],
    [
      'an inverted window',
      {
        effective_from: '2027-01-02T00:00:00Z',
        effective_to: '2027-01-01T00:00:00Z',
      },
      'EFFECTIVE_WINDOW_INVALID',
    ],
    [
      'an expired window',
      { effective_to: '2026-02-01T00:00:00Z' },
      'EFFECTIVE_WINDOW_EXPIRED',
    ],
    [
      'a malformed cohort',
      { cohort: { cohort_id: 'c', revision: 0 } },
      'COHORT_INVALID',
    ],
    [
      'a first manifest naming a predecessor',
      { predecessor_digest: sha256Digest('ghost') },
      'PREDECESSOR_UNKNOWN',
    ],
  ] as const)('refuses %s', (_n, override, finding) => {
    expect(profileFindings(override as never)).toContain(finding);
  });

  it('refuses a non-monotonic sequence and a wrong predecessor (anti-rollback)', () => {
    const prior = { manifest_digest: sha256Digest('prior'), sequence: 5 };
    expect(
      profileFindings(
        { predecessor_digest: prior.manifest_digest, sequence: 5 },
        [profileSigner],
        prior,
      ),
    ).toEqual(['SEQUENCE_NOT_MONOTONIC']);
    expect(
      profileFindings(
        { predecessor_digest: sha256Digest('other'), sequence: 6 },
        [profileSigner],
        prior,
      ),
    ).toEqual(['PREDECESSOR_MISMATCH']);
    expect(
      profileFindings(
        { predecessor_digest: prior.manifest_digest, sequence: 6 },
        [profileSigner],
        prior,
      ),
    ).toEqual([]);
  });

  it('refuses unknown fields and unknown schema versions', () => {
    const extra = signEnvelope(
      { ...testProfileBody(artifactDigest), quorum: 0 } as never,
      [profileSigner],
    );
    expect(admitProfileManifest(extra, ctx, admitted, null)).toEqual(
      expect.objectContaining({ ok: false }),
    );
    const v2 = signEnvelope(
      {
        ...testProfileBody(artifactDigest),
        schema: 'brightpath.release-profile-manifest.v2',
      },
      [profileSigner],
    );
    expect(admitProfileManifest(v2, ctx, admitted, null)).toEqual({
      ok: false,
      findings: ['SCHEMA_UNKNOWN'],
    });
    expect(admitProfileManifest('not json', ctx, admitted, null)).toEqual({
      ok: false,
      findings: ['MANIFEST_UNPARSEABLE'],
    });
  });
});

describe('RA-REV-F6 single-signer policy: distinct identities, honest receipts', () => {
  it('RA-REV-F6-dupkey one public key under two key ids counts once', () => {
    const twin = { ...profileSigner, key_id: 'owner-profile-twin' };
    const dupPolicy = testPolicy([
      { signer: profileSigner, roles: ['PROFILE_SIGNER', 'OWNER_APPROVER'] },
      { signer: twin, roles: ['PROFILE_SIGNER'] },
      { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
    ]);
    const body = testProfileBody(artifactDigest) as unknown as Record<
      string,
      unknown
    >;
    const env = JSON.parse(
      signEnvelope(testProfileBody(artifactDigest), [profileSigner, twin]),
    );
    const q = quorumFindings(
      'ADMIT_PROFILE',
      'brightpath.release-profile-manifest.v1',
      body,
      env.signatures,
      dupPolicy,
    );
    expect(q.signers).toEqual(['owner-profile']);
    expect(q.findings).toContain('SIGNER_DUPLICATE:owner-profile-twin');
  });

  it('RA-REV-F6-receipt receipts list only the checks each admission actually runs', () => {
    const a = admitArtifactManifest(
      signEnvelope(artifact, [artifactSigner]),
      ctx,
    );
    const p = admitProfileManifest(
      signEnvelope(testProfileBody(artifactDigest), [profileSigner]),
      ctx,
      admitted,
      null,
    );
    if (!a.ok || !p.ok) throw new Error('expected admission');
    expect(a.receipt.checks).not.toContain('SEQUENCE');
    expect(a.receipt.checks).not.toContain('WINDOW');
    expect(a.receipt.checks).toContain('CATALOGUE_DIGEST');
    expect(p.receipt.checks).toEqual(
      expect.arrayContaining(['SEQUENCE', 'WINDOW', 'STREAM_BOUNDS', 'QUORUM']),
    );
  });
});

describe('profile manifest field refusals', () => {
  it('refuses evidence digests and abort signals that are not digest lists', () => {
    expect(profileFindings({ evidence_digests: ['not-a-digest'] })).toContain(
      'EVIDENCE_DIGESTS_INVALID',
    );
    expect(profileFindings({ abort_signals: 'halt' as never })).toContain(
      'ABORT_SIGNALS_INVALID',
    );
  });

  it('refuses a stream bound for an operation the profile does not enable', () => {
    expect(
      profileFindings({
        stream_bounds: {
          'backend:GET /api/v1/other': { max_bytes: 10, chunk_bytes: 10 },
        },
      }),
    ).toContain('STREAM_BOUND_OPERATION_NOT_ENABLED:backend:GET /api/v1/other');
  });

  it('refuses a stream bound whose chunk is larger than the ceiling', () => {
    const op = 'backend:GET /api/v1/widgets';
    expect(
      profileFindings({
        stream_bounds: { [op]: { max_bytes: 1, chunk_bytes: 5 } },
      }),
    ).toContain(`STREAM_BOUND_INVALID:${op}`);
  });

  it('skips a signature that is not the closed signature shape', () => {
    const body = testProfileBody(artifactDigest) as unknown as Record<
      string,
      unknown
    >;
    const q = quorumFindings(
      'ADMIT_PROFILE',
      'brightpath.release-profile-manifest.v1',
      body,
      [{ extra: true }],
      policy,
    );
    expect(q.findings).toContain('SIGNATURE_MALFORMED:0');
    expect(q.signers).toEqual([]);
  });
});

describe('RA-REV-LOW duplicate JSON keys in raw signed bytes are refused', () => {
  it('RA-REV-LOW-dupjson the detector sees nested duplicates and ignores keys inside strings', () => {
    expect(hasDuplicateJsonKeys('{"a":1,"b":{"a":2}}')).toBe(false);
    expect(hasDuplicateJsonKeys('{"a":1,"a":2}')).toBe(true);
    expect(hasDuplicateJsonKeys('{"x":{"k":1,"k":3}}')).toBe(true);
    expect(hasDuplicateJsonKeys('{"x":[{"k":1},{"k":2}],"y":"a,\\"b"}')).toBe(
      false,
    );
  });

  it('RA-REV-LOW-dupjson a manifest whose bytes repeat a key is refused before signature checks', () => {
    const bytes = signEnvelope(testProfileBody(artifactDigest), [
      profileSigner,
    ]);
    const smuggled = bytes.replace(
      '"sequence":1',
      '"sequence":1,"sequence":99',
    );
    expect(smuggled).not.toBe(bytes);
    const verdict = admitProfileManifest(smuggled, ctx, admitted, null);
    expect(verdict).toEqual({
      ok: false,
      findings: ['MANIFEST_DUPLICATE_KEY'],
    });
  });
});
