/**
 * Feature 08 FR-009 (INV-TENANCY-001, ADR-006, ADR-007 D-CP-8). Profile and
 * cohort reads carry explicit tenant (and school-leaf) predicates, and a
 * cohort membership change is a control-plane transition with its own
 * signature authorization and revision receipt whose scope is the
 * server-derived deployment target, never a caller-selected one.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  manifestDigest,
  type AdmissionContext,
} from '../release-authority/manifest-admission.helper';
import {
  canonicalJson,
  sha256Digest,
} from '../release-authority/release-authority-canonical.helper';
import { readCohortAssignments } from '../release-authority/release-authority-cohort-read.helper';
import { commitCohortChange } from '../release-authority/release-authority-cohort-change.helper';
import { COHORT_CHANGE_SCHEMA } from '../release-authority/release-authority-control-document.helper';
import { deploymentTargetKey } from '../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testBaselineBody,
  testPolicy,
  testProfileBody,
  testSigner,
  withPrePrincipalOps,
} from '../release-authority/testing/release-authority.fixtures';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { ProfileClaimsService } from './profile-claims.service';
import { findActiveCohortKey } from './release-control-read.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

const T = deploymentTargetKey(TEST_TARGET);
const owner = testSigner('fr009-online-owner');
const profiler = testSigner('fr009-profile-signer');
const ctx: AdmissionContext = {
  policy: testPolicy([
    { signer: owner, roles: ['OWNER_APPROVER'] },
    { signer: profiler, roles: ['PROFILE_SIGNER'] },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const TENANT = '10000000-0000-4000-8000-00000000000a';
const SCHOOL = '20000000-0000-4000-8000-00000000000a';
const NOW = new Date('2026-06-02T00:00:00Z');
const ART = sha256Digest('artifact');
const members = canonicalJson([{ school_id: null, tenant_id: TENANT }]);
const changeDoc = (
  overrides: Record<string, unknown>,
  signers: ReturnType<typeof testSigner>[],
) =>
  signEnvelope(
    {
      schema: COHORT_CHANGE_SCHEMA,
      target_key: T,
      cohort_id: 'pilot',
      expected_revision: 0,
      new_revision: 1,
      membership_digest: sha256Digest(members),
      ...overrides,
    },
    signers,
  );

/**
 * ADR-007 section 6 (D10-3): the baseline is the cohort-free ENABLED
 * PUBLICATION manifest listing the three pre-principal operations; the staged
 * pilot lists the same three and nothing more (not widening).
 */
function liveProfiles() {
  const baseline = testBaselineBody(ART);
  const pilot = withPrePrincipalOps(
    testProfileBody(ART, {
      profile_manifest_id: 'pilot',
      sequence: 2,
      cohort: { cohort_id: 'pilot', revision: 1 },
      enabled_operations: [],
    }),
  );
  return [
    [baseline, 'ENABLED'],
    [pilot, 'STAGED'],
  ].map(([body, state]) => {
    const b = body as typeof baseline;
    return {
      activation: { manifest_digest: manifestDigest(b), target_key: T, state },
      manifest: {
        manifest_digest: manifestDigest(b),
        kind: 'PROFILE',
        cohort_id: b.cohort?.cohort_id ?? null,
        cohort_revision: b.cohort?.revision ?? null,
        effective_from: new Date(b.effective_from),
        effective_to: new Date(b.effective_to),
        enabled_operations: b.enabled_operations,
        sequence: BigInt(b.sequence),
        policy_digest: ctx.policy_digest,
        artifact_manifest_digest: ART,
        manifest_bytes: signEnvelope(b, [profiler]),
      },
    };
  });
}

type Row = Record<string, unknown>;
function controlTx() {
  const live = liveProfiles();
  const db = {
    fence: {
      target_key: T,
      generation: 5n,
      last_transition_at: new Date('2026-06-01Z'),
    } as Row,
    revisions: [] as Row[],
    written: [] as Row[],
  };
  const models: Record<string, Record<string, (...a: never[]) => unknown>> = {
    release_authority_cohort_revisions: {
      findUnique: async () => null,
      findFirst: async () => null,
      create: async ({ data }: { data: Row }) => {
        db.revisions.push(data);
        return data;
      },
    },
    release_authority_fences: {
      findUnique: async () => ({ ...db.fence }),
      updateMany: async ({ data }: { data: Row }) => {
        Object.assign(db.fence, data);
        return { count: 1 };
      },
    },
    release_authority_activations: {
      findMany: async () => live.map((l) => l.activation),
    },
    release_authority_manifests: {
      findMany: async () => live.map((l) => l.manifest),
    },
    release_authority_key_revocations: { findMany: async () => [] },
    release_authority_cohort_assignments: {
      createMany: async ({ data }: { data: Row[] }) => {
        db.written.push(...data);
        return { count: data.length };
      },
    },
  };
  const tx = {
    ...models,
    $queryRaw: async (sql: TemplateStringsArray) =>
      sql.join('?').includes('now()') ? [{ now: NOW }] : [],
  } as never;
  return { db, tx };
}

