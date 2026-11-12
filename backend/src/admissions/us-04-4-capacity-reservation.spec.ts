import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { releaseOfferReservation } from './admissions-capacity-helper';
import {
  AdmissionsApplicationSignals,
  deriveDisplayState,
} from './admissions-application-query-helper';
import { ADMISSIONS_DISPLAY_STATES } from './dto/list-applications.query.dto';
import {
  build,
  codeOf,
  dto,
  offerId,
  requestAs,
  SCHOOL,
  TENANT,
} from './testing/admissions-capacity.spec-helper';

// US-04.4 (features/feature-04-admissions.md), implemented by FR-005. The real
// capacity controller/service and the real release helper run against the shared
// in-memory double, which enforces the migration's partial unique indexes (one
// active holder per slot, one active reservation per offer, one row per intent)
// with P2002 and undoes only a failed transaction's own rows.

const RELEASED_AT = new Date('2026-12-16T00:00:00Z');

type Harness = Awaited<ReturnType<typeof build>>;

function release(
  h: Harness,
  offer: string,
  state: 'RELEASED' | 'EXPIRED',
): Promise<boolean> {
  return releaseOfferReservation(
    h.double.prisma as unknown as Prisma.TransactionClient,
    h.audit as unknown as AuditService,
    { tenantId: TENANT, organizationId: SCHOOL, offerId: offer, actorId: null },
    state,
    RELEASED_AT,
  );
}

function active(h: Harness) {
  return h.double.tables.admission_capacity_reservations.filter(
    (row) => row.state === 'RESERVED',
  );
}

