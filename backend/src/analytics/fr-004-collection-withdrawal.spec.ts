import { ConflictException } from '@nestjs/common';
import {
  AnalyticsCollectionPolicyService,
  CollectionScope,
  CollectionPolicyStore,
  CollectionVersion,
  CollectionVersionWrite,
} from './analytics-collection-policy.service';
import { AnalyticsCollectionPolicyController } from './analytics-collection-policy.controller';
import { WithdrawalPurgeStep } from './lms-analytics-policy-guard.helper';
import {
  IndicatorDefinitionFacts,
  ParticipationSource,
  SourceReading,
} from './participation-indicator.helper';
import {
  IndicatorScope,
  ParticipationIndicatorStore,
  ParticipationIndicatorsService,
} from './participation-indicators.service';
import { CollectionAvailability } from './lms-analytics-policy-guard.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '70000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '70000000-0000-4000-8000-00000000000b';
const ADMIN = '40000000-0000-4000-8000-000000000001';
const CLASS = '90000000-0000-4000-8000-000000000001';
const LEARNER = 'a0000000-0000-4000-8000-000000000011';
const DEFINITION_ID = 'd0000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-11-10T09:00:00Z');
const WINDOW = {
  from: new Date('2026-10-01T00:00:00Z'),
  to: new Date('2026-11-01T00:00:00Z'),
};
const SCOPE: CollectionScope = { tenantId: TENANT, organizationId: SCHOOL_A };

/** In-memory collection policy store with the same predicates as the Prisma store. */
function policyStore() {
  const versions: (CollectionVersion & { organizationId: string })[] = [];
  const commits: {
    row: CollectionVersionWrite;
    plan: WithdrawalPurgeStep[];
  }[] = [];
  const store: CollectionPolicyStore = {
    findLatest: jest.fn(async (scope, code) => {
      const rows = versions
        .filter(
          (v) =>
            v.organizationId === scope.organizationId &&
            v.collectionCode === code,
        )
        .sort((a, b) => b.versionNo - a.versionNo);
      return rows[0] ?? null;
    }),
    findByIntent: jest.fn(async (scope, intentId) => {
      return (
        versions.find(
          (v) =>
            v.organizationId === scope.organizationId &&
            v.intentId === intentId,
        ) ?? null
      );
    }),
    commitVersion: jest.fn(async (scope, row, plan) => {
      commits.push({ row, plan });
      versions.push({
        id: row.id,
        collectionCode: row.collectionCode,
        versionNo: row.versionNo,
        state: row.state,
        policyRef: row.policyRef,
        intentId: row.intentId,
        organizationId: scope.organizationId,
      });
      const purged: Record<string, number> = {};
      for (const step of plan) purged[step.projection] = 0;
      return purged;
    }),
  };
  return { store, commits, versions };
}

/** Indicator store that records every value write; availability is injected. */
function indicatorStore(availability: () => CollectionAvailability) {
  const saved: unknown[] = [];
  const definition: IndicatorDefinitionFacts = {
    id: DEFINITION_ID,
    code: 'PARTICIPATION_COUNTS',
    version: 2,
    inputs: ['submissions_on_time'],
    windowDays: 31,
    formulaRef: 'raw_count_sum',
    permittedUse: 'staff_review_only',
    approvedBy: ADMIN,
    effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    effectiveTo: null,
  };
  const store: ParticipationIndicatorStore = {
    isStaffAssignedToClass: async () => true,
    collectionAvailability: async () => availability(),
    findDefinition: async () => definition,
    findClassLearnerIds: async () => [LEARNER],
    readSource: async (
      _scope: IndicatorScope,
      _student: string,
      _source: ParticipationSource,
      _window: { start: Date; end: Date },
    ): Promise<SourceReading> => ({ status: 'PRESENT', count: 3 }),
    saveIndicatorValue: jest.fn(async (_scope, row) => {
      saved.push(row);
      return 'v-1';
    }),
  };
  return { store, saved };
}

