import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { requestReservation } from './alumni-reservation-transition.helper';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  arrangeReservable,
  fakeDeps,
} from './alumni-event-model.spec-fixtures';

describe('US-46.5 check-in evidence is separate from registration', () => {
  it('check-in, correction and attendance are separate capabilities', () => {
    expect(routeOf(AlumniEventOperationsController, 'checkIn')).toMatchObject({
      path: 'events/:id/check-ins',
      capabilities: ['alumni.event.operate'],
    });
    expect(routeOf(AlumniEventOperationsController, 'correct').path).toBe(
      'check-ins/:id/corrections',
    );
    expect(routeOf(AlumniEventOperationsController, 'decide')).toMatchObject({
      path: 'events/:id/attendance-decisions',
      capabilities: ['alumni.event.attendance'],
    });
  });

  it('registering writes no check-in and no attendance decision', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(deps.db.alumni_event_check_ins.create).not.toHaveBeenCalled();
    expect(
      deps.db.alumni_event_attendance_decisions.create,
    ).not.toHaveBeenCalled();
  });
});
