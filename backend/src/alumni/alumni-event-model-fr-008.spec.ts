import {
  cancelReservation,
  requestReservation,
} from './alumni-reservation-transition.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  INTENT_2,
  ORG,
  RESERVATION,
  arrangeReservable,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-008 cancel then re-register appends history without a duplicate active place', () => {
  const reservation = {
    id: RESERVATION,
    tenant_id: 't',
    organization_id: ORG,
    event_id: EVENT,
    event_version: 1,
    state: 'registered',
    timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
  };

  it('cancellation appends a transition and moves the projection with CAS', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(reservation);
    await cancelReservation(deps, CTX, RESERVATION, INTENT);
    expect(
      deps.db.alumni_event_reservations.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ state: 'registered' });
    expect(
      deps.db.alumni_event_reservation_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      from_state: 'registered',
      to_state: 'cancelled',
      intent_id: INTENT,
    });
  });

  it('a cancelled reservation cannot be cancelled or reactivated again', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      ...reservation,
      state: 'cancelled',
    });
    expect(
      (await rejection(cancelReservation(deps, CTX, RESERVATION, INTENT_2)))
        .code,
    ).toBe('ALUMNI.RESERVATION.TRANSITION_INVALID');
  });

  it('re-registering creates a new row and never updates the cancelled one', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT_2,
      alumni_id: ALUMNUS,
    });
    expect(deps.db.alumni_event_reservations.create).toHaveBeenCalledTimes(1);
    expect(deps.db.alumni_event_reservations.update).not.toHaveBeenCalled();
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('a second active place for the same alumnus is refused', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    deps.db.alumni_event_reservations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESERVATION });
    expect(
      (
        await rejection(
          requestReservation(deps, CTX, EVENT, {
            intent_id: INTENT_2,
            alumni_id: ALUMNUS,
          }),
        )
      ).code,
    ).toBe('ALUMNI.RESERVATION.DUPLICATE_ACTIVE');
  });
});
