import {
  admitArtifactManifest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { artifactBuildFindings } from './artifact-build-observation.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-human');
function context(): AdmissionContext {
  return {
    policy: testPolicy([{ signer, roles: ['ARTIFACT_SIGNER'] }]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    observed_build: testBuildObservation(),
    now: new Date('2026-06-01T00:00:00Z'),
  };
}

const cases = [
  {
    name: 'refuses a signed artifact member absent from the observed build',
    override: {
      members: [
        ...testArtifactBody().members,
        { kind: 'ghost', digest: sha256Digest('ghost') },
      ],
    },
    finding: 'ARTIFACT_MEMBER_NOT_OBSERVED:ghost',
  },
  {
    name: 'refuses a signed provenance digest mismatch',
    override: { provenance_digest: sha256Digest('unobserved-provenance') },
    finding: 'PROVENANCE_DIGEST_MISMATCH',
  },
  {
    name: 'refuses a signed member digest mismatch',
    override: {
      members: [
        { kind: 'backend', digest: sha256Digest('substituted-build') },
        testArtifactBody().members[1],
      ],
    },
    finding: 'ARTIFACT_MEMBER_DIGEST_MISMATCH:backend',
  },
  {
    name: 'refuses omission of an observed artifact member',
    override: { members: [testArtifactBody().members[0]] },
    finding: 'ARTIFACT_MEMBER_MISSING:openapi',
  },
];

it.each(cases)('RELEASE-AUTH-AC-011 $name', ({ override, finding }) => {
  const bytes = signEnvelope(testArtifactBody(override), [signer]);
  expect(admitArtifactManifest(bytes, context())).toEqual({
    ok: false,
    findings: [finding],
  });
});

it('RELEASE-AUTH-AC-011 admits exact observed membership and provenance regardless of member order', () => {
  const body = testArtifactBody();
  body.members.reverse();
  const result = admitArtifactManifest(signEnvelope(body, [signer]), context());
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error('Exact observed build refused');
  expect(result.receipt.checks).toEqual(
    expect.arrayContaining(['MEMBERS', 'PROVENANCE']),
  );
});

it('RELEASE-AUTH-AC-011 refuses absent build observations rather than trusting signed claims', () => {
  const ctx = context();
  delete ctx.observed_build;
  expect(
    admitArtifactManifest(signEnvelope(testArtifactBody(), [signer]), ctx),
  ).toEqual({
    ok: false,
    findings: ['ARTIFACT_BUILD_OBSERVATION_MISSING'],
  });
});

it.each([
  {},
  { ...testBuildObservation(), provenance_digest: 'latest' },
  { ...testBuildObservation(), members: [] },
  { ...testBuildObservation(), members: [null] },
  {
    ...testBuildObservation(),
    members: [{ kind: '', digest: sha256Digest('build') }],
  },
  {
    ...testBuildObservation(),
    members: [{ kind: 'backend', digest: 'latest' }],
  },
  {
    ...testBuildObservation(),
    members: [
      testBuildObservation().members[0],
      testBuildObservation().members[0],
    ],
  },
])(
  'RELEASE-AUTH-AC-011 refuses malformed or ambiguous observed build %j',
  (observation) => {
    expect(artifactBuildFindings(testArtifactBody(), observation)).toEqual([
      'ARTIFACT_BUILD_OBSERVATION_INVALID',
    ]);
  },
);

it.each(cases)(
  'RELEASE-AUTH-AC-011 durable admission $name without writes',
  async ({ override, finding }) => {
    const tx = {
      release_authority_fences: { findUnique: jest.fn() },
      release_authority_manifests: { create: jest.fn() },
      release_authority_audit: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const store = new ReleaseAuthorityAdmissionStore({
      $transaction: jest.fn((fn: (transaction: typeof tx) => unknown) =>
        fn(tx),
      ),
    } as never);
    await expect(
      store.admitArtifact(
        signEnvelope(testArtifactBody(override), [signer]),
        context(),
        { intent_id: 'admit', request_id: 'attempt', actor_ref: 'owner' },
      ),
    ).resolves.toEqual({ outcome: 'REFUSED', findings: [finding] });
    expect(tx.release_authority_fences.findUnique).not.toHaveBeenCalled();
    expect(tx.release_authority_manifests.create).not.toHaveBeenCalled();
    expect(tx.release_authority_audit.create).not.toHaveBeenCalled();
  },
);
