import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  AnalyticsCollectionPolicyService,
  CollectionPolicyStore,
  CollectionScope,
  CollectionVersion,
  CollectionVersionWrite,
} from './analytics-collection-policy.service';
import {
  AnalyticsFieldDenialCounter,
  WithdrawalPurgeStep,
  assertAnalyticsResponseShape,
} from './lms-analytics-policy-guard.helper';
import { INDICATOR_VALUE_ALLOWLIST } from './lms-analytics-recognition.helper';
import {
  IndicatorDefinitionFacts,
  ParticipationSource,
  SourceReading,
} from './participation-indicator.helper';
import {
  ContestRow,
  ContestScope,
  ParticipationContestStore,
  ParticipationContestsService,
} from './participation-contests.service';
import {
  IndicatorScope,
  ParticipationIndicatorStore,
  ParticipationIndicatorsService,
} from './participation-indicators.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const CLASS = '90000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const HEAVY = 'a0000000-0000-4000-8000-000000000001';
const LIGHT = 'a0000000-0000-4000-8000-000000000002';
const DEFINITION_ID = 'd0000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-11-10T09:00:00Z');
const FROM = new Date('2026-10-01T00:00:00Z');
const TO = new Date('2026-11-01T00:00:00Z');
const SCOPE: IndicatorScope = { tenantId: TENANT, organizationId: ORG };

function definition(
  over: Partial<IndicatorDefinitionFacts> = {},
): IndicatorDefinitionFacts {
  return {
    id: DEFINITION_ID,
    code: 'PARTICIPATION_COUNTS',
    version: 3,
    inputs: ['submissions_on_time', 'forum_posts'],
    windowDays: 31,
    formulaRef: 'raw_count_sum',
    permittedUse: 'staff_review_only',
    approvedBy: '40000000-0000-4000-8000-000000000009',
    effectiveFrom: new Date('2026-09-01T00:00:00Z'),
    effectiveTo: null,
    ...over,
  };
}

/** DB boundary only: the unit under test is ParticipationIndicatorsService. */
function indicatorStore(
  def: IndicatorDefinitionFacts,
  availability: () => 'ACTIVE' | 'WITHDRAWN' | 'NOT_CONFIGURED' = () =>
    'ACTIVE',
) {
  const saved: unknown[] = [];
  const reads: string[] = [];
  const readings: Record<string, SourceReading> = {
    [`${HEAVY}|submissions_on_time`]: { status: 'PRESENT', count: 4 },
    [`${HEAVY}|forum_posts`]: { status: 'PRESENT', count: 120 },
    [`${LIGHT}|submissions_on_time`]: { status: 'PRESENT', count: 1 },
    [`${LIGHT}|forum_posts`]: { status: 'MISSING' },
  };
  const store: ParticipationIndicatorStore = {
    isStaffAssignedToClass: async (_s, actor) => actor === TEACHER,
    collectionAvailability: async () => availability(),
    findDefinition: async () => def,
    findClassLearnerIds: async () => [HEAVY, LIGHT],
    readSource: async (
      _s: IndicatorScope,
      student: string,
      source: ParticipationSource,
    ) => {
      reads.push(`${student}|${source}`);
      return readings[`${student}|${source}`] ?? { status: 'MISSING' };
    },
    saveIndicatorValue: async (_s, row) => {
      saved.push(row);
      return `v-${row.studentId}`;
    },
  };
  return { store, saved, reads };
}

const QUERY = {
  classId: CLASS,
  definitionId: DEFINITION_ID,
  from: FROM,
  to: TO,
  limit: 100,
  cursor: null,
};

function policyStore() {
  const versions: (CollectionVersion & { organizationId: string })[] = [];
  const commits: {
    row: CollectionVersionWrite;
    plan: WithdrawalPurgeStep[];
  }[] = [];
  const store: CollectionPolicyStore = {
    findLatest: async (scope, code) =>
      versions
        .filter(
          (v) =>
            v.organizationId === scope.organizationId &&
            v.collectionCode === code,
        )
        .sort((a, b) => b.versionNo - a.versionNo)[0] ?? null,
    findByIntent: async (scope, intentId) =>
      versions.find(
        (v) =>
          v.organizationId === scope.organizationId && v.intentId === intentId,
      ) ?? null,
    commitVersion: async (scope, row, plan) => {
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
      return {};
    },
  };
  return { store, commits };
}

