/**
 * ADR-007 section 6, T3 (iii): "a cohort manifest whose enabled set lacks any
 * of the three is refused admission". With containment (the cohort contains
 * the baseline's `PUBLICATION` set) and T3 (ii) (the baseline lists all
 * three) this is one rule; a stored baseline that does not list the three
 * does not resolve, so no cohort is admitted against it. Signed TEST
 * manifests only; keys are generated per run.
 */
import { PRE_PRINCIPAL_OPERATION_IDS } from '../common/release-operation-authentication-class.helper';
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ProfileManifestBody } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const signer = testSigner('cohort-three-profile-1');
const ART = manifestDigest(testArtifactBody());
const ctx: AdmissionContext = {
  profile_contract: withPrePrincipalContract(testProfileContract()),
  policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const cohort = (): ProfileManifestBody =>
  withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      cohort: { cohort_id: 'pilot', revision: 1 },
    }),
  );
/** `body` with `missing` dropped from every operation-keyed field. */
const without = (
  body: ProfileManifestBody,
  ...missing: string[]
): ProfileManifestBody => ({
  ...body,
  enabled_operations: body.enabled_operations.filter(
    (op) => !missing.includes(op),
  ),
  credential_channels: Object.fromEntries(
    Object.entries(body.credential_channels).filter(
      ([op]) => !missing.includes(op),
    ),
  ),
  evidence_bindings: body.evidence_bindings.filter(
    (b) => !missing.includes(b.catalogue_operation_id),
  ),
});
const findings = (body: ProfileManifestBody, baseline: ProfileManifestBody) => {
  const verdict = admitProfileManifest(
    signEnvelope(body, [signer]),
    ctx,
    new Set([ART]),
    null,
    baseline,
  );
  return verdict.ok ? [] : verdict.findings;
};

describe('a cohort manifest lacking sign-in, refresh or logout is refused admission', () => {
  const baseline = testBaselineBody(ART);

  it('admits a cohort that lists all three', () => {
    expect(findings(cohort(), baseline)).toEqual([]);
  });

  it.each([...PRE_PRINCIPAL_OPERATION_IDS])(
    'refuses a cohort that lacks %s',
    (op) => {
      expect(findings(without(cohort(), op), baseline)).toEqual([
        `COHORT_BASELINE_NOT_CONTAINED:${op}`,
      ]);
    },
  );

  it('refuses a cohort lacking the three even against a stored baseline that lacks them too', () => {
    // A baseline admitted before T3 (ii) was enforced does not resolve.
    const legacy = without(baseline, ...PRE_PRINCIPAL_OPERATION_IDS.slice(1));
    expect(
      findings(
        without(cohort(), ...PRE_PRINCIPAL_OPERATION_IDS.slice(1)),
        legacy,
      ),
    ).toEqual(['COHORT_BASELINE_UNRESOLVED']);
  });
});
