// Feature 28 FR-001 (BP-COUNTRY-PROFILE-EVIDENCE-001): offline-recovery
// capability is admitted only for the exact approved country, institution
// variant, profile and operation set whose evidence cohort is recorded, and
// what is issued is stamped with that profile. Synthetic Kenyan cohort
// fixture; no real cohort exists until LB-04-FACTS.
import {
  OFFLINE_RECOVERY_UNAVAILABLE,
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  OfflineRecoveryIssuancePolicy,
  stampOfflinePackManifest,
} from './offline-recovery-issuance.helper';
import { resolveOfflinePackOrganization } from './offline-packs-scope.helper';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function input(
  overrides: Partial<OfflineRecoveryPolicyInput> = {},
): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.pack.create', 'offline.pack.download'],
      evidenceCohortId: COHORT.cohortId,
    },
    [COHORT],
    new Date('2026-11-01T00:00:00.000Z'),
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: verdict.tuples,
    cohorts: [COHORT],
    ...overrides,
  };
}

function prisma(schools: { organization_id: string; type: string }[]) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          schools.map((s) => ({
            role: 'teacher',
            organization_id: s.organization_id,
          })),
        ),
    },
    schools: { findMany: jest.fn().mockResolvedValue(schools) },
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string | null> {
  return promise.then(
    () => null,
    (e: { code?: string }) => e.code ?? 'untyped',
  );
}

describe('FR-001 offline pack profile stamp', () => {
  it('admits the exact tuple and stamps the issued manifest with the profile in force', async () => {
    const db = prisma([{ organization_id: 'org-1', type: 'primary_day' }]);
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.create');
    expect(ctx.stamp).toEqual({ profile_id: PROFILE, profile_generation: 3 });
    expect(ctx.organizationIds).toEqual(['org-1']);

    const manifest = stampOfflinePackManifest(
      {
        operations: ['offline.pack.download', 'sync.replay', 'unknown.op'],
        profile_id: 'CLIENT_CHOSEN',
        profile_generation: 99,
      },
      policy,
      ctx,
    );
    expect(manifest).toEqual({
      operations: ['offline.pack.download'],
      profile_id: PROFILE,
      profile_generation: 3,
    });
  });

  it('refuses an operation outside the recorded operation set', async () => {
    const db = prisma([{ organization_id: 'org-1', type: 'primary_day' }]);
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    await expect(
      codeOf(policy.admit('t1', 'u1', 'offline.preload')),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
    // No tuple for the operation: refused without any read.
    expect(db.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('refuses when any one of the actor schools is another institution variant', async () => {
    const db = prisma([
      { organization_id: 'org-1', type: 'primary_day' },
      { organization_id: 'org-2', type: 'university' },
    ]);
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    await expect(
      codeOf(policy.admit('t1', 'u1', 'offline.pack.create')),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
  });

  it('admits nothing under a non-activating input, whatever tuples it lists', async () => {
    const db = prisma([{ organization_id: 'org-1', type: 'primary_day' }]);
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input({ activating: false }),
      () => NOW,
    );
    await expect(
      codeOf(policy.admit('t1', 'u1', 'offline.pack.create')),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
  });

  it('treats a stale generation, another profile or a missing stamp as not current', async () => {
    const db = prisma([{ organization_id: 'org-1', type: 'primary_day' }]);
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.download');
    expect(
      policy.isCurrent({ profile_id: PROFILE, profile_generation: 3 }, ctx),
    ).toBe(true);
    for (const row of [
      { profile_id: PROFILE, profile_generation: 2 },
      { profile_id: 'OTHER', profile_generation: 3 },
      { profile_id: null, profile_generation: null },
      {},
    ]) {
      expect(policy.isCurrent(row, ctx)).toBe(false);
      expect(() => policy.assertCurrent(row, ctx)).toThrow(
        expect.objectContaining({ code: OFFLINE_RECOVERY_UNAVAILABLE.code }),
      );
    }
  });

  it('issues a pack only for one admitted leaf school, never tenant-wide', async () => {
    const one = {
      operation: 'offline.pack.create' as const,
      stamp: { profile_id: PROFILE, profile_generation: 3 },
      keys: [],
      organizationIds: ['org-1'],
    };
    const two = { ...one, organizationIds: ['org-1', 'org-2'] };
    expect(resolveOfflinePackOrganization(one, undefined)).toBe('org-1');
    expect(resolveOfflinePackOrganization(two, 'org-2')).toBe('org-2');
    expect(() => resolveOfflinePackOrganization(two, undefined)).toThrow(
      expect.objectContaining({ code: 'VALIDATION.FIELD_INVALID' }),
    );
    expect(() => resolveOfflinePackOrganization(one, 'org-foreign')).toThrow(
      expect.objectContaining({ code: 'VALIDATION.FIELD_INVALID' }),
    );
  });
});