describe('feature 08 FR-009 NOT_PROVEN (the feature 08 cohort_members table has no membership write path; the signed transition proven here writes only ADR-007 release_authority_cohort_assignments rows; see INV-TENANCY-001.FR-009.proof.spec.ts) cohort scope and membership change', () => {
  it('INV-TENANCY-001 FR-009 NOT_PROVEN (the feature 08 cohort_members table has no membership write path; the signed transition proven here writes only ADR-007 release_authority_cohort_assignments rows; see INV-TENANCY-001.FR-009.proof.spec.ts): profile and cohort reads predicate the verified tenant and school leaf; a cohort membership change is a signed control-plane transition with a receipt on the server-derived target, never caller-selected scope', async () => {
    // Reads: explicit tenant predicates (feature 08 tables) and tenant + leaf
    // predicates (ADR-007 assignment rows).
    const prisma = cohortProfilesPrismaDouble();
    await new ProfileClaimsService(prisma as never).claimsForTenant(TENANT);
    await findActiveCohortKey(prisma as never, TENANT);
    expect(
      prisma.cohort_members.findFirst.mock.calls.map((c) => c[0].where),
    ).toEqual([
      { tenant_id: TENANT, status: 'ACTIVE' },
      { tenant_id: TENANT, status: 'ACTIVE' },
    ]);
    const reads = {
      release_authority_cohort_assignments: {
        findFirst: jest.fn().mockResolvedValue({ generation: 3n }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    await readCohortAssignments(reads as never, T, TENANT, SCHOOL);
    expect(
      reads.release_authority_cohort_assignments.findFirst.mock.calls.map(
        (c) => c[0].where,
      ),
    ).toEqual([
      { target_key: T, tenant_id: TENANT, school_id: SCHOOL },
      { target_key: T, tenant_id: TENANT, school_id: null },
    ]);
    expect(
      reads.release_authority_cohort_assignments.findMany.mock.calls.map(
        (c) => c[0].where,
      ),
    ).toEqual([
      { target_key: T, tenant_id: TENANT, school_id: SCHOOL, generation: 3n },
      { target_key: T, tenant_id: TENANT, school_id: null, generation: 3n },
    ]);

    // Own authorization: a tenant grant never confers the control-plane cohort capability.
    const access = new CohortProfilesAccessService({
      platformGranted: jest.fn().mockResolvedValue(true),
      tenantGranted: jest.fn().mockResolvedValue(true),
    });
    await expect(
      access.requireTenant(TENANT, 'actor', 'release.cohort.read'),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });

    // Unsigned (session-only) change: refused, nothing written, fence unmoved.
    const unsigned = controlTx();
    expect(
      await commitCohortChange(
        unsigned.tx,
        changeDoc({}, []),
        members,
        ctx,
        'operator-1',
      ),
    ).toMatchObject({ outcome: 'REFUSED', code: 'OWNER_SIGNATURE_REQUIRED' });
    expect(unsigned.db.revisions).toEqual([]);
    expect(unsigned.db.written).toEqual([]);
    expect(unsigned.db.fence).toMatchObject({ generation: 5n });

    // Caller-selected scope: a correctly signed document naming another target is refused.
    const foreign = controlTx();
    const refused = await commitCohortChange(
      foreign.tx,
      changeDoc({ target_key: 'vercel:p:prod' }, [owner]),
      members,
      ctx,
      'operator-1',
    );
    expect(refused).toMatchObject({
      outcome: 'REFUSED',
      code: 'DOCUMENT_INVALID',
    });
    expect(refused.outcome === 'REFUSED' && refused.findings).toContain(
      'TARGET_NOT_BOUND',
    );
    expect(foreign.db.written).toEqual([]);

    // Authorized change: receipt (digest, signer, effect id) and assignment rows on the server target only.
    const run = controlTx();
    const bytes = changeDoc({}, [owner]);
    const ok = await commitCohortChange(
      run.tx,
      bytes,
      members,
      ctx,
      'operator-1',
    );
    expect(ok).toMatchObject({
      outcome: 'COMMITTED',
      revision: 1,
      generation: 6n,
    });
    expect(run.db.revisions).toEqual([
      expect.objectContaining({
        target_key: T,
        cohort_id: 'pilot',
        revision: 1,
        document_digest: sha256Digest(bytes),
        signer_key_ids: [owner.key_id],
        actor_ref: 'operator-1',
        effect_id: ok.outcome === 'COMMITTED' ? ok.effect_id : 'missing',
      }),
    ]);
    expect(run.db.written).toEqual([
      expect.objectContaining({
        target_key: T,
        tenant_id: TENANT,
        school_id: null,
        cohort_id: 'pilot',
        revision: 1,
      }),
    ]);
  });
});
