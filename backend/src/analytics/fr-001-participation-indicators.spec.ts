import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  IndicatorDefinitionFacts,
  ParticipationSource,
  SourceReading,
  assertUsableDefinition,
  buildIndicatorValue,
} from './participation-indicator.helper';
import {
  IndicatorScope,
  ParticipationIndicatorStore,
  ParticipationIndicatorsService,
} from './participation-indicators.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const CLASS = '90000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-11-10T09:00:00Z');
const WINDOW = {
  start: new Date('2026-10-01T00:00:00Z'),
  end: new Date('2026-11-01T00:00:00Z'),
};
const SCOPE: IndicatorScope = { tenantId: TENANT, organizationId: ORG };

function definition(
  overrides: Partial<IndicatorDefinitionFacts> = {},
): IndicatorDefinitionFacts {
  return {
    id: 'd0000000-0000-4000-8000-000000000001',
    code: 'PARTICIPATION_COUNTS',
    version: 2,
    inputs: ['submissions_on_time', 'forum_posts'],
    windowDays: 31,
    formulaRef: 'raw_count_sum',
    permittedUse: 'staff_review_only',
    approvedBy: '40000000-0000-4000-8000-000000000009',
    effectiveFrom: new Date('2026-09-01T00:00:00Z'),
    effectiveTo: null,
    ...overrides,
  };
}

/** Store that applies the tenant, leaf and class predicate on every read. */
class FakeIndicatorStore implements ParticipationIndicatorStore {
  defs: Array<IndicatorDefinitionFacts & { tenantId: string; orgId: string }> =
    [];
  learners: Array<{
    id: string;
    tenantId: string;
    orgId: string;
    classId: string;
  }> = [];
  assignments = new Set<string>();
  readings = new Map<string, SourceReading>();
  saved: Array<{ id: string; definitionId: string; value: number | null }> = [];

  private inScope(
    scope: IndicatorScope,
    row: { tenantId: string; orgId: string },
  ) {
    return (
      row.tenantId === scope.tenantId && row.orgId === scope.organizationId
    );
  }

  async isStaffAssignedToClass(
    scope: IndicatorScope,
    actorId: string,
    classId: string,
  ) {
    return this.assignments.has(
      `${scope.tenantId}|${scope.organizationId}|${actorId}|${classId}`,
    );
  }

  /** FR-004: the collection is configured for the school in this fixture. */
  async collectionAvailability() {
    return 'ACTIVE' as const;
  }

  async findDefinition(scope: IndicatorScope, definitionId: string) {
    const found = this.defs.find(
      (d) =>
        d.id === definitionId &&
        this.inScope(scope, { tenantId: d.tenantId, orgId: d.orgId }),
    );
    return found ? { ...found } : null;
  }

  async findClassLearnerIds(
    scope: IndicatorScope,
    classId: string,
    cursor: string | null,
    limit: number,
  ) {
    return this.learners
      .filter((l) => l.classId === classId && this.inScope(scope, l))
      .map((l) => l.id)
      .sort()
      .filter((id) => cursor === null || id > cursor)
      .slice(0, limit);
  }

  async readSource(
    scope: IndicatorScope,
    studentId: string,
    source: ParticipationSource,
  ): Promise<SourceReading> {
    void scope;
    return this.readings.get(`${studentId}|${source}`) ?? { status: 'MISSING' };
  }

  async saveIndicatorValue(
    scope: IndicatorScope,
    row: { definitionId: string; studentId: string; value: number | null },
  ) {
    void scope;
    const id = `v-${row.studentId}`;
    this.saved.push({ id, definitionId: row.definitionId, value: row.value });
    return id;
  }
}

function seed(store: FakeIndicatorStore) {
  store.defs.push({ ...definition(), tenantId: TENANT, orgId: ORG });
  store.assignments.add(`${TENANT}|${ORG}|${TEACHER}|${CLASS}`);
  for (const id of [
    'a0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000002',
  ]) {
    store.learners.push({ id, tenantId: TENANT, orgId: ORG, classId: CLASS });
  }
  store.learners.push({
    id: 'a0000000-0000-4000-8000-000000000003',
    tenantId: OTHER_TENANT,
    orgId: ORG,
    classId: CLASS,
  });
  store.readings.set(
    'a0000000-0000-4000-8000-000000000001|submissions_on_time',
    { status: 'PRESENT', count: 4 },
  );
  store.readings.set('a0000000-0000-4000-8000-000000000001|forum_posts', {
    status: 'PRESENT',
    count: 120,
  });
  store.readings.set(
    'a0000000-0000-4000-8000-000000000002|submissions_on_time',
    { status: 'PRESENT', count: 1 },
  );
  store.readings.set('a0000000-0000-4000-8000-000000000002|forum_posts', {
    status: 'MISSING',
  });
}

