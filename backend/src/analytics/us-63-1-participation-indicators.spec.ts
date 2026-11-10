import { UnprocessableEntityException } from '@nestjs/common';
import {
  INDICATOR_VALUE_ALLOWLIST,
  applyFieldAllowlist,
  findForbiddenFields,
} from './lms-analytics-recognition.helper';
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
import {
  ContestRow,
  ContestScope,
  ParticipationContestStore,
  ParticipationContestsService,
} from './participation-contests.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const CLASS = '90000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const LEARNER_HEAVY = 'a0000000-0000-4000-8000-000000000011';
const LEARNER_LIGHT = 'a0000000-0000-4000-8000-000000000012';
const NOW = new Date('2026-11-10T09:00:00Z');
const WINDOW = {
  start: new Date('2026-10-01T00:00:00Z'),
  end: new Date('2026-11-01T00:00:00Z'),
};
const SCOPE: IndicatorScope = { tenantId: TENANT, organizationId: ORG };
const CONTEST_SCOPE: ContestScope = { tenantId: TENANT, organizationId: ORG };

const DEFINITION: IndicatorDefinitionFacts = {
  id: 'd0000000-0000-4000-8000-000000000001',
  code: 'PARTICIPATION_COUNTS',
  version: 2,
  inputs: ['submissions_on_time', 'forum_posts'],
  windowDays: 31,
  formulaRef: 'raw_count_sum',
  permittedUse: 'staff_review_only',
  approvedBy: '40000000-0000-4000-8000-000000000009',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveTo: null,
};

/** Message-heavy learner A (120 forum posts) and message-light learner B (3). */
const READINGS: Record<
  string,
  Partial<Record<ParticipationSource, SourceReading>>
> = {
  [LEARNER_HEAVY]: {
    submissions_on_time: { status: 'PRESENT', count: 5 },
    forum_posts: { status: 'PRESENT', count: 120 },
  },
  [LEARNER_LIGHT]: {
    submissions_on_time: { status: 'PRESENT', count: 5 },
    forum_posts: { status: 'PRESENT', count: 3 },
  },
};

class IndicatorFakeStore implements ParticipationIndicatorStore {
  saved: Array<{ studentId: string; value: number | null }> = [];
  async isStaffAssignedToClass(
    scope: IndicatorScope,
    actorId: string,
    classId: string,
  ) {
    void scope;
    return actorId === TEACHER && classId === CLASS;
  }
  /** FR-004: the collection is configured for the school in this fixture. */
  async collectionAvailability() {
    return 'ACTIVE' as const;
  }
  async findDefinition(scope: IndicatorScope, definitionId: string) {
    void scope;
    return definitionId === DEFINITION.id ? { ...DEFINITION } : null;
  }
  async findClassLearnerIds(
    scope: IndicatorScope,
    classId: string,
    cursor: string | null,
    limit: number,
  ) {
    void scope;
    void classId;
    return [LEARNER_HEAVY, LEARNER_LIGHT]
      .filter((id) => cursor === null || id > cursor)
      .slice(0, limit);
  }
  async readSource(
    scope: IndicatorScope,
    studentId: string,
    source: ParticipationSource,
  ) {
    void scope;
    return READINGS[studentId][source] ?? { status: 'MISSING' };
  }
  async saveIndicatorValue(
    scope: IndicatorScope,
    row: { definitionId: string; studentId: string; value: number | null },
  ) {
    void scope;
    this.saved.push({ studentId: row.studentId, value: row.value });
    return `v-${row.studentId}`;
  }
}

/** Contest store with no port for marks, attendance or enrolment (FR-003). */
class ContestFakeStore implements ParticipationContestStore {
  contests: ContestRow[] = [];
  async findValueStudent() {
    return LEARNER_LIGHT;
  }
  async canRaiseFor() {
    return true;
  }
  async isReviewerForLeaf() {
    return true;
  }
  async findOpenContestForValue(scope: ContestScope, valueId: string) {
    void scope;
    return (
      this.contests.find((c) => c.valueId === valueId && c.state === 'OPEN') ??
      null
    );
  }
  async findByIntent(scope: ContestScope, intentId: string) {
    void scope;
    return this.contests.find((c) => c.intentId === intentId) ?? null;
  }
  async findContest(scope: ContestScope, contestId: string) {
    void scope;
    return this.contests.find((c) => c.id === contestId) ?? null;
  }
  async insertContest(scope: ContestScope, row: ContestRow) {
    void scope;
    this.contests.push({ ...row });
  }
  async applyReview(
    scope: ContestScope,
    contestId: string,
    reviewerId: string,
    result: { state: 'OPEN' | 'REVIEWED'; outcome: ContestRow['outcome'] },
  ) {
    void scope;
    const row = this.contests.find((c) => c.id === contestId);
    if (!row || row.state !== 'OPEN') return false;
    row.state = result.state;
    row.outcome = result.outcome;
    row.reviewedBy = reviewerId;
    return true;
  }
}

