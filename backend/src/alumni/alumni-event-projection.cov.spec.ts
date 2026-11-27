import { ErrorCode } from '../common/errors/error-codes';
import { intentDigest } from './alumni-event-model.helper';
import { recordAccommodation } from './alumni-event-projection.helper';

const ctx = {
  tenantId: 't1',
  actorUserId: 'u1',
  scope: { tenantWide: false, organizationIds: ['o1'] },
} as never;
const dto = {
  intent_id: 'i1',
  operational_adjustment: 'ground floor',
} as never;

function deps(over: { reservation?: unknown; prior?: unknown } = {}) {
  const prisma = {
    alumni_event_reservations: {
      findFirst: jest.fn(async () =>
        'reservation' in over
          ? over.reservation
          : { id: 'r1', organization_id: 'o1', state: 'registered' },
      ),
    },
    alumni_event_accommodations: {
      findFirst: jest.fn(async () => over.prior ?? null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'a1',
        ...data,
      })),
    },
    alumni_event_accommodation_bases: { create: jest.fn() },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, d: { prisma, audit: { logAwait: jest.fn() } } as never };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected refusal');
};

describe('recordAccommodation guards', () => {
  it('answers reservation-not-found for a reservation outside the actor school scope', async () => {
    const { d, prisma } = deps({ reservation: null });
    expect(await codeOf(recordAccommodation(d, ctx, 'r-x', dto))).toBe(
      ErrorCode.ALUMNI_RESERVATION_NOT_FOUND,
    );
    expect(prisma.alumni_event_reservations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r-x', tenant_id: 't1', organization_id: { in: ['o1'] } },
      }),
    );
  });

  it.each(['cancelled', 'expired'])(
    'refuses an accommodation on a %s reservation',
    async (state) => {
      const { d, prisma } = deps({
        reservation: { id: 'r1', organization_id: 'o1', state },
      });
      expect(await codeOf(recordAccommodation(d, ctx, 'r1', dto))).toBe(
        ErrorCode.ALUMNI_RESERVATION_TRANSITION_INVALID,
      );
      expect(prisma.alumni_event_accommodations.create).not.toHaveBeenCalled();
    },
  );

  it('replays the same intent and refuses a reused intent with another request', async () => {
    const digest = intentDigest('accommodation.record', {
      reservationId: 'r1',
      body: dto,
    });
    const prior = {
      id: 'a0',
      reservation_id: 'r1',
      operational_adjustment: 'ground floor',
      request_digest: digest,
    };
    const same = deps({ prior });
    expect(await recordAccommodation(same.d, ctx, 'r1', dto)).toEqual({
      id: 'a0',
      reservation_id: 'r1',
      operational_adjustment: 'ground floor',
    });
    expect(
      same.prisma.alumni_event_accommodations.create,
    ).not.toHaveBeenCalled();
    const other = deps({ prior: { ...prior, request_digest: 'different' } });
    expect(await codeOf(recordAccommodation(other.d, ctx, 'r1', dto))).toBe(
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  });
});
