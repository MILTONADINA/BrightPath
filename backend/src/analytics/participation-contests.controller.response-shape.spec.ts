import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ParticipationContestsController } from './participation-contests.controller';
import {
  ContestRow,
  ParticipationContestStore,
  ParticipationContestsService,
} from './participation-contests.service';

/** INV-CONTRACT-023: contest raise and review publish what the service returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const TEACHER = '40000000-0000-4000-8000-000000000001';
const REVIEWER = '40000000-0000-4000-8000-000000000002';
const VALUE = '50000000-0000-4000-8000-000000000001';
const STUDENT = '60000000-0000-4000-8000-000000000001';

/** Store double holding contests in memory (the service owns the response). */
class MemoryContestStore implements ParticipationContestStore {
  rows: ContestRow[] = [];
  async findValueStudent() {
    return STUDENT;
  }
  async canRaiseFor() {
    return true;
  }
  async isReviewerForLeaf() {
    return true;
  }
  async findOpenContestForValue(_scope: unknown, valueId: string) {
    return (
      this.rows.find((r) => r.valueId === valueId && r.state === 'OPEN') ?? null
    );
  }
  async findByIntent(_scope: unknown, intentId: string) {
    return this.rows.find((r) => r.intentId === intentId) ?? null;
  }
  async findContest(_scope: unknown, contestId: string) {
    return this.rows.find((r) => r.id === contestId) ?? null;
  }
  async insertContest(_scope: unknown, row: ContestRow) {
    this.rows.push({ ...row });
  }
  async applyReview(
    _scope: unknown,
    contestId: string,
    reviewerId: string,
    result: { state: 'OPEN' | 'REVIEWED'; outcome: ContestRow['outcome'] },
  ) {
    const row = this.rows.find((r) => r.id === contestId);
    if (!row || row.state !== 'OPEN') return false;
    row.state = result.state;
    row.reviewedBy = result.state === 'REVIEWED' ? reviewerId : null;
    row.outcome = result.state === 'REVIEWED' ? result.outcome : null;
    return true;
  }
}

describe('INV-CONTRACT-023 participation contest responses match their published DTOs', () => {
  it('raise, its replay, a NEEDS_INFO review, a closing review and its replay', async () => {
    const service = new ParticipationContestsService(new MemoryContestStore());
    const input = {
      valueId: VALUE,
      reason: 'The forum count misses my posts',
      intentId: '80000000-0000-4000-8000-000000000001',
    };
    const raised = await service.raiseContest(SCOPE, TEACHER, input);
    const replayed = await service.raiseContest(SCOPE, TEACHER, input);
    expect(replayed.contestId).toBe(raised.contestId);
    const needsInfo = await service.reviewContest(
      SCOPE,
      REVIEWER,
      raised.contestId,
      'NEEDS_INFO',
    );
    const upheld = await service.reviewContest(
      SCOPE,
      REVIEWER,
      raised.contestId,
      'UPHELD',
    );
    const reviewReplay = await service.reviewContest(
      SCOPE,
      REVIEWER,
      raised.contestId,
      'UPHELD',
    );
    expect(needsInfo.state).toBe('OPEN');
    expect(upheld.state).toBe('REVIEWED');
    const mismatches = [
      ...[raised, replayed].flatMap((body) =>
        routeResponseMismatches(ParticipationContestsController, 'raise', body),
      ),
      ...[needsInfo, upheld, reviewReplay].flatMap((body) =>
        routeResponseMismatches(
          ParticipationContestsController,
          'review',
          body,
        ),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