describe('feature 63 requirement BP-BLUEPRINT-0669-001', () => {
  it('BP-BLUEPRINT-0669-001 FR-001: every indicator value carries its definition id, version, window and a present/missing/stale completeness block; an unapproved definition yields nothing', async () => {
    const { store, saved } = indicatorStore(definition());
    const service = new ParticipationIndicatorsService(store);
    const page = await service.readClassIndicators(SCOPE, TEACHER, QUERY, NOW);

    expect(page.rows).toHaveLength(2);
    for (const row of page.rows) {
      expect(row.definitionId).toBe(DEFINITION_ID);
      expect(row.version).toBe(3);
      expect(row.windowStart).toBe(FROM.toISOString());
      expect(Array.isArray(row.completeness.present)).toBe(true);
      expect(Array.isArray(row.completeness.missing)).toBe(true);
      expect(Array.isArray(row.completeness.stale)).toBe(true);
    }
    const heavy = page.rows.find((r) => r.studentId === HEAVY);
    const light = page.rows.find((r) => r.studentId === LIGHT);
    expect(heavy).toMatchObject({ status: 'COMPLETE', value: 124 });
    expect(heavy?.completeness.present).toEqual([
      'submissions_on_time',
      'forum_posts',
    ]);
    // A missing source is reported as PARTIAL with the source named, never as zero.
    expect(light).toMatchObject({ status: 'PARTIAL', value: 1 });
    expect(light?.completeness.missing).toEqual(['forum_posts']);
    expect(saved).toHaveLength(2);

    // An unapproved definition is refused before any value is computed or stored.
    const unapproved = indicatorStore(definition({ approvedBy: null }));
    await expect(
      new ParticipationIndicatorsService(unapproved.store).readClassIndicators(
        SCOPE,
        TEACHER,
        QUERY,
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(unapproved.saved).toHaveLength(0);
    expect(unapproved.reads).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0669-001 FR-002: no quality, rank, percentile or sentiment field is produced from message quantity; such a request or definition is refused and the field is absent, not zero', async () => {
    const { store, saved, reads } = indicatorStore(definition());
    const service = new ParticipationIndicatorsService(store);
    const page = await service.readClassIndicators(SCOPE, TEACHER, QUERY, NOW);

    // The message-heavy learner (120 posts) and the light one carry the same field set.
    const heavy = page.rows.find((r) => r.studentId === HEAVY);
    const light = page.rows.find((r) => r.studentId === LIGHT);
    expect(Object.keys(heavy ?? {}).sort()).toEqual(
      Object.keys(light ?? {}).sort(),
    );
    for (const key of Object.keys(heavy ?? {})) {
      expect(key).not.toMatch(/quality|rank|percentile|sentiment|score/i);
    }
    expect('quality' in (heavy ?? {})).toBe(false);

    // Asking for a quality or rank field is refused before any read or write.
    const readsBefore = reads.length;
    const savedBefore = saved.length;
    await expect(
      service.readClassIndicators(
        SCOPE,
        TEACHER,
        { ...QUERY, requestedFields: ['value', 'engagementQuality', 'rank'] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(reads.length).toBe(readsBefore);
    expect(saved.length).toBe(savedBefore);

    // A quality formula or a sentiment input cannot be an approved definition.
    for (const bad of [
      definition({ formulaRef: 'engagement_quality' }),
      definition({ inputs: ['sentiment_of_posts'] }),
    ]) {
      await expect(
        new ParticipationIndicatorsService(
          indicatorStore(bad).store,
        ).readClassIndicators(SCOPE, TEACHER, QUERY, NOW),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    }

    // The response guard refuses a payload that does carry such a field.
    expect(() =>
      assertAnalyticsResponseShape(
        { rows: [{ value: 3, percentile_of_peers: 80 }] },
        'participation.indicators',
      ),
    ).toThrow(InternalServerErrorException);
  });

  it('BP-BLUEPRINT-0669-001 FR-003: a contest is recorded against a value, a human reviews it with an outcome, and the review never touches marks, attendance or enrolment', async () => {
    const LEARNER = HEAVY;
    const VALUE = 'b0000000-0000-4000-8000-000000000001';
    const REVIEWER = '40000000-0000-4000-8000-000000000002';
    const calls: string[] = [];
    const contests: ContestRow[] = [];
    const scope: ContestScope = { tenantId: TENANT, organizationId: ORG };
    const store: ParticipationContestStore = {
      findValueStudent: async (_s, id) => {
        calls.push('findValueStudent');
        return id === VALUE ? LEARNER : null;
      },
      canRaiseFor: async (_s, actor, student) => {
        calls.push('canRaiseFor');
        return actor === student;
      },
      isReviewerForLeaf: async (_s, actor) => {
        calls.push('isReviewerForLeaf');
        return actor === REVIEWER;
      },
      findOpenContestForValue: async (_s, valueId) => {
        calls.push('findOpenContestForValue');
        return (
          contests.find((c) => c.valueId === valueId && c.state === 'OPEN') ??
          null
        );
      },
      findByIntent: async (_s, intent) => {
        calls.push('findByIntent');
        return contests.find((c) => c.intentId === intent) ?? null;
      },
      findContest: async (_s, id) => {
        calls.push('findContest');
        return contests.find((c) => c.id === id) ?? null;
      },
      insertContest: async (_s, row) => {
        calls.push('insertContest');
        contests.push(row);
      },
      applyReview: async (_s, id, reviewer, result) => {
        calls.push('applyReview');
        const row = contests.find((c) => c.id === id);
        if (!row || row.state !== 'OPEN') return false;
        Object.assign(row, {
          state: result.state,
          reviewedBy: reviewer,
          outcome: result.outcome,
        });
        return true;
      },
    };
    const service = new ParticipationContestsService(store);
    const intentId = 'c0000000-0000-4000-8000-000000000001';

    // Someone who is not the learner or an authorised representative is denied.
    await expect(
      service.raiseContest(scope, TEACHER, {
        valueId: VALUE,
        reason: 'not mine to raise',
        intentId,
      }),
    ).rejects.toBeDefined();
    expect(contests).toHaveLength(0);

    const { contestId } = await service.raiseContest(scope, LEARNER, {
      valueId: VALUE,
      reason: 'Forum posts were missing from my count',
      intentId,
    });
    expect(contests[0]).toMatchObject({
      state: 'OPEN',
      valueId: VALUE,
      raisedBy: LEARNER,
    });

    // A reviewer outside the leaf cannot review.
    await expect(
      service.reviewContest(scope, TEACHER, contestId, 'UPHELD'),
    ).rejects.toBeInstanceOf(NotFoundException);

    // NEEDS_INFO keeps the contest open; UPHELD closes it with a recorded outcome.
    await service.reviewContest(scope, REVIEWER, contestId, 'NEEDS_INFO');
    expect(contests[0]).toMatchObject({ state: 'OPEN' });
    calls.length = 0;
    await service.reviewContest(scope, REVIEWER, contestId, 'UPHELD');
    expect(contests[0]).toMatchObject({
      state: 'REVIEWED',
      outcome: 'UPHELD',
      reviewedBy: REVIEWER,
    });
    // The review touched only the contest store's own contest methods.
    expect(calls.join(',')).not.toMatch(/mark|attendance|enrol|grade/i);
    expect([...new Set(calls)].sort()).toEqual(
      ['applyReview', 'findContest', 'isReviewerForLeaf'].sort(),
    );
  });

  it('BP-BLUEPRINT-0669-001 FR-004: a non-allowlisted field is denied and counted as analytics_field_denied, and withdrawal stops collection and plans copy deletion', async () => {
    const policy = policyStore();
    const policyService = new AnalyticsCollectionPolicyService(policy.store);
    const collection = { collectionCode: 'participation.indicators' as const };
    const admin = '40000000-0000-4000-8000-000000000003';
    const collectionScope: CollectionScope = {
      tenantId: TENANT,
      organizationId: ORG,
    };
    await policyService.configure(collectionScope, admin, {
      intentId: 'i-configure',
      ...collection,
      policyRef: 'school-policy-v1',
    });
    const indicators = indicatorStore(definition(), () => 'ACTIVE');
    const available = async () => policyService.availability(collectionScope);
    indicators.store.collectionAvailability = available;
    const service = new ParticipationIndicatorsService(indicators.store);

    // Allowlisted request passes; a non-allowlisted one is denied and counted.
    await service.readClassIndicators(
      SCOPE,
      TEACHER,
      { ...QUERY, requestedFields: [...INDICATOR_VALUE_ALLOWLIST] },
      NOW,
    );
    expect(service.denials.total()).toBe(0);
    await expect(
      service.readClassIndicators(
        SCOPE,
        TEACHER,
        { ...QUERY, requestedFields: ['value', 'messageText', 'forumBody'] },
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(service.denials).toBeInstanceOf(AnalyticsFieldDenialCounter);
    expect(service.denials.total()).toBe(2);
    expect(service.denials.countFor('participation.indicators.request')).toBe(
      2,
    );

    // Withdrawal appends a WITHDRAWN version with a purge plan; reads then stop.
    const withdrawal = await policyService.withdraw(collectionScope, admin, {
      intentId: 'i-withdraw',
      ...collection,
      policyRef: 'withdrawal-2026-11-10',
    });
    expect(withdrawal).toMatchObject({ state: 'WITHDRAWN', versionNo: 2 });
    const plan = policy.commits[1].plan;
    expect(plan).toEqual(
      expect.arrayContaining([
        { projection: 'participation_indicator_values', action: 'DELETE' },
        { projection: 'support_cues', action: 'DELETE' },
        { projection: 'recognition_awards', action: 'RECONCILE' },
      ]),
    );
    const savedBefore = indicators.saved.length;
    await expect(
      service.readClassIndicators(SCOPE, TEACHER, QUERY, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(indicators.saved.length).toBe(savedBefore);
  });
});
