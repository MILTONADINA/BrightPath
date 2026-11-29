import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesRecordsService } from './activities-records.service';
import {
  SHAPE_ACTIVITY,
  SHAPE_ACTOR,
  SHAPE_LEARNER,
  SHAPE_NOW,
  SHAPE_SCOPE,
  shapeFacts,
  shapePrisma,
} from './activities-shape.spec-helper';

/**
 * The activity_participation_records columns the insert omits, as Postgres
 * fills them (schema.prisma: `@default(now())` timestamps, nullable columns).
 */
const PARTICIPATION_DEFAULTS = {
  effective_from: SHAPE_NOW,
  effective_to: null,
  withdraw_intent_id: null,
  created_at: SHAPE_NOW,
  updated_at: SHAPE_NOW,
};

/** INV-CONTRACT-023: enrolment and withdrawal publish the participation row the service returns. */
describe('INV-CONTRACT-023 activity participation response matches its published DTO', () => {
  it('enrol: the created participation and its intent replay', async () => {
    const prisma = shapePrisma({
      activity_participation_records: PARTICIPATION_DEFAULTS,
    });
    prisma.activity_participation_records.findFirst.mockResolvedValue(null);
    const service = new ActivitiesRecordsService(prisma as never, shapeFacts());
    const input = {
      learner_id: SHAPE_LEARNER,
      period_id: 'term-2026-1',
      intent_id: 'intent-shape-enrol-01',
    };
    const enrol = () =>
      service.enrolLearner(SHAPE_SCOPE, SHAPE_ACTOR, SHAPE_ACTIVITY, input);
    const enrolled = await enrol();
    prisma.activity_participation_records.findFirst.mockResolvedValueOnce(
      enrolled,
    );
    const replayed = await enrol();
    expect(replayed).toBe(enrolled);
    const mismatches = [enrolled, replayed].flatMap((body) =>
      routeResponseMismatches(ActivitiesRecordsController, 'enrol', body),
    );
    expect(mismatches).toEqual([]);
  });

  it('withdraw: the re-read withdrawn row and its same-intent replay', async () => {
    const prisma = shapePrisma({
      activity_participation_records: PARTICIPATION_DEFAULTS,
    });
    prisma.activity_participation_records.findFirst.mockResolvedValue(null);
    const service = new ActivitiesRecordsService(prisma as never, shapeFacts());
    const enrolled = await service.enrolLearner(
      SHAPE_SCOPE,
      SHAPE_ACTOR,
      SHAPE_ACTIVITY,
      {
        learner_id: SHAPE_LEARNER,
        period_id: 'term-2026-1',
        intent_id: 'intent-shape-enrol-02',
      },
    );
    const intent = 'intent-shape-withdraw-02';
    const withdrawnRow = {
      ...enrolled,
      status: 'withdrawn',
      effective_to: SHAPE_NOW,
      withdraw_intent_id: intent,
      updated_at: SHAPE_NOW,
    };
    prisma.activity_participation_records.findFirst
      .mockResolvedValueOnce(enrolled)
      .mockResolvedValueOnce(withdrawnRow);
    prisma.activity_participation_records.updateMany.mockResolvedValue({
      count: 1,
    });
    const withdraw = () =>
      service.withdrawParticipation(
        SHAPE_SCOPE,
        SHAPE_ACTOR,
        enrolled.id,
        intent,
      );
    const withdrawn = await withdraw();
    prisma.activity_participation_records.findFirst.mockResolvedValueOnce(
      withdrawnRow,
    );
    const replayed = await withdraw();
    expect(withdrawn?.status).toBe('withdrawn');
    expect(replayed).toEqual(withdrawn);
    const mismatches = [withdrawn, replayed].flatMap((body) =>
      routeResponseMismatches(ActivitiesRecordsController, 'withdraw', body),
    );
    expect(mismatches).toEqual([]);
  });
});
