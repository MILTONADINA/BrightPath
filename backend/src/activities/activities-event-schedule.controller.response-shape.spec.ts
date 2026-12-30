import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesEventsService } from './activities-events.service';
import {
  SHAPE_ACTIVITY,
  SHAPE_ACTOR,
  SHAPE_SCOPE,
  shapePrisma,
} from './activities-shape.spec-helper';

const window = {
  intent_id: 'intent-shape-schedule-01',
  starts_at: '2026-11-20T14:00:00Z',
  ends_at: '2026-11-20T15:00:00Z',
  location: 'Hall A',
};

/** The row the n-th `activity_event_versions.create` call returned. */
function createdVersion(
  prisma: ReturnType<typeof shapePrisma>,
  call: number,
): Promise<unknown> {
  return prisma.activity_event_versions.create.mock.results[call]
    .value as Promise<unknown>;
}

/** INV-CONTRACT-023: schedule and change publish what the events service returns. */
describe('INV-CONTRACT-023 activity event schedule responses match their published DTOs', () => {
  it('schedule and change: first write and intent replay of each', async () => {
    const prisma = shapePrisma();
    prisma.activity_event_versions.findFirst.mockResolvedValue(null);
    const service = new ActivitiesEventsService(prisma as never);
    const schedule = () =>
      service.scheduleEvent(SHAPE_SCOPE, SHAPE_ACTOR, SHAPE_ACTIVITY, window);
    const scheduled = await schedule();
    prisma.activity_event_versions.findFirst.mockResolvedValueOnce(
      await createdVersion(prisma, 0),
    );
    const rescheduled = await schedule();
    prisma.activity_events.findFirst.mockResolvedValue({
      id: scheduled.event_id,
      current_version: 1,
    });
    prisma.activity_events.updateMany.mockResolvedValue({ count: 1 });
    const change = () =>
      service.changeEvent(SHAPE_SCOPE, SHAPE_ACTOR, scheduled.event_id, {
        ...window,
        intent_id: 'intent-shape-change-01',
        base_version: 1,
      });
    const changed = await change();
    prisma.activity_event_versions.findFirst.mockResolvedValueOnce(
      await createdVersion(prisma, 1),
    );
    const rechanged = await change();
    expect(changed.version).toBe(2);
    const check = (handler: string, bodies: unknown[]) =>
      bodies.flatMap((body) =>
        routeResponseMismatches(
          ActivitiesEventScheduleController,
          handler,
          body,
        ),
      );
    expect([
      ...check('schedule', [scheduled, rescheduled]),
      ...check('change', [changed, rechanged]),
    ]).toEqual([]);
  });
});