describe('US-63.1 transparent, contestable participation indicators', () => {
  it('US-63.1: each value shows its definition, window and completeness, and both learners get values', async () => {
    const store = new IndicatorFakeStore();
    const page = await new ParticipationIndicatorsService(
      store,
    ).readClassIndicators(
      SCOPE,
      TEACHER,
      {
        classId: CLASS,
        definitionId: DEFINITION.id,
        from: WINDOW.start,
        to: WINDOW.end,
        limit: 10,
        cursor: null,
      },
      NOW,
    );
    expect(page.rows).toHaveLength(2);
    for (const row of page.rows) {
      expect(row.definitionId).toBe(DEFINITION.id);
      expect(row.version).toBe(2);
      expect(row.windowStart).toBe(WINDOW.start.toISOString());
      expect(row.windowEnd).toBe(WINDOW.end.toISOString());
      expect(row.completeness).toEqual({
        present: ['submissions_on_time', 'forum_posts'],
        missing: [],
        stale: [],
      });
      expect(row.status).toBe('COMPLETE');
    }
    const heavy = page.rows.find((r) => r.studentId === LEARNER_HEAVY);
    const light = page.rows.find((r) => r.studentId === LEARNER_LIGHT);
    expect(heavy?.value).toBe(125);
    expect(light?.value).toBe(8);
  });

  it('US-63.1: the response carries no quality score, rank, percentile or judgment', async () => {
    const page = await new ParticipationIndicatorsService(
      new IndicatorFakeStore(),
    ).readClassIndicators(
      SCOPE,
      TEACHER,
      {
        classId: CLASS,
        definitionId: DEFINITION.id,
        from: WINDOW.start,
        to: WINDOW.end,
        limit: 10,
        cursor: null,
      },
      NOW,
    );
    expect(findForbiddenFields(page)).toEqual([]);
    for (const row of page.rows) {
      expect(findForbiddenFields(row)).toEqual([]);
    }
  });

  it('US-63.1: a request for a quality or rank field is denied and counted, not returned', () => {
    const requested = {
      definitionId: DEFINITION.id,
      value: 8,
      quality: 0.9,
      rank: 2,
    };
    const result = applyFieldAllowlist(requested, INDICATOR_VALUE_ALLOWLIST);
    expect(result.kept).toEqual({ definitionId: DEFINITION.id, value: 8 });
    expect(result.denied.sort()).toEqual(['quality', 'rank']);
  });

  it('US-63.1: a definition whose input is a quality measure is refused, so no quality value is produced', async () => {
    const store = new IndicatorFakeStore();
    const qualityDefinition = { ...DEFINITION, inputs: ['message_quality'] };
    store.findDefinition = async () => qualityDefinition;
    await expect(
      new ParticipationIndicatorsService(store).readClassIndicators(
        SCOPE,
        TEACHER,
        {
          classId: CLASS,
          definitionId: DEFINITION.id,
          from: WINDOW.start,
          to: WINDOW.end,
          limit: 10,
          cursor: null,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('US-63.1: a contest is recorded against a value and its review never writes marks or attendance', async () => {
    const store = new ContestFakeStore();
    const service = new ParticipationContestsService(store);
    const { contestId } = await service.raiseContest(
      CONTEST_SCOPE,
      LEARNER_LIGHT,
      {
        valueId: 'v-light',
        reason: 'I posted in the forum on the offline day too.',
        intentId: '50000000-0000-4000-8000-000000000011',
      },
    );
    const reviewed = await service.reviewContest(
      CONTEST_SCOPE,
      TEACHER,
      contestId,
      'UPHELD',
    );
    expect(reviewed).toEqual({ state: 'REVIEWED', outcome: 'UPHELD' });
    expect(store.contests[0]).toMatchObject({
      state: 'REVIEWED',
      outcome: 'UPHELD',
    });
    // The port has no marks/attendance/enrolment method, so the review cannot write them.
    const portMethods = Object.getOwnPropertyNames(ContestFakeStore.prototype);
    expect(portMethods.filter((k) => /mark|attendance|enrol/i.test(k))).toEqual(
      [],
    );
  });
});
