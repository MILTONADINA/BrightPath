import {
  cancelGuest,
  cancelReservation,
  carryActiveReservations,
  listEventReservations,
  listReservationTransitions,
} from './alumni-reservation-transition.helper';
import {
  CTX,
  EVENT,
  GUEST,
  INTENT,
  ORG,
  RESERVATION,
  TENANT,
  fakeDeps,
  publishedEvent,
  rejection,
} from './alumni-event-model.spec-fixtures';

const TZV = 'gregory@iana-tzdata-2025b/Africa/Nairobi';
const reservation = (state = 'registered') => ({
  id: RESERVATION,
  organization_id: ORG,
  event_id: EVENT,
  event_version: 1,
  state,
  timezone_calendar_version: TZV,
});

describe('carryActiveReservations', () => {
  const input = {
    eventId: EVENT,
    organizationId: ORG,
    toVersion: 2,
    intentId: INTENT,
    timezoneCalendarVersion: TZV,
    timezone: 'Africa/Nairobi',
  };

  it('pages by id cursor, appends VERSION_CARRIED rows and never rewrites a reservation', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findMany
      .mockResolvedValueOnce([
        { id: 'r-1', state: 'registered' },
        { id: 'r-2', state: 'waitlisted' },
      ])
      .mockResolvedValueOnce([{ id: 'r-3', state: 'registered' }])
      .mockResolvedValueOnce([]);
    const carried = await carryActiveReservations(
      deps,
      deps.db as never,
      CTX,
      input,
    );
    expect(carried).toBe(3);
    const calls = deps.db.alumni_event_reservations.findMany.mock.calls;
    expect(calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      event_version: { lt: 2 },
    });
    expect(calls[0][0].where.id).toBeUndefined();
    expect(calls[1][0].where.id).toEqual({ gt: 'r-2' });
    expect(calls[2][0].where.id).toEqual({ gt: 'r-3' });
    const rows =
      deps.db.alumni_event_reservation_transitions.createMany.mock.calls[0][0]
        .data;
    expect(rows[1]).toMatchObject({
      kind: 'VERSION_CARRIED',
      from_state: 'waitlisted',
      to_state: 'waitlisted',
      event_version: 2,
    });
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('returns 0 without writing when nothing is active', async () => {
    const deps = fakeDeps();
    expect(
      await carryActiveReservations(deps, deps.db as never, CTX, input),
    ).toBe(0);
    expect(
      deps.db.alumni_event_reservation_transitions.createMany,
    ).not.toHaveBeenCalled();
  });
});

describe('listEventReservations', () => {
  it('clamps the limit to 100, applies the keyset cursor and reports the next cursor', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    const row = (id: string) => ({
      id,
      receipt_id: `rc-${id}`,
      event_id: EVENT,
      event_version: 1,
      state: 'registered',
      alumni_id: 'a-1',
      alumni_event_guests: [
        { id: GUEST, display_name: 'G', state: 'reserved' },
      ],
    });
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([
      row('r-1'),
      row('r-2'),
      row('r-3'),
    ]);
    const out = await listEventReservations(deps, CTX, EVENT, {
      limit: 2,
      cursor: 'r-0',
    });
    expect(out.items).toHaveLength(2);
    expect(out.next_cursor).toBe(out.items[1].reservation_id);
    const args = deps.db.alumni_event_reservations.findMany.mock.calls[0][0];
    expect(args.take).toBe(3);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      event_id: EVENT,
      id: { gt: 'r-0' },
    });
    await listEventReservations(deps, CTX, EVENT, { limit: 5000 });
    expect(
      deps.db.alumni_event_reservations.findMany.mock.calls[1][0].take,
    ).toBe(101);
    expect(
      deps.db.alumni_event_reservations.findMany.mock.calls[1][0].where.id,
    ).toBeUndefined();
  });

  it('has no next cursor on the last page', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([]);
    expect(
      (await listEventReservations(deps, CTX, EVENT, {})).next_cursor,
    ).toBeNull();
  });
});

describe('listReservationTransitions', () => {
  it('is bounded and scoped to the resolved reservation organization; unknown reservation is not found', async () => {
    const deps = fakeDeps();
    expect(
      (await rejection(listReservationTransitions(deps, CTX, RESERVATION)))
        .status,
    ).toBe(404);
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservation(),
    );
    const out = await listReservationTransitions(deps, CTX, RESERVATION);
    expect(out.items).toEqual([]);
    expect(
      deps.db.alumni_event_reservation_transitions.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          reservation_id: RESERVATION,
        },
        take: 100,
      }),
    );
    expect(
      deps.db.alumni_event_reservations.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        id: RESERVATION,
        tenant_id: TENANT,
        organization_id: { in: [ORG] },
      },
    });
  });
});

describe('cancelReservation / cancelGuest concurrency and state refusals', () => {
  it('refuses a reservation that changed between read and compare-and-set', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservation(),
    );
    deps.db.alumni_event_reservations.updateMany.mockResolvedValue({
      count: 0,
    });
    const refused = await rejection(
      cancelReservation(deps, CTX, RESERVATION, INTENT),
    );
    expect(refused.code).toBe('ALUMNI.RESERVATION.TRANSITION_INVALID');
    expect(
      deps.db.alumni_event_reservation_transitions.create,
    ).not.toHaveBeenCalled();
  });

  it('records one transition per active guest when cancelling a reservation', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservation(),
    );
    deps.db.alumni_event_guests.findMany.mockResolvedValue([
      { id: GUEST, state: 'reserved' },
    ]);
    await cancelReservation(deps, CTX, RESERVATION, INTENT);
    const rows =
      deps.db.alumni_event_reservation_transitions.createMany.mock.calls[0][0]
        .data;
    expect(rows).toEqual([
      expect.objectContaining({
        guest_id: GUEST,
        from_state: 'reserved',
        to_state: 'cancelled',
      }),
    ]);
  });

  it('refuses cancelling a guest who is unknown, already cancelled, or changed concurrently', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservation(),
    );
    expect(
      (await rejection(cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT)))
        .status,
    ).toBe(404);
    deps.db.alumni_event_guests.findFirst.mockResolvedValue({
      id: GUEST,
      state: 'cancelled',
    });
    expect(
      (await rejection(cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT)))
        .code,
    ).toBe('ALUMNI.RESERVATION.TRANSITION_INVALID');
    deps.db.alumni_event_guests.findFirst.mockResolvedValue({
      id: GUEST,
      state: 'reserved',
    });
    deps.db.alumni_event_guests.updateMany.mockResolvedValue({ count: 0 });
    expect(
      (await rejection(cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT)))
        .code,
    ).toBe('ALUMNI.RESERVATION.TRANSITION_INVALID');
    expect(
      deps.db.alumni_event_reservation_transitions.create,
    ).not.toHaveBeenCalled();
  });
});
