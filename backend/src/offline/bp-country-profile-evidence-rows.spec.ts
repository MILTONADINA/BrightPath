// Feature 28 rows FR-001..FR-006 (BP-COUNTRY-PROFILE-EVIDENCE-001). Synthetic
// Kenyan cohort fixture; only Prisma reads are faked, the policy is real.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  OFFLINE_RECOVERY_OPERATIONS,
  OFFLINE_RECOVERY_UNAVAILABLE,
  OFFLINE_RECOVERY_POLICY_INPUT,
  decideAdmission,
  evaluateSupportClaim,
  filterAdmittedOperations,
  offlineBoundaryStatement,
  resolveOperationLink,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  OfflineRecoveryIssuancePolicy,
  stampOfflinePackManifest,
} from './offline-recovery-issuance.helper';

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
const KEY = {
  countryCode: 'KE',
  institutionType: 'primary_day',
  profileId: PROFILE,
};

function input(): OfflineRecoveryPolicyInput {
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
  };
}

function prisma(country: string, schoolType = 'primary_day') {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: country }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: 'org-1', type: schoolType }]),
    },
  };
}

const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: { code?: string }) => e.code ?? 'untyped',
  );

describe('BP-COUNTRY-PROFILE-EVIDENCE-001 rows', () => {
  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-001: admits only the exact tuple and names operation set and cohort', async () => {
    const policy = new OfflineRecoveryIssuancePolicy(
      prisma('KE') as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.create');
    expect(ctx.stamp).toEqual({ profile_id: PROFILE, profile_generation: 3 });
    expect(
      input().tuples.map((t) => [t.operation, t.evidenceCohortId]),
    ).toEqual([
      ['offline.pack.create', COHORT.cohortId],
      ['offline.pack.download', COHORT.cohortId],
    ]);
    await expect(
      codeOf(policy.admit('t1', 'u1', 'offline.preload')),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
    const noCohort = evaluateSupportClaim(
      {
        profileId: PROFILE,
        countryCode: 'KE',
        institutionType: 'primary_day',
        operations: ['offline.preload'],
        evidenceCohortId: '',
      },
      [COHORT],
      new Date('2026-11-01T00:00:00.000Z'),
      3,
      NOW,
    );
    expect(noCohort.accepted).toBe(false);
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-002: a Kenyan pass admits nothing for another country or institution variant', async () => {
    const policy = (p: ReturnType<typeof prisma>) =>
      new OfflineRecoveryIssuancePolicy(p as never, input(), () => NOW);
    await expect(
      codeOf(policy(prisma('UG')).admit('t1', 'u1', 'offline.pack.create')),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
    await expect(
      codeOf(
        policy(prisma('KE', 'university')).admit(
          't1',
          'u1',
          'offline.pack.create',
        ),
      ),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
    const tuples = input().tuples;
    for (const other of [
      { ...KEY, countryCode: 'UG' },
      { ...KEY, institutionType: 'university' },
    ]) {
      expect(
        decideAdmission(tuples, [COHORT], other, 'offline.pack.create', NOW),
      ).toEqual({
        admitted: false,
        reason: 'tuple_absent',
      });
    }
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-003: an unadmitted operation is unreachable via links, manifests and lists', async () => {
    const { tuples } = input();
    expect(
      resolveOperationLink('offline.preload', tuples, [COHORT], KEY, NOW),
    ).toEqual({
      available: false,
      outcome: OFFLINE_RECOVERY_UNAVAILABLE,
    });
    expect(
      resolveOperationLink('no.such.op', tuples, [COHORT], KEY, NOW),
    ).toEqual({
      available: false,
      outcome: OFFLINE_RECOVERY_UNAVAILABLE,
    });
    expect(
      filterAdmittedOperations(
        [...OFFLINE_RECOVERY_OPERATIONS, 'x'],
        (o) => o,
        tuples,
        [COHORT],
        KEY,
        NOW,
      ),
    ).toEqual(['offline.pack.create', 'offline.pack.download']);
    const policy = new OfflineRecoveryIssuancePolicy(
      prisma('KE') as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.download');
    expect(
      stampOfflinePackManifest(
        { operations: ['offline.preload', 'sync.replay'] },
        policy,
        ctx,
      ).operations,
    ).toEqual([]);
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-004: the unsupported-country requirement stays in the register with unmet evidence', () => {
    const lines = readFileSync(
      join(
        __dirname,
        '../common/fixtures/bp-country-profile-evidence-001.register.csv',
      ),
      'utf8',
    )
      .split(/\r?\n/)
      .filter(Boolean);
    const header = lines[0].split(',');
    const row = lines
      .slice(1)
      .map((l) => l.split(','))
      .find(
        (c) =>
          c[header.indexOf('requirement_id')] ===
          'BP-COUNTRY-PROFILE-EVIDENCE-001',
      );
    expect(row).toBeDefined();
    expect(row?.[header.indexOf('profile_id')]).toBe(
      'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    );
    const pending = header
      .filter((h) => /^BP_GLOBAL_AC_0(0[1-9]|1[0-2])$/.test(h))
      .map((h) => row?.[header.indexOf(h)]);
    expect(pending).toHaveLength(12);
    expect(pending.every((v) => v === 'PENDING')).toBe(true);
    // Admission of one profile never removes the requirement: V1 admits nothing yet row stays.
    expect(OFFLINE_RECOVERY_POLICY_INPUT.tuples).toHaveLength(0);
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-005: the profile is derived from the tenant record, never from the client', async () => {
    const db = prisma('KE');
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    // admit() accepts only tenant, actor and operation: no client country input exists.
    expect(policy.admit.length).toBe(3);
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.create');
    expect(ctx.keys).toEqual([KEY]);
    expect(JSON.stringify(db.tenants.findUnique.mock.calls[0][0])).toContain(
      't1',
    );
    const other = prisma('UG');
    await expect(
      codeOf(
        new OfflineRecoveryIssuancePolicy(
          other as never,
          input(),
          () => NOW,
        ).admit('t1', 'u1', 'offline.pack.create'),
      ),
    ).resolves.toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-006: the boundary statement says none without a portion and names the cohort otherwise', () => {
    const none = offlineBoundaryStatement(
      OFFLINE_RECOVERY_POLICY_INPUT,
      KEY,
      NOW,
    );
    expect(none.offlineCapablePortion).toBe('none');
    expect(none.recoveryPoint).toBe('none');
    expect(none.evidenceCohortIds).toEqual([]);
    const some = offlineBoundaryStatement(input(), KEY, NOW);
    expect(some.offlineCapablePortion).toEqual([
      'offline.pack.create',
      'offline.pack.download',
    ]);
    expect(some.evidenceCohortIds).toEqual([COHORT.cohortId]);
    expect(
      offlineBoundaryStatement(input(), { ...KEY, countryCode: 'UG' }, NOW)
        .offlineCapablePortion,
    ).toBe('none');
  });
});