describe('FR-004 collection withdrawal (feature 63)', () => {
  it('FR-004 refuses collection until a school policy version is configured (no default)', async () => {
    const { store: pStore } = policyStore();
    const policy = new AnalyticsCollectionPolicyService(pStore);
    const { store, saved } = indicatorStore(() => 'NOT_CONFIGURED');
    const indicators = new ParticipationIndicatorsService(store);

    expect(await policy.availability(SCOPE)).toBe('NOT_CONFIGURED');
    await expect(
      indicators.readClassIndicators(
        { tenantId: TENANT, organizationId: SCHOOL_A },
        ADMIN,
        {
          classId: CLASS,
          definitionId: DEFINITION_ID,
          ...WINDOW,
          limit: 10,
          cursor: null,
        },
        NOW,
      ),
    ).rejects.toMatchObject({
      response: { code: 'ANALYTICS.COLLECTION.NOT_CONFIGURED' },
    });
    expect(saved).toHaveLength(0);
  });

  it('FR-004 withdrawal appends a WITHDRAWN version and plans DELETE for copies and RECONCILE for recognition in one commit', async () => {
    const { store: pStore, commits } = policyStore();
    const policy = new AnalyticsCollectionPolicyService(pStore);
    await policy.configure(SCOPE, ADMIN, {
      intentId: 'i-configure',
      collectionCode: 'participation.indicators',
      policyRef: 'school-policy-v1',
    });

    const result = await policy.withdraw(SCOPE, ADMIN, {
      intentId: 'i-withdraw',
      collectionCode: 'participation.indicators',
      policyRef: 'withdrawal-2026-11-10',
    });

    expect(result).toMatchObject({
      versionNo: 2,
      state: 'WITHDRAWN',
      replayed: false,
    });
    const withdrawal = commits[1];
    expect(withdrawal.row.state).toBe('WITHDRAWN');
    expect(withdrawal.plan).toEqual([
      { projection: 'participation_indicator_values', action: 'DELETE' },
      { projection: 'participation_contests', action: 'DELETE' },
      { projection: 'support_cues', action: 'DELETE' },
      { projection: 'recognition_awards', action: 'RECONCILE' },
      { projection: 'recognition_audience_history', action: 'RECONCILE' },
    ]);
    expect(await policy.availability(SCOPE)).toBe('WITHDRAWN');
  });

  it('FR-004 a replayed withdrawal intent returns the same version and does not purge twice', async () => {
    const { store: pStore, commits } = policyStore();
    const policy = new AnalyticsCollectionPolicyService(pStore);
    await policy.configure(SCOPE, ADMIN, {
      intentId: 'i-configure',
      collectionCode: 'participation.indicators',
      policyRef: 'school-policy-v1',
    });
    const command = {
      intentId: 'i-withdraw',
      collectionCode: 'participation.indicators',
      policyRef: 'withdrawal-2026-11-10',
    };
    const first = await policy.withdraw(SCOPE, ADMIN, command);
    const replay = await policy.withdraw(SCOPE, ADMIN, command);

    expect(replay).toMatchObject({
      versionNo: first.versionNo,
      state: 'WITHDRAWN',
      replayed: true,
    });
    expect(commits.filter((c) => c.row.state === 'WITHDRAWN')).toHaveLength(1);
  });

  it('FR-004 refuses a withdrawal when no ACTIVE version exists', async () => {
    const { store: pStore, commits } = policyStore();
    const policy = new AnalyticsCollectionPolicyService(pStore);
    await expect(
      policy.withdraw(SCOPE, ADMIN, {
        intentId: 'i-withdraw',
        collectionCode: 'participation.indicators',
        policyRef: 'withdrawal',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(commits).toHaveLength(0);
  });

  it('FR-004 after withdrawal the indicator read stops before any value is written', async () => {
    const { store: pStore } = policyStore();
    const policy = new AnalyticsCollectionPolicyService(pStore);
    await policy.configure(SCOPE, ADMIN, {
      intentId: 'i-configure',
      collectionCode: 'participation.indicators',
      policyRef: 'school-policy-v1',
    });
    await policy.withdraw(SCOPE, ADMIN, {
      intentId: 'i-withdraw',
      collectionCode: 'participation.indicators',
      policyRef: 'withdrawal',
    });
    const { store, saved } = indicatorStore(() => 'WITHDRAWN');
    const indicators = new ParticipationIndicatorsService(store);

    await expect(
      indicators.readClassIndicators(
        { tenantId: TENANT, organizationId: SCHOOL_A },
        ADMIN,
        {
          classId: CLASS,
          definitionId: DEFINITION_ID,
          ...WINDOW,
          limit: 10,
          cursor: null,
        },
        NOW,
      ),
    ).rejects.toMatchObject({
      response: { code: 'ANALYTICS.COLLECTION.WITHDRAWN' },
    });
    expect(saved).toHaveLength(0);
  });

  it('FR-004 the withdrawal route refuses a caller with several school rows before any write', async () => {
    const { store: pStore, commits } = policyStore();
    const controller = new AnalyticsCollectionPolicyController(
      new AnalyticsCollectionPolicyService(pStore),
    );
    const req = {
      user: { sub: ADMIN, tenant_id: TENANT },
      capabilityGrants: {
        'analytics.participation.collection_policy.manage': {
          tenantWide: false,
          organizationIds: [SCHOOL_A, SCHOOL_B],
        },
      },
    } as never;
    await expect(
      controller.withdraw(
        {
          intent_id: '50000000-0000-4000-8000-000000000001',
          collection_code: 'participation.indicators',
          policy_ref: 'withdrawal',
        },
        req,
      ),
    ).rejects.toMatchObject({ response: { code: 'ANALYTICS.LEAF_REQUIRED' } });
    expect(commits).toHaveLength(0);
  });
});
