/**
 * ADR-007 section 6 (TRUST-R2 text, D10-9): "admission checks that a cohort
 * manifest's enabled set contains the publication baseline's `PUBLICATION`
 * set". No sentence requires an enabled operation's catalogue scope kind to
 * equal the manifest's, so `OPERATION_SCOPE_MISMATCH` narrows by exactly that
 * set: a TENANT or SCHOOL cohort may list a `PUBLICATION` operation only when
 * it is in its resolved baseline's `PUBLICATION` set. Every other mismatch is
 * refused as before. Signed TEST manifests only; keys are generated per run.
 */
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { profileEvidenceFindings } from './profile-evidence-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  type ProfileAdmissionContract,
  type ProfileManifestBody,
  type TaggedProfileScope,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testPublicationScope,
  testSigner,
  withPrePrincipalContract,
  withPrePrincipalOps,
} from './testing/release-authority.fixtures';

const signer = testSigner('cohort-scope-profile-1');
const policy = testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]);
const ART = manifestDigest(testArtifactBody());
const ADMITTED = new Set([ART]);
const NOW = new Date('2026-06-01T00:00:00Z');
/** A catalogued `PUBLICATION` operation that the baseline does NOT list. */
const OTHER_PUBLICATION_OP = 'backend:GET /api/v1/public-notice';
const SCHOOL: TaggedProfileScope = {
  kind: 'SCHOOL',
  tenant_id: 'tenant-1',
  leaf_school_id: 'school-1',
};
const otherBinding = {
  catalogue_operation_id: OTHER_PUBLICATION_OP,
  requirement_id: 'BP-PUBLIC-NOTICE-001',
  acceptance_id: 'PUBLIC-NOTICE-AC-001',
  evidence_digest: sha256Digest('evidence'),
};

/** Reviewed contract for a cohort of `scope`; its own ops carry `kind`. */
function contractFor(
  scope: TaggedProfileScope,
  kind: TaggedProfileScope['kind'] = scope.kind,
): ProfileAdmissionContract {
  const c = withPrePrincipalContract(testProfileContract());
  return {
    ...c,
    scope,
    operation_scope_kinds: {
      ...c.operation_scope_kinds,
      ...Object.fromEntries(TEST_OPS.map((op) => [op, kind])),
      [OTHER_PUBLICATION_OP]: 'PUBLICATION',
    },
    operation_dependencies: {
      ...c.operation_dependencies,
      [OTHER_PUBLICATION_OP]: [],
    },
    credential_channels: {
      ...c.credential_channels,
      [OTHER_PUBLICATION_OP]: ['BFF_SESSION'],
    },
    bindings: [...c.bindings, otherBinding],
  };
}

const ctxFor = (contract: ProfileAdmissionContract): AdmissionContext => ({
  profile_contract: contract,
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: new Set([...TEST_CATALOGUE_IDS, OTHER_PUBLICATION_OP]),
  now: NOW,
});

/** A cohort listing its own operations and the baseline's three. */
const cohortBody = (over: Partial<ProfileManifestBody> = {}) =>
  withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      cohort: { cohort_id: 'pilot', revision: 1 },
      ...over,
    }),
  );
const withOther = (b: ProfileManifestBody): ProfileManifestBody => ({
  ...b,
  enabled_operations: [...b.enabled_operations, OTHER_PUBLICATION_OP],
  credential_channels: {
    ...b.credential_channels,
    [OTHER_PUBLICATION_OP]: ['BFF_SESSION'],
  },
  evidence_bindings: [...b.evidence_bindings, otherBinding],
});

const findings = (
  body: ProfileManifestBody,
  contract: ProfileAdmissionContract,
  baseline: ProfileManifestBody | null,
) => {
  const verdict = admitProfileManifest(
    signEnvelope(body, [signer]),
    ctxFor(contract),
    ADMITTED,
    null,
    baseline,
  );
  return verdict.ok ? [] : verdict.findings;
};

const BASELINE = testBaselineBody(ART);

