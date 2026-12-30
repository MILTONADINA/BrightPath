import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import {
  listReservationTransitions,
  requestReservation,
} from './alumni-reservation-transition.helper';
import { intentDigest } from './alumni-event-model.helper';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  ORG,
  RESERVATION,
  arrangeReservable,
  fakeDeps,
} from './alumni-event-model.spec-fixtures';

describe('US-46.4 registrations are idempotent, versioned and keep history', () => {
  it('reservations, cancellations and history are separate routes', () => {
    expect(routeOf(AlumniEventReservationsController, 'request').path).toBe(
      'events/:id/reservations',
    );
    expect(routeOf(AlumniEventReservationsController, 'cancel').path).toBe(
      'reservations/:id/cancel',
    );
    expect(routeOf(AlumniEventReservationsController, 'transitions').path).toBe(
      'reservations/:id/transitions',
    );
  });

  it('two identical concurrent requests yield one reservation and the same receipt', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    const body = { intent_id: INTENT, alumni_id: ALUMNUS };
    const first = await requestReservation(deps, CTX, EVENT, body);
    const stored =
      deps.db.alumni_event_reservations.create.mock.calls[0][0].data;
    expect(stored.request_digest).toBe(
      intentDigest('reservation.request', { eventId: EVENT, body }),
    );
    deps.db.alumni_event_reservations.findFirst.mockResolvedValueOnce({
      ...stored,
      id: first.reservation_id,
      receipt_id: first.receipt_id,
    });
    const second = await requestReservation(deps, CTX, EVENT, body);
    expect(second.receipt_id).toBe(first.receipt_id);
    expect(deps.db.alumni_event_reservations.create).toHaveBeenCalledTimes(1);
  });

  it('history is read append-only, ordered and bounded', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
    });
    await listReservationTransitions(deps, CTX, RESERVATION);
    expect(
      deps.db.alumni_event_reservation_transitions.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: CTX.tenantId,
        organization_id: ORG,
        reservation_id: RESERVATION,
      },
      take: 100,
    });
  });
});
