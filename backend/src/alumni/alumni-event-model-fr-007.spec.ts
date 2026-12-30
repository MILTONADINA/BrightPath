import { requestReservation } from './alumni-reservation-transition.helper';
import { intentDigest } from './alumni-event-model.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  RESERVATION,
  arrangeReservable,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-007 versioned reservation lifecycle with idempotent replay', () => {
  const body = { intent_id: INTENT, alumni_id: ALUMNUS };
  const consent = { eventConsent: async () => true };

  it('records requested then registered transitions with receipt, local value and event version', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    const receipt = await requestReservation(deps, CTX, EVENT, body);
    expect(receipt).toMatchObject({
      state: 'registered',
      event_version: 1,
      intent_id: INTENT,
      source: 'operator',
    });
    expect(receipt.received_local).toBe('2026-12-01T12:00:00');
    const transitions =
      deps.db.alumni_event_reservation_transitions.createMany.mock.calls[0][0]
        .data;
    expect(
      transitions.map((t: { from_state: string | null; to_state: string }) => [
        t.from_state,
        t.to_state,
      ]),
    ).toEqual([
      [null, 'requested'],
      ['requested', 'registered'],
    ]);
  });

  it('a replay returns the original receipt and writes nothing', async () => {
    const deps = fakeDeps(undefined, consent);
    const digest = intentDigest('reservation.request', {
      eventId: EVENT,
      body,
    });
    deps.db.alumni_event_reservations.findFirst.mockResolvedValueOnce({
      id: RESERVATION,
      receipt_id: 'receipt-1',
      state: 'registered',
      event_id: EVENT,
      event_version: 1,
      received_at_utc: new Date(),
      received_local: 'x',
      timezone_calendar_version: 'v',
      source: 'operator',
      intent_id: INTENT,
      request_digest: digest,
    });
    const receipt = await requestReservation(deps, CTX, EVENT, body);
    expect(receipt.receipt_id).toBe('receipt-1');
    expect(deps.db.alumni_event_reservations.create).not.toHaveBeenCalled();
  });

  it('the same intent with different content is a 409', async () => {
    const deps = fakeDeps(undefined, consent);
    deps.db.alumni_event_reservations.findFirst.mockResolvedValueOnce({
      id: RESERVATION,
      request_digest: 'other',
    });
    const refused = await rejection(requestReservation(deps, CTX, EVENT, body));
    expect(refused.status).toBe(409);
    expect(refused.code).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
  });

  it('the racer for the last place is refused at capacity (no waitlist by default)', async () => {
    const deps = fakeDeps(undefined, consent);
    arrangeReservable(deps);
    deps.db.alumni_event_reservations.count.mockResolvedValue(1);
    const refused = await rejection(requestReservation(deps, CTX, EVENT, body));
    expect(refused.code).toBe('ALUMNI.EVENT.CAPACITY_EXCEEDED');
  });
});