describe('FR-001 participation indicators', () => {
  it('refuses an unapproved, out-of-window, non-count or unpermitted definition', () => {
    expect(() =>
      assertUsableDefinition(definition({ approvedBy: null }), NOW),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertUsableDefinition(definition({ effectiveTo: NOW }), NOW),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertUsableDefinition(
        definition({ formulaRef: 'engagement_quality' }),
        NOW,
      ),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertUsableDefinition(
        definition({ inputs: ['sentiment_of_posts'] }),
        NOW,
      ),
    ).toThrow(UnprocessableEntityException);
  });

  it('carries definition id, version, window and completeness with every value', () => {
    const value = buildIndicatorValue(definition(), WINDOW, {
      submissions_on_time: { status: 'PRESENT', count: 4 },
      forum_posts: { status: 'PRESENT', count: 120 },
    });
    expect(value).toMatchObject({
      definitionId: definition().id,
      version: 2,
      value: 124,
      status: 'COMPLETE',
      completeness: {
        present: ['submissions_on_time', 'forum_posts'],
        missing: [],
        stale: [],
      },
    });
    expect(value.windowStart).toBe(WINDOW.start.toISOString());
  });

  it('shows a missing source as PARTIAL and never as zero engagement', () => {
    const value = buildIndicatorValue(definition(), WINDOW, {
      submissions_on_time: { status: 'PRESENT', count: 1 },
      forum_posts: { status: 'MISSING' },
    });
    expect(value.status).toBe('PARTIAL');
    expect(value.value).toBe(1);
    expect(value.completeness.missing).toEqual(['forum_posts']);
  });

  it('answers NO_DATA with a null value when no source has data', () => {
    const value = buildIndicatorValue(definition(), WINDOW, {
      submissions_on_time: { status: 'STALE' },
    });
    expect(value).toMatchObject({ status: 'NO_DATA', value: null });
    expect(value.completeness.stale).toEqual(['submissions_on_time']);
  });

  it('returns a class page with values for each learner in scope and no rank field', async () => {
    const store = new FakeIndicatorStore();
    seed(store);
    const service = new ParticipationIndicatorsService(store);
    const page = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      {
        classId: CLASS,
        definitionId: definition().id,
        from: WINDOW.start,
        to: WINDOW.end,
        limit: 100,
        cursor: null,
      },
      NOW,
    );
    expect(page.rows.map((r) => r.studentId)).toEqual([
      'a0000000-0000-4000-8000-000000000001',
      'a0000000-0000-4000-8000-000000000002',
    ]);
    expect(page.rows.every((r) => r.valueId.startsWith('v-'))).toBe(true);
    expect(page.rows[1]).toMatchObject({ status: 'PARTIAL', value: 1 });
    expect(JSON.stringify(page)).not.toMatch(
      /rank|quality|percentile|riskLevel/i,
    );
  });

  it('denies a teacher without a current class assignment with NotFound', async () => {
    const store = new FakeIndicatorStore();
    seed(store);
    const service = new ParticipationIndicatorsService(store);
    await expect(
      service.readClassIndicators(
        SCOPE,
        '40000000-0000-4000-8000-0000000000ff',
        {
          classId: CLASS,
          definitionId: definition().id,
          from: WINDOW.start,
          to: WINDOW.end,
          limit: 10,
          cursor: null,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not return another tenant learner under the same class id', async () => {
    const store = new FakeIndicatorStore();
    seed(store);
    const service = new ParticipationIndicatorsService(store);
    const page = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      {
        classId: CLASS,
        definitionId: definition().id,
        from: WINDOW.start,
        to: WINDOW.end,
        limit: 100,
        cursor: null,
      },
      NOW,
    );
    expect(page.rows.map((r) => r.studentId)).not.toContain(
      'a0000000-0000-4000-8000-000000000003',
    );
  });

  it('caps the page at 100 and pages by keyset cursor', async () => {
    const store = new FakeIndicatorStore();
    seed(store);
    const service = new ParticipationIndicatorsService(store);
    const base = {
      classId: CLASS,
      definitionId: definition().id,
      from: WINDOW.start,
      to: WINDOW.end,
      cursor: null,
    };
    await expect(
      service.readClassIndicators(SCOPE, TEACHER, { ...base, limit: 101 }, NOW),
    ).rejects.toThrow();
    const first = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      { ...base, limit: 1 },
      NOW,
    );
    expect(first.rows).toHaveLength(1);
    expect(first.nextCursor).toBe('a0000000-0000-4000-8000-000000000001');
    const second = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      { ...base, limit: 1, cursor: first.nextCursor },
      NOW,
    );
    expect(second.rows[0].studentId).toBe(
      'a0000000-0000-4000-8000-000000000002',
    );
    expect(second.nextCursor).toBeNull();
  });
});
