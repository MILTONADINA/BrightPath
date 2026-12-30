import {
  cancelGuest,
  requestReservation,
} from './alumni-reservation-transition.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  GUEST,
  INTENT,
  ORG,
  RESERVATION,
  arrangeReservable,
  fakeDeps,
  openPolicy,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-010 guests are individual reservations consuming capacity per participant', () => {
  const guest = {
    display_name: 'Guest One',
    adult_attested: true,
    consent_ref: INTENT,
  };
  const consent = { eventConsent: async () => true };

  it('guests are refused while the guest identity minimum is undecided (LB-08)', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps, openPolicy({ capacity: 10 }));
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
        guests: [guest],
      }),
    );
    expect(refused.code).toBe('ALUMNI.GUEST.POLICY_UNDECIDED');
  });

  it('minor guests are refused even with a policy', async () => {
    const deps = fakeDeps(undefined, {
      ...consent,
      guestIdentityPolicy: async () => ({ version: 'v1' }),
    });
    arrangeReservable(deps, openPolicy({ capacity: 10 }));
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
        guests: [{ ...guest, adult_attested: false }],
      }),
    );
    expect(refused.code).toBe('ALUMNI.GUEST.MINOR_REFUSED');
  });

  it('each guest is one row and one capacity unit; over capacity is refused per participant', async () => {
    const deps = fakeDeps(undefined, {
      ...consent,
      guestIdentityPolicy: async () => ({ version: 'v1' }),
    });
    arrangeReservable(deps, openPolicy({ capacity: 3 }));
    const receipt = await requestReservation(deps, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
      guests: [guest, guest],
    });
    expect(receipt.guest_ids).toHaveLength(2);
    expect(deps.db.alumni_event_guests.create).toHaveBeenCalledTimes(2);
    const full = fakeDeps(undefined, {
      ...consent,
      guestIdentityPolicy: async () => ({ version: 'v1' }),
    });
    arrangeReservable(full, openPolicy({ capacity: 3 }));
    full.db.alumni_event_reservations.count.mockResolvedValue(1);
    expect(
      (
        await rejection(
          requestReservation(full, CTX, EVENT, {
            intent_id: INTENT,
            alumni_id: ALUMNUS,
            guests: [guest, guest],
          }),
        )
      ).code,
    ).toBe('ALUMNI.EVENT.CAPACITY_EXCEEDED');
  });

  it('cancelling one guest releases only that guest', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      event_version: 1,
      timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
    });
    deps.db.alumni_event_guests.findFirst.mockResolvedValue({
      id: GUEST,
      state: 'reserved',
    });
    const view = await cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT);
    expect(view).toMatchObject({
      guest_id: GUEST,
      from_state: 'reserved',
      to_state: 'cancelled',
    });
    expect(
      deps.db.alumni_event_guests.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ id: GUEST, state: 'reserved' });
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });
});
