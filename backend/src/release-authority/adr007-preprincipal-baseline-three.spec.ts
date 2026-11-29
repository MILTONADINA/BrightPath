/**
 * ADR-007 section 6, T3 (ii): "the baseline and every cohort manifest each
 * list all three" (sign-in, refresh and logout). A cohort-free `PUBLICATION`
 * baseline manifest whose enabled set lacks any of them is refused admission.
 * The three come from the catalogue vocabulary's closed pre-principal id list.
 * Signed TEST manifests only; keys are generated per run.
 */
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { PRE_PRINCIPAL_MANIFEST_IDS } from './release-authority-pre-principal.helper';
import type { ProfileManifestBody } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBaselineBody,
  testBaselineContract,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
} from './testing/release-authority.fixtures';

const signer = testSigner('baseline-three-profile-1');
const ART = manifestDigest(testArtifactBody());
const ctx: AdmissionContext = {
  profile_contract: testBaselineContract(),
  policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const findings = (body: ProfileManifestBody) => {
  const verdict = admitProfileManifest(
    signEnvelope(body, [signer]),
    ctx,
    new Set([ART]),
    null,
  );
  return verdict.ok ? [] : verdict.findings;
};
/** The baseline with `missing` dropped from every operation-keyed field. */
const without = (...missing: string[]): ProfileManifestBody => {
  const full = testBaselineBody(ART);
  return {
    ...full,
    enabled_operations: full.enabled_operations.filter(
      (op) => !missing.includes(op),
    ),
    credential_channels: Object.fromEntries(
      Object.entries(full.credential_channels).filter(
        ([op]) => !missing.includes(op),
      ),
    ),
    evidence_bindings: full.evidence_bindings.filter(
      (b) => !missing.includes(b.catalogue_operation_id),
    ),
  };
};

describe('the PUBLICATION baseline lists sign-in, refresh and logout', () => {
  it("checks the execution ids of the catalogue vocabulary's closed id list", () => {
    expect(TEST_PRE_PRINCIPAL_OPS).toBe(PRE_PRINCIPAL_MANIFEST_IDS);
    expect([...PRE_PRINCIPAL_MANIFEST_IDS]).toEqual([
      'backend:POST /api/v1/auth/web-session/login',
      'backend:POST /api/v1/auth/web-session/refresh',
      'backend:POST /api/v1/auth/web-session/logout',
    ]);
  });

  it('admits a baseline that lists all three', () => {
    expect(findings(testBaselineBody(ART))).toEqual([]);
  });

  it.each([...PRE_PRINCIPAL_MANIFEST_IDS])(
    'refuses a baseline that lacks %s',
    (op) => {
      expect(findings(without(op))).toEqual([
        `BASELINE_PRE_PRINCIPAL_MISSING:${op}`,
      ]);
    },
  );

  it('refuses a baseline that lacks two of them, naming each', () => {
    const [login, refresh] = PRE_PRINCIPAL_MANIFEST_IDS;
    expect(findings(without(login, refresh))).toEqual([
      `BASELINE_PRE_PRINCIPAL_MISSING:${login}`,
      `BASELINE_PRE_PRINCIPAL_MISSING:${refresh}`,
    ]);
  });

  it('does not apply to a cohort-free manifest outside PUBLICATION scope (it is not a baseline)', () => {
    const tenant = admitProfileManifest(
      signEnvelope(testProfileBody(ART), [signer]),
      { ...ctx, profile_contract: testProfileContract() },
      new Set([ART]),
      null,
    );
    expect(tenant.ok ? [] : tenant.findings).toEqual([]);
  });
});
