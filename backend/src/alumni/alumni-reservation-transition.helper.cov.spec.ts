import { intentDigest } from './alumni-event-model.helper';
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
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';
import {
  cancelGuest,
  cancelReservation,
  consumedUnits,
  requestReservation,
} from './alumni-reservation-transition.helper';

describe('consumedUnits', () => {
  it('adds reserved guests to consuming participant reservations', async () => {
    const tx = {
      alumni_event_reservations: { count: jest.fn().mockResolvedValue(2) },
      alumni_event_guests: { count: jest.fn().mockResolvedValue(3) },
    };
    const ctx = { tenantId: 'tenant-test-1' };
    await expect(
      consumedUnits(tx as never, ctx as never, 'evt-1', 'org-test-1'),
    ).resolves.toBe(5);
    expect(tx.alumni_event_reservations.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-test-1',
        organization_id: 'org-test-1',
        event_id: 'evt-1',
      }),
    });
  });
});

describe('reservation policy preconditions and transition replays', () => {
  const body = { intent_id: INTENT, alumni_id: ALUMNUS };
  const consent = { eventConsent: async () => true };
  const prior = (digest: string) => ({
    id: 'tr-1',
    receipt_id: 'rc-1',
    reservation_id: RESERVATION,
    guest_id: null,
    from_state: 'registered',
    to_state: 'cancelled',
    kind: 'TRANSITION',
    event_version: 1,
    occurred_at: new Date('2026-12-01T09:00:00.000Z'),
    occurred_local: '2026-12-01T12:00:00',
    intent_id: INTENT,
    request_digest: digest,
  });
  const reservationRow = {
    id: RESERVATION,
    organization_id: ORG,
    state: 'registered',
    event_version: 1,
  };

  it('refuses a published version that carries no registration policy', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion({ policy_version_id: null }),
    );
    const refused = await rejection(requestReservation(deps, CTX, EVENT, body));
    expect(refused.code).toBe('ALUMNI.EVENT.POLICY_REQUIRED');
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('refuses when the referenced policy version no longer resolves', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue(
      null,
    );
    const refused = await rejection(requestReservation(deps, CTX, EVENT, body));
    expect(refused.code).toBe('ALUMNI.EVENT.POLICY_REQUIRED');
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('cancelReservation replays a committed transition without writing', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservationRow,
    );
    deps.db.alumni_event_reservation_transitions.findFirst.mockResolvedValue(
      prior(
        intentDigest('reservation.cancel', {
          reservationId: RESERVATION,
          intentId: INTENT,
        }),
      ),
    );
    const out = await cancelReservation(deps, CTX, RESERVATION, INTENT);
    expect(out).toMatchObject({
      transition_id: 'tr-1',
      to_state: 'cancelled',
      intent_id: INTENT,
    });
    expect(deps.db.alumni_event_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('cancelReservation refuses an intent reused with different content', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservationRow,
    );
    deps.db.alumni_event_reservation_transitions.findFirst.mockResolvedValue(
      prior('different-digest'),
    );
    const refused = await rejection(
      cancelReservation(deps, CTX, RESERVATION, INTENT),
    );
    expect(refused.status).toBe(409);
    expect(refused.code).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
  });

  it('cancelGuest replays a committed guest transition without writing', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue(
      reservationRow,
    );
    deps.db.alumni_event_reservation_transitions.findFirst.mockResolvedValue({
      ...prior(
        intentDigest('guest.cancel', {
          reservationId: RESERVATION,
          guestId: GUEST,
          intentId: INTENT,
        }),
      ),
      guest_id: GUEST,
    });
    const out = await cancelGuest(deps, CTX, RESERVATION, GUEST, INTENT);
    expect(out).toMatchObject({ guest_id: GUEST, transition_id: 'tr-1' });
    expect(deps.db.alumni_event_guests.updateMany).not.toHaveBeenCalled();
  });
});
