import { verifyBootPolicy } from './boot-policy-verifier.helper';
import {
  admitArtifactManifest,
  admitProfileManifest,
  quorumFindings,
  storedProfileStillTrusted,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  closedShapeFindings,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  verifyOwnerReceipt,
  OWNER_RECEIPT_SCHEMA,
} from './owner-receipt.helper';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  testProfileBody,
  testArtifactBody,
  testObservation,
  testPolicy,
  testSigner,
  signEnvelope,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-human');
const policy = () =>
  testPolicy([
    { signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] },
  ]);

it.each([
  { target: null },
  { members: [null] },
  { members: [{ kind: 'backend', digest: null }] },
  { members: [{ kind: 1, digest: sha256Digest('build') }] },
  { client_contracts: [null] },
  { provenance_digest: null },
  { artifact_manifest_id: 1 },
])(
  'RELEASE-AUTH-AC-002 rejects correctly signed malformed artifact types %j without throwing',
  (override) => {
    const ctx: AdmissionContext = {
      policy: policy(),
      policy_digest: sha256Digest('policy'),
      target: TEST_TARGET,
      catalogue_digest: TEST_CATALOGUE_DIGEST,
      catalogue_ids: TEST_CATALOGUE_IDS,
      now: new Date('2026-06-01T00:00:00Z'),
    };
    const verdict = admitArtifactManifest(
      signEnvelope({ ...testArtifactBody(), ...override }, [signer]),
      ctx,
    );
    expect(verdict.ok).toBe(false);
    if (verdict.ok) throw new Error('Malformed artifact admitted');
    expect(verdict.findings.length).toBeGreaterThan(0);
  },
);

it.each([
  { enabled_operations: [null] },
  { target: null },
  { cohort: { cohort_id: 'test', revision: '1' } },
  { dependencies: { operation: [null] } },
  { stream_bounds: { operation: null } },
  { sequence: '1' },
])(
  'RELEASE-AUTH-AC-002 rejects correctly signed malformed nested profile types %j',
  (override) => {
    const digest = sha256Digest('artifact');
    const body = { ...testProfileBody(digest), ...override };
    const bytes = signEnvelope(body, [signer]);
    const ctx: AdmissionContext = {
      policy: policy(),
      policy_digest: sha256Digest('policy'),
      target: TEST_TARGET,
      catalogue_digest: TEST_CATALOGUE_DIGEST,
      catalogue_ids: TEST_CATALOGUE_IDS,
      now: new Date('2026-06-01T00:00:00Z'),
    };
    const verdict = admitProfileManifest(bytes, ctx, new Set([digest]), null);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) throw new Error('Malformed profile admitted');
    expect(verdict.findings.length).toBeGreaterThan(0);
    expect(
      storedProfileStillTrusted(bytes, manifestDigest(body), ctx.policy),
    ).toBeNull();
  },
);

it('RELEASE-AUTH-AC-002 rejects profile admission with an unreadable authoritative time', () => {
  const digest = sha256Digest('artifact');
  const ctx: AdmissionContext = {
    policy: policy(),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    now: new Date(NaN),
  };
  expect(
    admitProfileManifest(
      signEnvelope(testProfileBody(digest), [signer]),
      ctx,
      new Set([digest]),
      null,
    ),
  ).toEqual({ ok: false, findings: ['EFFECTIVE_WINDOW_INVALID'] });
});

it('RELEASE-AUTH-AC-002 rejects action-role substitution in independently pinned boot policy', () => {
  const p = policy();
  p.quorum.APPROVE_WIDENING.role = 'PROFILE_SIGNER';
  const bytes = JSON.stringify(p);
  expect(
    verifyBootPolicy(bytes, sha256Digest(bytes), testObservation()),
  ).toEqual({
    ok: false,
    findings: ['QUORUM_UNSATISFIABLE:APPROVE_WIDENING'],
  });
});

it.each([0, 2, NaN])(
  'RELEASE-AUTH-AC-002 rejects invalid admission quorum threshold %s even outside boot verification',
  (threshold) => {
    const p = policy();
    p.quorum.ADMIT_PROFILE.threshold = threshold;
    expect(quorumFindings('ADMIT_PROFILE', 'test', {}, [], p)).toEqual({
      findings: ['QUORUM_POLICY_INVALID'],
      signers: [],
    });
  },
);

it.each([NaN, Infinity, -Infinity])(
  'RELEASE-AUTH-AC-005 rejects non-finite observed clock %s',
  (clock_skew_ms) => {
    const bytes = JSON.stringify(policy());
    expect(
      verifyBootPolicy(
        bytes,
        sha256Digest(bytes),
        testObservation({ clock_skew_ms }),
      ),
    ).toEqual({
      ok: false,
      findings: ['CLOCK_UNAVAILABLE'],
    });
  },
);

it('RELEASE-AUTH-AC-002 rejects inherited schema fields as missing wire evidence', () => {
  expect(closedShapeFindings({}, ['constructor'], 'wire')).toContain(
    'wire:MISSING_FIELD:constructor',
  );
});

it('RELEASE-AUTH-AC-003 rejects a profile signer masquerading as owner through a substituted quorum role', () => {
  const p = testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]);
  p.quorum.APPROVE_WIDENING.role = 'PROFILE_SIGNER';
  const expected = {
    target_key: 'self-hosted:test:test',
    manifest_digest: sha256Digest('manifest'),
    from: 'STAGED' as const,
    to: 'ENABLED' as const,
    intent_id: 'test-intent',
    now: new Date('2026-06-01T00:00:00Z'),
  };
  const bytes = signEnvelope(
    {
      schema: OWNER_RECEIPT_SCHEMA,
      action: 'WIDEN',
      target_key: expected.target_key,
      manifest_digest: expected.manifest_digest,
      from_state: expected.from,
      to_state: expected.to,
      intent_id: expected.intent_id,
      issued_at: '2026-05-31T00:00:00Z',
      expires_at: '2026-06-02T00:00:00Z',
    },
    [signer],
  );
  expect(verifyOwnerReceipt(bytes, p, expected)).toEqual({
    ok: false,
    findings: ['QUORUM_POLICY_INVALID'],
  });
});