describe("a cohort may list exactly its baseline's PUBLICATION set outside its own scope kind", () => {
  it.each<[string, TaggedProfileScope]>([
    ['TENANT', { kind: 'TENANT', tenant_id: 'tenant-1' }],
    ['SCHOOL', SCHOOL],
  ])(
    'admits a %s cohort that lists the three PUBLICATION operations of its baseline',
    (_name, scope) => {
      expect(
        findings(cohortBody({ scope }), contractFor(scope), BASELINE),
      ).toEqual([]);
    },
  );

  it("refuses a PUBLICATION operation that is not in the baseline's set", () => {
    expect(
      findings(
        withOther(cohortBody()),
        contractFor({ kind: 'TENANT', tenant_id: 'tenant-1' }),
        BASELINE,
      ),
    ).toEqual([`OPERATION_SCOPE_MISMATCH:${OTHER_PUBLICATION_OP}`]);
  });

  it('refuses a TENANT operation in a SCHOOL cohort and a SCHOOL operation in a TENANT cohort', () => {
    expect(
      findings(
        cohortBody({ scope: SCHOOL }),
        contractFor(SCHOOL, 'TENANT'),
        BASELINE,
      ),
    ).toEqual([
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[0]}`,
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[1]}`,
    ]);
    const tenant: TaggedProfileScope = {
      kind: 'TENANT',
      tenant_id: 'tenant-1',
    };
    expect(
      findings(cohortBody(), contractFor(tenant, 'SCHOOL'), BASELINE),
    ).toEqual([
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[0]}`,
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[1]}`,
    ]);
  });

  it('refuses a control-plane operation in a cohort, and an operation the contract gives no scope kind even if the baseline lists it', () => {
    const tenant: TaggedProfileScope = {
      kind: 'TENANT',
      tenant_id: 'tenant-1',
    };
    const controlOp = RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS[0];
    const withControl = cohortBody();
    withControl.enabled_operations.push(controlOp);
    expect(findings(withControl, contractFor(tenant), BASELINE)).toContain(
      `CONTROL_PLANE_OPERATION_IN_PROFILE:${controlOp}`,
    );
    const unkinded = contractFor(tenant);
    const kinds = { ...unkinded.operation_scope_kinds };
    delete kinds[TEST_PRE_PRINCIPAL_OPS[0]];
    expect(
      findings(
        cohortBody(),
        { ...unkinded, operation_scope_kinds: kinds },
        BASELINE,
      ),
    ).toEqual([`OPERATION_SCOPE_MISMATCH:${TEST_PRE_PRINCIPAL_OPS[0]}`]);
  });

  it('refuses any mismatch in the baseline manifest itself', () => {
    const publication = testPublicationScope();
    // A cohort-free candidate gets no exemption, whatever baseline is passed.
    expect(
      findings(
        withPrePrincipalOps(testProfileBody(ART, { scope: publication })),
        contractFor(publication, 'TENANT'),
        BASELINE,
      ),
    ).toEqual([
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[0]}`,
      `OPERATION_SCOPE_MISMATCH:${TEST_OPS[1]}`,
    ]);
    expect(
      findings(
        withPrePrincipalOps(testProfileBody(ART)),
        contractFor({ kind: 'TENANT', tenant_id: 'tenant-1' }),
        BASELINE,
      ),
    ).toEqual(
      TEST_PRE_PRINCIPAL_OPS.map((op) => `OPERATION_SCOPE_MISMATCH:${op}`),
    );
  });

  it('refuses every PUBLICATION operation of a cohort when no baseline resolves', () => {
    const tenant: TaggedProfileScope = {
      kind: 'TENANT',
      tenant_id: 'tenant-1',
    };
    expect(findings(cohortBody(), contractFor(tenant), null)).toEqual([
      'COHORT_BASELINE_UNRESOLVED',
    ]);
    // The scope rule on its own: with no resolved set nothing is exempt.
    expect(
      profileEvidenceFindings(
        cohortBody(),
        contractFor(tenant),
        TEST_CATALOGUE_DIGEST,
        NOW,
      ),
    ).toEqual(
      TEST_PRE_PRINCIPAL_OPS.map((op) => `OPERATION_SCOPE_MISMATCH:${op}`),
    );
  });
});
