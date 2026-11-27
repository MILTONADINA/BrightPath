import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { SLUG_RESERVATION_TTL_MS } from './slug-claim.helper';
import { SlugClaimService } from './slug-claim.service';
import { makeClaimsDb } from './testing/claims-db.fixture';

const TENANT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');

async function rejection(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException) return e;
    throw e;
  }
  throw new Error('expected a DomainException');
}

describe('SlugClaimService edges', () => {
  const setup = () => {
    const db = makeClaimsDb();
    return { db, service: new SlugClaimService(db.prisma) };
  };

  it('answers a reserved word exactly like a held slug without touching the database', async () => {
    const { db, service } = setup();
    const denied = await rejection(
      service.reserve(TENANT, ACTOR, { slug: 'admin', intent_id: 'i1' }, T0),
    );
    expect(denied.code).toBe(ErrorCode.SLUG_CONFLICT);
    const inTx = await rejection(
      service.reserveInTx(
        {} as never,
        TENANT,
        ACTOR,
        { slug: 'admin', intent_id: 'i1' },
        T0,
      ),
    );
    expect(inTx.code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(db.slugClaims.rows).toHaveLength(0);
  });

  it('maps a unique violation to a slug conflict and rethrows other errors', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const a = new SlugClaimService({
      $transaction: jest.fn().mockRejectedValue(unique),
    } as never);
    expect(
      (
        await rejection(
          a.reserve(TENANT, ACTOR, { slug: 'green-hill', intent_id: 'i1' }, T0),
        )
      ).code,
    ).toBe(ErrorCode.SLUG_CONFLICT);
    const b = new SlugClaimService({
      $transaction: jest.fn().mockRejectedValue(new Error('boom')),
    } as never);
    await expect(
      b.reserve(TENANT, ACTOR, { slug: 'green-hill', intent_id: 'i1' }, T0),
    ).rejects.toThrow('boom');
  });

  it('replays a reserve intent to the same claim', async () => {
    const { db, service } = setup();
    const a = await service.reserve(
      TENANT,
      ACTOR,
      { slug: 'green-hill', intent_id: 'i1' },
      T0,
    );
    const b = await service.reserve(
      TENANT,
      ACTOR,
      { slug: 'green-hill', intent_id: 'i1' },
      T0,
    );
    expect(b.id).toBe(a.id);
    expect(db.slugClaims.rows).toHaveLength(1);
  });

  it('confirm then release walk the state machine, are idempotent, and refuse a bad transition', async () => {
    const { db, service } = setup();
    const claim = await service.reserve(
      TENANT,
      ACTOR,
      { slug: 'green-hill', intent_id: 'i1' },
      T0,
    );
    const soon = new Date(T0.getTime() + 1000);
    const confirmed = await service.confirm(
      TENANT,
      claim.id,
      ACTOR,
      { intent_id: 'c1' },
      soon,
    );
    expect(confirmed.state).toBe('confirmed');
    const replay = await service.confirm(
      TENANT,
      claim.id,
      ACTOR,
      { intent_id: 'c1' },
      soon,
    );
    expect(replay.state).toBe('confirmed');
    const sameTarget = await service.confirm(
      TENANT,
      claim.id,
      ACTOR,
      { intent_id: 'c2' },
      soon,
    );
    expect(sameTarget.state).toBe('confirmed');
    const released = await service.release(
      TENANT,
      claim.id,
      ACTOR,
      { intent_id: 'r1' },
      soon,
    );
    expect(released.state).toBe('released');
    const bad = await rejection(
      service.confirm(TENANT, claim.id, ACTOR, { intent_id: 'c3' }, soon),
    );
    expect(bad.code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(db.events.rows.map((e) => e.transition)).toEqual([
      'reserve',
      'confirm',
      'release',
    ]);
  });

  it('a stale reservation expires and the slug can be reserved again', async () => {
    const { service } = setup();
    await service.reserve(
      TENANT,
      ACTOR,
      { slug: 'green-hill', intent_id: 'i1' },
      T0,
    );
    const held = await rejection(
      service.reserve(
        '44444444-4444-4444-8444-444444444444',
        ACTOR,
        { slug: 'green-hill', intent_id: 'i2' },
        T0,
      ),
    );
    expect(held.code).toBe(ErrorCode.SLUG_CONFLICT);
    const later = new Date(T0.getTime() + SLUG_RESERVATION_TTL_MS + 1);
    const again = await service.reserve(
      '44444444-4444-4444-8444-444444444444',
      ACTOR,
      { slug: 'green-hill', intent_id: 'i3' },
      later,
    );
    expect(again.state).toBe('reserved');
  });
});
