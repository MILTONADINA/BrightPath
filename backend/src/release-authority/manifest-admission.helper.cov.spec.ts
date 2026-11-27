import { sha256Digest } from './release-authority-canonical.helper';
import {
  admitArtifactManifest,
  admitProfileManifest,
  parseEnvelope,
  quorumFindings,
  storedProfileStillTrusted,
  ARTIFACT_MANIFEST_SCHEMA,
  PROFILE_MANIFEST_SCHEMA,
} from './manifest-admission.helper';
import {
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testProfileContract,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  manifestDigest,
} from './testing/release-authority.fixtures';

const artifactSigner = testSigner('owner-artifact');
const profileSigner = testSigner('owner-profile');
const policy = testPolicy([
  { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
  { signer: profileSigner, roles: ['PROFILE_SIGNER', 'OWNER_APPROVER'] },
]);
const ctx = {
  profile_contract: testProfileContract(),
  observed_build: testBuildObservation(),
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const artifactDigest = manifestDigest(testArtifactBody());

function findings(
  bytes: string,
  prior = null as { manifest_digest: string; sequence: number } | null,
) {
  const verdict =
    bytes.includes(ARTIFACT_MANIFEST_SCHEMA) &&
    !bytes.includes(PROFILE_MANIFEST_SCHEMA)
      ? admitArtifactManifest(bytes, ctx)
      : admitProfileManifest(bytes, ctx, new Set([artifactDigest]), prior);
  return verdict.ok ? [] : verdict.findings;
}

describe('manifest admission uncovered branches', () => {
  it('refuses a malformed artifact identity, provenance, contracts and members', () => {
    const signed = (over: object) =>
      signEnvelope(testArtifactBody(over as never), [artifactSigner]);
    expect(findings(signed({ artifact_manifest_id: '' }))).toContain(
      'ARTIFACT_ID_INVALID',
    );
    expect(findings(signed({ provenance_digest: 'nope' }))).toContain(
      'PROVENANCE_DIGEST_INVALID',
    );
    expect(findings(signed({ client_contracts: 'portal' as never }))).toContain(
      'CLIENT_CONTRACTS_INVALID',
    );
    expect(findings(signed({ members: 'none' as never }))).toContain(
      'MEMBERS_INVALID',
    );
    expect(findings(signed({ members: ['backend'] as never }))).toContain(
      'MEMBERS_INVALID',
    );
  });

  it('refuses a profile with a bad recovery id, sequence, cohort and operations', () => {
    const signed = (over: object) =>
      signEnvelope(testProfileBody(artifactDigest, over as never), [
        profileSigner,
      ]);
    expect(findings(signed({ recovery_id: '' }))).toContain(
      'IDENTIFIER_INVALID',
    );
    expect(findings(signed({ sequence: 1.5 }))).toContain('SEQUENCE_INVALID');
    expect(findings(signed({ cohort: { extra: true } as never }))).toContain(
      'COHORT_INVALID',
    );
    expect(
      findings(signed({ cohort: { cohort_id: '', revision: 1 } })),
    ).toContain('COHORT_INVALID');
    expect(findings(signed({ enabled_operations: [] }))).toContain(
      'OPERATIONS_INVALID',
    );
    expect(findings(signed({ dependencies: [] as never }))).toContain(
      'DEPENDENCIES_INVALID',
    );
    expect(
      findings(
        signed({
          dependencies: { 'backend:GET /api/v1/widgets': 'self' as never },
        }),
      ),
    ).toContain('DEPENDENCIES_INVALID:backend:GET /api/v1/widgets');
    expect(findings(signed({ stream_bounds: [] as never }))).toContain(
      'STREAM_BOUNDS_INVALID',
    );
  });

  it('refuses an envelope whose signatures are not a list and a signer using the wrong algorithm', () => {
    const body = testProfileBody(artifactDigest);
    expect(
      parseEnvelope(
        JSON.stringify({ body, signatures: {} }),
        ['schema'],
        body.schema,
      ).ok,
    ).toBe(false);
    const env = JSON.parse(signEnvelope(body, [profileSigner]));
    env.signatures[0].algorithm = 'rsa';
    const q = quorumFindings(
      'ADMIT_PROFILE',
      PROFILE_MANIFEST_SCHEMA,
      env.body,
      env.signatures,
      policy,
    );
    expect(q.findings).toContain('SIGNATURE_ALGORITHM_MISMATCH:owner-profile');
  });

  it('rejects a stored profile whose digest or quorum no longer matches', () => {
    const bytes = signEnvelope(testProfileBody(artifactDigest), [
      profileSigner,
    ]);
    expect(
      storedProfileStillTrusted(bytes, sha256Digest('other'), policy),
    ).toBeNull();
    const other = testPolicy([
      { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
    ]);
    expect(
      storedProfileStillTrusted(
        bytes,
        manifestDigest(testProfileBody(artifactDigest)),
        other,
      ),
    ).toBeNull();
    expect(
      storedProfileStillTrusted('not-json', sha256Digest('x'), policy),
    ).toBeNull();
  });

  it('refuses an envelope that is not the closed envelope shape', () => {
    const parsed = parseEnvelope(
      JSON.stringify({ body: {} }),
      ['schema'],
      ARTIFACT_MANIFEST_SCHEMA,
    );
    expect(parsed.ok).toBe(false);
  });
});

describe('boot observation fixture stays available to admission tests', () => {
  it('builds an observation', () => {
    expect(testObservation().clock_skew_ms).toBe(0);
  });
});
