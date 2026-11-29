import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import { grantingFacts } from './testing/activities-behaviour.fixtures';
import {
  SHAPE_ACTIVITY,
  SHAPE_ACTOR,
  SHAPE_SCOPE,
  shapePrisma,
} from './activities-shape.spec-helper';

const EVENT = '0f000000-0000-4000-8000-000000000001';
const PARTICIPATION = '0f000000-0000-4000-8000-000000000002';

/** INV-CONTRACT-023: recording a result publishes what the results service returns. */
describe('INV-CONTRACT-023 activity result response matches its published DTO', () => {
  it('recordResult: the first version and its intent replay', async () => {
    const prisma = shapePrisma();
    prisma.activity_events.findFirst.mockResolvedValue({
      id: EVENT,
      activity_id: SHAPE_ACTIVITY,
    });
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: PARTICIPATION,
      activity_id: SHAPE_ACTIVITY,
      status: 'enrolled',
    });
    prisma.activity_result_versions.findFirst.mockResolvedValue(null);
    const service = new ActivitiesResultsService(prisma as never);
    const input = {
      participation_id: PARTICIPATION,
      value: '2nd place',
      source_ref: 'judges-sheet-7',
      intent_id: 'intent-shape-result-01',
    };
    const record = () =>
      service.recordResult(SHAPE_SCOPE, SHAPE_ACTOR, EVENT, input);
    const recorded = await record();
    prisma.activity_result_versions.findFirst.mockResolvedValueOnce({
      result_id: recorded.result_id,
      version: 1,
      value: input.value,
      source_ref: input.source_ref,
      recorded_by: SHAPE_ACTOR,
    });
    prisma.activity_results.findFirst.mockResolvedValueOnce({
      participation_id: PARTICIPATION,
    });
    const replayed = await record();
    expect(replayed).toEqual(recorded);
    const mismatches = [recorded, replayed].flatMap((body) =>
      routeResponseMismatches(
        ActivitiesResultsController,
        'recordResult',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });

  it('correct: the intent replay answers the first write byte for byte and appends nothing', async () => {
    const RESULT = '0f000000-0000-4000-8000-000000000003';
    const prisma = shapePrisma();
    prisma.activity_results.findFirst.mockResolvedValue({ id: RESULT });
    prisma.activity_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 1 });
    const facts = grantingFacts();
    facts.readConfiguredCorrector.mockResolvedValue(SHAPE_ACTOR);
    const service = new ActivitiesResultCorrectionService(
      prisma as never,
      facts as never,
    );
    const input = {
      base_version: 1,
      value: '3rd place',
      source_ref: 'judges-sheet-8',
      reason: 'Transcription error',
      intent_id: 'intent-shape-correct-01',
    };
    const correct = () =>
      service.correctResult(SHAPE_SCOPE, SHAPE_ACTOR, RESULT, input);
    const first = await correct();
    const stored = prisma.activity_result_versions.create.mock.calls[0][0]
      .data as Record<string, unknown>;
    prisma.activity_result_versions.findFirst.mockResolvedValueOnce(stored);
    const replayed = await correct();

    expect(JSON.stringify(replayed)).toBe(JSON.stringify(first));
    expect(prisma.activity_result_versions.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    const mismatches = [first, replayed].flatMap((body) =>
      routeResponseMismatches(ActivitiesResultsController, 'correct', body),
    );
    expect(mismatches).toEqual([]);
  });
});
