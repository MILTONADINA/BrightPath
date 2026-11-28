import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { reopenLeaveForReview } from './boarding-leave-appeal.helper';
import { BoardingLeaveReviewController } from './boarding-leave-review.controller';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: leave appeal and correction return the reopened exeat_requests row. */
const LEAVE = shapeUuid('leave');

async function reviewScenario(
  mode: RowMode,
  kind: 'APPEAL' | 'CORRECTION',
): Promise<unknown[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    id: LEAVE,
    tenantId: SHAPE_TENANT,
    actorId: shapeUuid('reviewer'),
    kind,
    reason: 'New guardian evidence',
    baseVersion: 1,
    intentId: shapeUuid(`review-intent-${kind}`),
  };
  const review = () =>
    reopenLeaveForReview(fake.client, input, TENANT_WIDE_BOARDING_SCOPE);
  const decided = schemaRow('exeat_requests', mode, { status: 'rejected' });
  const pending = schemaRow('exeat_requests', mode, { status: 'pending' });
  const priorDecision = { version: 1, decided_by: shapeUuid('decider') };
  fake.queue('exeat_requests.findFirst', decided, pending);
  fake.queue(
    'boarding_leave_decisions.findFirst',
    null,
    priorDecision,
    priorDecision,
  );
  const first = await review();
  // Replay of the same intent returns the leave's current state.
  fake.queue('exeat_requests.findFirst', pending, pending);
  fake.queue('boarding_leave_decisions.findFirst', { leave_id: LEAVE, kind });
  const replay = await review();
  expect(fake.created.boarding_leave_decisions).toHaveLength(1);
  return [first, replay];
}

describe('INV-CONTRACT-023 boarding leave review responses match their published DTOs', () => {
  it('appealLeaveDecision: first appeal and replay', async () => {
    const problems = await forEachRowMode(async (mode) =>
      (await reviewScenario(mode, 'APPEAL')).flatMap((body) =>
        routeResponseMismatches(
          BoardingLeaveReviewController,
          'appealLeaveDecision',
          body,
        ),
      ),
    );
    expect(problems).toEqual([]);
  });

  it('correctLeaveDecision: first correction and replay', async () => {
    const problems = await forEachRowMode(async (mode) =>
      (await reviewScenario(mode, 'CORRECTION')).flatMap((body) =>
        routeResponseMismatches(
          BoardingLeaveReviewController,
          'correctLeaveDecision',
          body,
        ),
      ),
    );
    expect(problems).toEqual([]);
  });
});
