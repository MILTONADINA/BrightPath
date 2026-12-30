// Feature 28 FR-003 (BP-COUNTRY-PROFILE-EVIDENCE-001): an operation outside
// the active profile is unreachable and undiscoverable through the offline
// pack manifest, the preload payload, the sync allowlist and the generated
// operation lists, each failing closed with the typed unavailable outcome.
// Synthetic Kenyan cohort fixture; no real cohort exists until LB-04-FACTS.
import {
  OFFLINE_RECOVERY_OPERATIONS,
  OFFLINE_RECOVERY_UNAVAILABLE,
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import { narrowPreloadScopeToAdmitted } from './offline-preload-scope.helper';
import {
  OfflineRecoveryIssuancePolicy,
  projectOfflinePackManifest,
} from './offline-recovery-issuance.helper';
import {
  OFFLINE_RECOVERY_ROUTES,
  admittedOfflineRecoveryRoutes,
} from './offline-recovery-routes.helper';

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

function input(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.pack.list', 'offline.preload'],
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

function prisma(countryCode: string) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: 'org-1', type: 'primary_day' }]),
    },
  };
}

describe('FR-003 admitted-only discovery', () => {
  it('projects a manifest issued under a wider profile down to admitted operations', async () => {
    const policy = new OfflineRecoveryIssuancePolicy(
      prisma('KE') as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.pack.list');
    expect(
      projectOfflinePackManifest(
        {
          operations: [
            'sync.replay',
            'offline.preload',
            'offline.preload',
            'x',
          ],
          file_count: 2,
        },
        policy,
        ctx,
      ),
    ).toEqual({ operations: ['offline.preload'], file_count: 2 });
    // A manifest without an operation list is left as issued.
    expect(projectOfflinePackManifest({ file_count: 1 }, policy, ctx)).toEqual({
      file_count: 1,
    });
  });

  it('lists only admitted operations for the preload allowlist', async () => {
    const policy = new OfflineRecoveryIssuancePolicy(
      prisma('KE') as never,
      input(),
      () => NOW,
    );
    const ctx = await policy.admit('t1', 'u1', 'offline.preload');
    expect(policy.filterOperations(OFFLINE_RECOVERY_OPERATIONS, ctx)).toEqual([
      'offline.pack.list',
      'offline.preload',
    ]);
    expect(
      policy.filterOperations(OFFLINE_RECOVERY_OPERATIONS, {
        ...ctx,
        keys: [],
      }),
    ).toEqual([]);
  });

  it('fails closed with the typed outcome for another country before any domain read', async () => {
    const db = prisma('UG');
    const policy = new OfflineRecoveryIssuancePolicy(
      db as never,
      input(),
      () => NOW,
    );
    const error = await policy.admit('t1', 'u1', 'offline.preload').then(
      () => null,
      (e: {
        code?: string;
        getStatus?: () => number;
        getResponse?: () => unknown;
      }) => e,
    );
    expect(error?.code).toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
    expect(error?.getStatus?.()).toBe(404);
    // Fixed copy, no profile or operation hint.
    expect(JSON.stringify(error?.getResponse?.())).not.toContain(PROFILE);
  });

  it('keeps the preload school predicate explicit and inside the admitted schools', () => {
    expect(
      narrowPreloadScopeToAdmitted({ tenantWide: true, organizationIds: [] }, [
        'org-1',
        'org-2',
      ]),
    ).toEqual({ tenantWide: false, organizationIds: ['org-1', 'org-2'] });
    expect(
      narrowPreloadScopeToAdmitted(
        { tenantWide: false, organizationIds: ['org-1', 'org-9'] },
        ['org-1'],
      ),
    ).toEqual({ tenantWide: false, organizationIds: ['org-1'] });
    expect(
      narrowPreloadScopeToAdmitted(
        { tenantWide: true, organizationIds: [] },
        [],
      ),
    ).toEqual({ tenantWide: false, organizationIds: [] });
  });

  it('projects the generated route list to admitted operations only', () => {
    const kenya = {
      countryCode: 'KE',
      institutionType: 'primary_day',
      profileId: PROFILE,
    };
    const uganda = { ...kenya, countryCode: 'UG' };
    expect(
      admittedOfflineRecoveryRoutes([kenya], NOW, input()).map(
        (r) => `${r.method} ${r.path}`,
      ),
    ).toEqual(['get /api/v1/lms/offline/packs', 'get /api/v1/offline/preload']);
    expect(admittedOfflineRecoveryRoutes([uganda], NOW, input())).toEqual([]);
    expect(admittedOfflineRecoveryRoutes([], NOW, input())).toEqual([]);
    // FIRST_SCHOOL_PORTAL_V1 (default, non-activating) lists none.
    expect(admittedOfflineRecoveryRoutes([kenya], NOW)).toEqual([]);
    // Every gate operation class has at least one published route.
    expect(new Set(OFFLINE_RECOVERY_ROUTES.map((r) => r.operation))).toEqual(
      new Set(OFFLINE_RECOVERY_OPERATIONS),
    );
  });
});
