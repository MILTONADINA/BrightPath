/**
 * ADR-007 section 6, T1: "the `PUBLICATION` scope value is the
 * deployment-target key of the first bullet, so 'one baseline per
 * environment' (D10-9 option (a)) means one baseline per deployment target".
 * Enforced at baseline admission, at cohort containment (the baseline a
 * cohort is checked against), at selection (trusted rows) and in the order
 * check (adr007-preprincipal-order.spec.ts). Signed TEST manifests only.
 */
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { trustedSelectable } from './release-authority-trust.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
  type TaggedProfileScope,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBaselineBody,
  testBaselineContract,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const T = deploymentTargetKey(TEST_TARGET);
const signer = testSigner('publication-key-profile-1');
const policy = testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]);
const ART = manifestDigest(testArtifactBody());
const OTHER: TaggedProfileScope = {
  kind: 'PUBLICATION',
  publication_id: 'self-hosted:other-instance:local-test',
};
const ctx = (contract = testBaselineContract()): AdmissionContext => ({
  profile_contract: contract,
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
});
const findings = (
  body: ProfileManifestBody,
  context: AdmissionContext,
  baseline: ProfileManifestBody | null = null,
) => {
  const verdict = admitProfileManifest(
    signEnvelope(body, [signer]),
    context,
    new Set([ART]),
    null,
    baseline,
  );
  return verdict.ok ? [] : verdict.findings;
};

describe('T1 at admission: a PUBLICATION manifest carries its own target key', () => {
  it('admits a baseline whose publication_id is the deployment-target key', () => {
    expect(findings(testBaselineBody(ART), ctx())).toEqual([]);
  });

  it.each<[string, TaggedProfileScope]>([
    ['another target key', OTHER],
    ['a free-form host name', { kind: 'PUBLICATION', publication_id: 'host' }],
  ])('refuses a baseline whose publication_id is %s', (_name, scope) => {
    // The reviewed contract agrees with the candidate: only T1 refuses it.
    expect(
      findings(testBaselineBody(ART, { scope }), {
        ...ctx(),
        profile_contract: { ...testBaselineContract(), scope },
      }),
    ).toEqual(['PUBLICATION_SCOPE_NOT_TARGET_KEY']);
  });
});

describe('T1 at containment: only the PUBLICATION(target key) baseline resolves', () => {
  const cohortCtx = ctx(withPrePrincipalContract(testProfileContract()));
  const cohort = withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      cohort: { cohort_id: 'pilot', revision: 1 },
    }),
  );

  it('admits the cohort against the baseline with this target key', () => {
    expect(findings(cohort, cohortCtx, testBaselineBody(ART))).toEqual([]);
  });

  it.each<[string, Partial<ProfileManifestBody>]>([
    ["another target's key", { scope: OTHER }],
    [
      'a TENANT-scoped cohort-free stand-in',
      { scope: { kind: 'TENANT', tenant_id: 'tenant-1' } },
    ],
  ])('refuses the cohort when the baseline carries %s', (_name, over) => {
    expect(findings(cohort, cohortCtx, testBaselineBody(ART, over))).toEqual([
      'COHORT_BASELINE_UNRESOLVED',
    ]);
  });
});

describe('T1 at selection: a PUBLICATION row of another key never serves', () => {
  const trust = {
    policy,
    policy_digest: sha256Digest('policy'),
    artifact_manifest_digest: ART,
  };
  const row = (body: ProfileManifestBody): SelectableManifest => ({
    manifest_digest: manifestDigest(body),
    target_key: T,
    state: 'ENABLED',
    cohort: body.cohort,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: trust.policy_digest,
    artifact_manifest_digest: ART,
    manifest_bytes: signEnvelope(body, [signer]),
  });

  it('keeps the PUBLICATION row of this target key and a TENANT row; drops another key', () => {
    const own = row(testBaselineBody(ART));
    const tenant = row(testProfileBody(ART));
    const foreign = row(
      testBaselineBody(ART, { profile_manifest_id: 'x', scope: OTHER }),
    );
    expect(
      trustedSelectable([own, tenant, foreign], trust).map(
        (m) => m.manifest_digest,
      ),
    ).toEqual([own.manifest_digest, tenant.manifest_digest]);
  });
});
