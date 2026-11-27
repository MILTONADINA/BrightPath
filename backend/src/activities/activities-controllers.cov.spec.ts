import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesListsController } from './activities-lists.controller';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesResultsController } from './activities-results.controller';

const SCOPE = { tenantId: 't1', organizationIds: ['o1'] };
const req = { user: { sub: 'u1', tenant_id: 't1' } } as never;
const scopeSvc = () => ({ resolve: jest.fn().mockResolvedValue(SCOPE) });
const ret = (v: string) => jest.fn().mockResolvedValue(v);

describe('activities controllers resolve the school scope for the actor then delegate', () => {
  it('event schedule', async () => {
    const scope = scopeSvc();
    const events = { scheduleEvent: ret('s'), changeEvent: ret('c') };
    const c = new ActivitiesEventScheduleController(
      scope as never,
      events as never,
    );
    const dto = { x: 1 } as never;
    await expect(c.schedule('a1', dto, req)).resolves.toBe('s');
    await expect(c.change('e1', dto, req)).resolves.toBe('c');
    expect(scope.resolve).toHaveBeenNthCalledWith(
      1,
      't1',
      'u1',
      'ACTIVITY_EVENT_SCHEDULE',
    );
    expect(scope.resolve).toHaveBeenNthCalledWith(
      2,
      't1',
      'u1',
      'ACTIVITY_EVENT_SCHEDULE',
    );
    expect(events.scheduleEvent).toHaveBeenCalledWith(SCOPE, 'u1', 'a1', dto);
    expect(events.changeEvent).toHaveBeenCalledWith(SCOPE, 'u1', 'e1', dto);
  });

  it('lists', async () => {
    const scope = scopeSvc();
    const lists = {
      listEvents: ret('e'),
      listParticipations: ret('p'),
      listResults: ret('r'),
    };
    const c = new ActivitiesListsController(scope as never, lists as never);
    const q = { limit: 5 } as never;
    await expect(c.events(q, req)).resolves.toBe('e');
    await expect(c.participations(q, req)).resolves.toBe('p');
    await expect(c.results(q, req)).resolves.toBe('r');
    expect(scope.resolve.mock.calls.map((x) => x[2])).toEqual([
      'ACTIVITY_EVENT_LIST',
      'ACTIVITY_PARTICIPATION_LIST',
      'ACTIVITY_RESULT_LIST',
    ]);
    expect(lists.listResults).toHaveBeenCalledWith(SCOPE, q);
  });

  it('publications', async () => {
    const scope = scopeSvc();
    const recognition = { publish: ret('rp'), withdraw: ret('rw') };
    const media = { publish: ret('mp'), withdraw: ret('mw') };
    const c = new ActivitiesPublicationsController(
      scope as never,
      recognition as never,
      media as never,
    );
    const dto = { reason: 'why', intent_id: 'i1' } as never;
    await expect(c.publishRecognition('r1', dto, req)).resolves.toBe('rp');
    await expect(c.withdrawRecognition('p1', dto, req)).resolves.toBe('rw');
    await expect(c.publishMedia(dto, req)).resolves.toBe('mp');
    await expect(c.withdrawMedia('m1', dto, req)).resolves.toBe('mw');
    expect(recognition.publish).toHaveBeenCalledWith(SCOPE, 'u1', 'r1', dto);
    expect(recognition.withdraw).toHaveBeenCalledWith(SCOPE, 'u1', 'p1', dto);
    expect(media.publish).toHaveBeenCalledWith(SCOPE, 'u1', dto);
    expect(media.withdraw).toHaveBeenCalledWith(SCOPE, 'u1', 'm1', 'why', 'i1');
    expect(scope.resolve).toHaveBeenCalledTimes(4);
  });

  it('records', async () => {
    const scope = scopeSvc();
    const records = {
      enrolLearner: ret('en'),
      withdrawParticipation: ret('wd'),
    };
    const c = new ActivitiesRecordsController(scope as never, records as never);
    const dto = { intent_id: 'i1' } as never;
    await expect(c.enrol('a1', dto, req)).resolves.toBe('en');
    await expect(c.withdraw('p1', dto, req)).resolves.toBe('wd');
    expect(records.enrolLearner).toHaveBeenCalledWith(SCOPE, 'u1', 'a1', dto);
    expect(records.withdrawParticipation).toHaveBeenCalledWith(
      SCOPE,
      'u1',
      'p1',
      'i1',
    );
  });

  it('results', async () => {
    const scope = scopeSvc();
    const results = { recordResult: ret('rr') };
    const corrections = { correctResult: ret('cr') };
    const c = new ActivitiesResultsController(
      scope as never,
      results as never,
      corrections as never,
    );
    const dto = { y: 1 } as never;
    await expect(c.recordResult('e1', dto, req)).resolves.toBe('rr');
    await expect(c.correct('r1', dto, req)).resolves.toBe('cr');
    expect(results.recordResult).toHaveBeenCalledWith(SCOPE, 'u1', 'e1', dto);
    expect(corrections.correctResult).toHaveBeenCalledWith(
      SCOPE,
      'u1',
      'r1',
      dto,
    );
  });

  it('refuses a request without an authenticated actor before resolving scope', async () => {
    const scope = scopeSvc();
    const c = new ActivitiesListsController(scope as never, {} as never);
    await expect(
      c.events({} as never, { user: {} } as never),
    ).rejects.toBeDefined();
    expect(scope.resolve).not.toHaveBeenCalled();
  });
});
