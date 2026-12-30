import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type {
  IndicatorDefinitionFacts,
  ParticipationSource,
  SourceReading,
} from './participation-indicator.helper';
import { ParticipationIndicatorsController } from './participation-indicators.controller';
import {
  ParticipationIndicatorStore,
  ParticipationIndicatorsService,
} from './participation-indicators.service';

/** INV-CONTRACT-023: the indicator page publishes what `readClassIndicators` returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const TEACHER = '40000000-0000-4000-8000-000000000001';
const CLASS = '90000000-0000-4000-8000-000000000001';
const DEFINITION = 'd0000000-0000-4000-8000-000000000001';
const LEARNERS = [
  '60000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000002',
  '60000000-0000-4000-8000-000000000003',
];
const NOW = new Date('2026-11-10T09:00:00Z');

/** One learner per completeness branch: complete, partial and no data. */
const READINGS: Record<string, Record<ParticipationSource, SourceReading>> = {
  [LEARNERS[0]]: {
    submissions_on_time: { status: 'PRESENT', count: 4 },
    forum_posts: { status: 'PRESENT', count: 2 },
    materials_opened: { status: 'MISSING' },
  },
  [LEARNERS[1]]: {
    submissions_on_time: { status: 'PRESENT', count: 1 },
    forum_posts: { status: 'STALE' },
    materials_opened: { status: 'MISSING' },
  },
  [LEARNERS[2]]: {
    submissions_on_time: { status: 'MISSING' },
    forum_posts: { status: 'MISSING' },
    materials_opened: { status: 'MISSING' },
  },
};

class MemoryIndicatorStore implements ParticipationIndicatorStore {
  private saved = 0;
  async isStaffAssignedToClass() {
    return true;
  }
  async collectionAvailability() {
    return 'ACTIVE' as const;
  }
  async findDefinition(): Promise<IndicatorDefinitionFacts> {
    return {
      id: DEFINITION,
      code: 'PARTICIPATION_COUNTS',
      version: 2,
      inputs: ['submissions_on_time', 'forum_posts'],
      windowDays: 31,
      formulaRef: 'raw_count_sum',
      permittedUse: 'staff_review_only',
      approvedBy: '40000000-0000-4000-8000-000000000009',
      effectiveFrom: new Date('2026-09-01T00:00:00Z'),
      effectiveTo: null,
    };
  }
  async findClassLearnerIds(
    _scope: unknown,
    _classId: string,
    cursor: string | null,
    limit: number,
  ) {
    return LEARNERS.filter((id) => cursor === null || id > cursor).slice(
      0,
      limit,
    );
  }
  async readSource(
    _scope: unknown,
    studentId: string,
    source: ParticipationSource,
  ) {
    return READINGS[studentId][source];
  }
  async saveIndicatorValue() {
    this.saved += 1;
    return `50000000-0000-4000-8000-00000000000${this.saved}`;
  }
}

describe('INV-CONTRACT-023 participation indicator page matches its published DTO', () => {
  it('a page with a cursor and the last page, covering COMPLETE, PARTIAL and NO_DATA rows', async () => {
    const service = new ParticipationIndicatorsService(
      new MemoryIndicatorStore(),
    );
    const query = (cursor: string | null) => ({
      classId: CLASS,
      definitionId: DEFINITION,
      from: new Date('2026-10-01T00:00:00Z'),
      to: new Date('2026-11-01T00:00:00Z'),
      limit: 2,
      cursor,
    });
    const first = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      query(null),
      NOW,
    );
    const last = await service.readClassIndicators(
      SCOPE,
      TEACHER,
      query(first.nextCursor),
      NOW,
    );
    expect(first.nextCursor).not.toBeNull();
    expect(last.nextCursor).toBeNull();
    expect([...first.rows, ...last.rows].map((r) => r.status)).toEqual([
      'COMPLETE',
      'PARTIAL',
      'NO_DATA',
    ]);
    const mismatches = [first, last].flatMap((body) =>
      routeResponseMismatches(
        ParticipationIndicatorsController,
        'readIndicators',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
