import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesResultsService } from './activities-results.service';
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
});
