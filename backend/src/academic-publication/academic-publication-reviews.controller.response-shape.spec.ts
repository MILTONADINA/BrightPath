import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  LEARNER_A,
  LEARNER_B,
  REVIEWER,
  actorFor,
  driveLifecycle,
  uuid,
} from './academic-publication.spec-helper';
import { GradeReviewService } from './grade-review.service';

const MODERATOR = '77777777-7777-4777-8777-777777777776';

/** INV-CONTRACT-023: moderation and decision publish what `loadVersionView` returns. */
describe('INV-CONTRACT-023 grade review responses match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('moderate and decide: confirmed, returned, approved and their replays', async () => {
    const { db, prisma } = shapeSchool({ moderation_required: true });
    const submitted = await driveLifecycle(db, 'SUBMITTED');
    const reviews = new GradeReviewService(prisma);
    const moderateRequest = {
      intent_id: uuid(),
      outcome: 'CONFIRMED',
      conflict_declared: false,
    };
    const moderate = () =>
      reviews.moderate(
        actorFor(MODERATOR, OPS.GRADE_MODERATE),
        submitted[LEARNER_A],
        moderateRequest as never,
      );
    const moderated = await moderate();
    const remoderated = await moderate();
    const returned = await reviews.moderate(
      actorFor(MODERATOR, OPS.GRADE_MODERATE),
      submitted[LEARNER_B],
      {
        intent_id: uuid(),
        outcome: 'RETURNED',
        note: 'Check Q2',
        conflict_declared: false,
      } as never,
    );
    expect(returned.reason).toBe('Check Q2');
    const decideRequest = {
      intent_id: uuid(),
      decision: 'APPROVE',
      reason: 'checked',
      conflict_declared: false,
    };
    const decide = () =>
      reviews.decide(
        actorFor(REVIEWER, OPS.GRADE_DECIDE),
        moderated.id,
        decideRequest as never,
      );
    const decided = await decide();
    const redecided = await decide();
    expect(decided.state).toBe('APPROVED');
    const check = (handler: string, bodies: unknown[]) =>
      bodies.flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationReviewsController,
          handler,
          body,
        ),
      );
    expect([
      ...check('moderate', [moderated, remoderated, returned]),
      ...check('decide', [decided, redecided]),
    ]).toEqual([]);
  });
});