describe('BPA-ADMISSIONS US-04.4 exact capacity reservation and release', () => {
  it('BP-ADMISSION-CAPACITY-RESERVE-AC-001: Capacity reservation: the last place cannot be reserved twice and ambiguity never reads as admission', async () => {
    // Three candidates race for the one remaining place.
    const h = await build({ capacity: 1, offers: 3 });
    const outcomes = await Promise.allSettled(
      [1, 2, 3].map((n) =>
        h.controller.reserve(
          requestAs(TENANT),
          offerId(n),
          dto({ intent_id: `intent-us044-race-${n}` }),
        ),
      ),
    );

    const won = outcomes.filter((o) => o.status === 'fulfilled');
    const lost = outcomes.filter(
      (o): o is PromiseRejectedResult => o.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(2);
    for (const outcome of lost) {
      expect([
        ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED,
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      ]).toContain(codeOf(outcome.reason));
    }
    expect(active(h)).toHaveLength(1);
    expect(active(h)[0].slot_no).toBe(1);
    // A held place is a reservation, never an accepted admission: every offer is
    // still ISSUED (not ACCEPTED) and the reservation state is RESERVED.
    expect(
      h.double.tables.admission_offers.map((row) => row.offer_state),
    ).toEqual(['ISSUED', 'ISSUED', 'ISSUED']);
    expect(h.double.prisma).not.toHaveProperty('enrollments');
    expect(h.double.tables.admission_outbox).toHaveLength(1);
  });

  it('BP-ADMISSION-CAPACITY-RESERVE-AC-001: a lost response replays the original reservation and holds the place once', async () => {
    const h = await build({ capacity: 2 });
    const first = await h.controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto(),
    );

    // The client never saw the answer and retries the same intent twice, once
    // concurrently with itself.
    const retries = await Promise.all([
      h.controller.reserve(requestAs(TENANT), offerId(1), dto()),
      h.controller.reserve(requestAs(TENANT), offerId(1), dto()),
    ]);

    for (const retry of retries) {
      expect(retry).toMatchObject({ id: first.id, slot_no: first.slot_no });
    }
    expect(active(h)).toHaveLength(1);
    expect(h.double.tables.admission_outbox).toHaveLength(1);
    expect(h.audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('BP-ADMISSION-CAPACITY-RESERVE-AC-001: expiry releases capacity once, and the freed place is reservable exactly once', async () => {
    const h = await build({ capacity: 1, offers: 3 });
    await h.controller.reserve(requestAs(TENANT), offerId(1), dto());

    // Expiry races a supersession release of the same offer, then the expiry
    // job repeats after a lost response: exactly one transition wins.
    const raced = await Promise.all([
      release(h, offerId(1), 'EXPIRED'),
      release(h, offerId(1), 'RELEASED'),
    ]);
    const repeat = await release(h, offerId(1), 'EXPIRED');

    expect(raced.filter(Boolean)).toHaveLength(1);
    expect(repeat).toBe(false);
    expect(active(h)).toHaveLength(0);
    const released = h.double.tables.admission_capacity_reservations[0];
    expect(['EXPIRED', 'RELEASED']).toContain(released.state);
    expect(released.released_at).toEqual(RELEASED_AT);
    const releaseFacts = h.double.tables.admission_outbox.filter((row) =>
      String(row.event_type).match(/^ADMISSION_CAPACITY_(EXPIRED|RELEASED)$/),
    );
    expect(releaseFacts).toHaveLength(1);
    // Reserve + one release: two audit rows, no more.
    expect(h.audit.logAwait).toHaveBeenCalledTimes(2);

    // The freed place goes to exactly one of two waiting candidates.
    const next = await Promise.allSettled([
      h.controller.reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-us044-next-2' }),
      ),
      h.controller.reserve(
        requestAs(TENANT),
        offerId(3),
        dto({ intent_id: 'intent-us044-next-3' }),
      ),
    ]);
    expect(next.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(active(h)).toHaveLength(1);
    expect(active(h)[0].slot_no).toBe(1);
  });

  it('BP-ADMISSION-CAPACITY-RESERVE-AC-001: a release with no held place changes and audits nothing', async () => {
    const h = await build({ capacity: 1 });

    await expect(release(h, offerId(1), 'EXPIRED')).resolves.toBe(false);
    expect(h.audit.logAwait).not.toHaveBeenCalled();
    expect(h.double.tables.admission_outbox).toHaveLength(0);
  });

  it('BP-ADMISSION-CAPACITY-RESERVE-AC-001: an ambiguous multi-step state is surfaced as pending, never as admitted', async () => {
    const h = await build({ capacity: 1 });
    await h.controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto({ intent_id: 'intent-us044-pending-1' }),
    );
    const held = active(h)[0];
    const signals = (
      overrides: Partial<AdmissionsApplicationSignals>,
    ): AdmissionsApplicationSignals => ({
      review: null,
      correction: null,
      evidence: null,
      offer: { id: offerId(1), offer_state: 'ISSUED', offer_version: 1 },
      reservation: {
        id: String(held.id),
        offer_id: String(held.offer_id),
        state: String(held.state),
        expires_at: held.expires_at as Date,
        released_at: null,
      },
      response: null,
      ...overrides,
    });

    // A reserved place with no confirmed response reads as pending.
    expect(deriveDisplayState('OFFERED', signals({}))).toBe(
      'PENDING_NOT_ADMITTED',
    );
    // A lost response: the application moved but no response row is visible.
    expect(
      deriveDisplayState(
        'ACCEPTED',
        signals({
          offer: { id: offerId(1), offer_state: 'ACCEPTED', offer_version: 1 },
        }),
      ),
    ).toBe('PENDING_NOT_ADMITTED');

    // Expiry releases the place once; the read model then shows the lapse.
    await expect(release(h, offerId(1), 'EXPIRED')).resolves.toBe(true);
    const released = h.double.tables.admission_capacity_reservations[0];
    expect(released.state).toBe('EXPIRED');
    expect(
      deriveDisplayState(
        'OFFERED',
        signals({
          offer: { id: offerId(1), offer_state: 'EXPIRED', offer_version: 1 },
          reservation: {
            id: String(released.id),
            offer_id: String(released.offer_id),
            state: 'EXPIRED',
            expires_at: released.expires_at as Date,
            released_at: RELEASED_AT,
          },
        }),
      ),
    ).toBe('OFFER_EXPIRED');
    // No display value ever claims admission or enrolment.
    expect(ADMISSIONS_DISPLAY_STATES).not.toContain('ADMITTED');
    expect(ADMISSIONS_DISPLAY_STATES).not.toContain('ENROLLED');
  });
});
