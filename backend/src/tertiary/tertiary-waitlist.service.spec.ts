import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  nextWaitlistPosition,
  waitlistOfferCount,
} from './tertiary-admission-rules.helper';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
import {
  ACTOR,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });

async function setup(applicants = 3) {
  const w = makeWorld();
  w.seedPolicies(['waitlist', 'programme']);
  const offering = w.seedOffering();
  const args = [w.prisma, w.audit as never] as const;
  const waitlist = new TertiaryWaitlistService(...args);
  const release = new TertiaryWaitlistReleaseService(...args);
  const responses = new TertiaryWaitlistResponseService(...args);
  const cases: string[] = [];
  for (let i = 1; i <= applicants; i++) {
    const row = w.db.seed('tertiary_admission_cases', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offering_id: offering.id,
      applicant_ref: `applicant-${i}`,
      applicant_user_id: null,
      declared_conflict_user_ids: [],
      status: 'WAITLISTED',
      version: 2,
      evidence: [],
      evidence_status: 'VALID',
      submitted_by: ACTOR,
      intent_id: `intent-case-${i}`,
    });
    cases.push(row.id as string);
    await waitlist.join(w.actor, offering.id, {
      organization_id: SCHOOL,
      case_id: row.id as string,
      intent_id: `intent-join-${i}`,
    });
  }
  const releasePlace = (n: number, ref = 'place-1') =>
    release.release(w.actor, offering.id, {
      organization_id: SCHOOL,
      release_ref: ref,
      intent_id: `intent-release-${n}`,
    });
  const respond = (offerId: string, over: Record<string, unknown> = {}) =>
    responses.respond(w.actor, offerId, {
      organization_id: SCHOOL,
      response: 'ACCEPT',
      applicant_ref: 'applicant-1',
      intent_id: 'intent-wl-accept-1',
      ...over,
    } as never);
  return {
    w,
    offering,
    waitlist,
    release,
    responses,
    cases,
    releasePlace,
    respond,
  };
}

const positions = (s: Awaited<ReturnType<typeof setup>>) =>
  s.w.db
    .rows('tertiary_admission_waitlist_positions')
    .map((p) => [p.priority_rank, p.state]);

describe('FR-006 / US-84.5 BP-BLUEPRINT-0546-WAITLIST-001: bounded waitlist offers', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-006: priority rules pick the next waiting position and an offer is bounded to one per position', () => {
    const p = (rank: number, at: string, state = 'WAITING') => ({
      priority_rank: rank,
      created_at: new Date(at),
      state,
    });
    const list = [
      p(2, '2026-01-01T00:00:00Z'),
      p(1, '2026-02-01T00:00:00Z'),
      p(3, '2025-01-01T00:00:00Z', 'OFFERED'),
    ];
    expect(nextWaitlistPosition(list, 'rank_order')?.priority_rank).toBe(1);
    expect(nextWaitlistPosition(list, 'application_order')?.priority_rank).toBe(
      2,
    );
    expect(
      nextWaitlistPosition(
        [p(1, '2026-01-01T00:00:00Z', 'ENROLLED')],
        'rank_order',
      ),
    ).toBeNull();
    expect(
      waitlistOfferCount(
        { state: 'WAITING', current_offers: 0 },
        { offer_expiry_minutes: 5 },
      ),
    ).toBe(1);
    expect(
      waitlistOfferCount(
        { state: 'WAITING', current_offers: 1 },
        { offer_expiry_minutes: 5 },
      ),
    ).toBe(0);
    expect(
      waitlistOfferCount(
        { state: 'OFFERED', current_offers: 0 },
        { offer_expiry_minutes: 5 },
      ),
    ).toBe(0);
  });

  it('FR-006: releasing one place offers it to the first applicant under the configured priority, bounded by the policy expiry', async () => {
    const s = await setup();
    const out = await s.releasePlace(1);
    expect(out).toMatchObject({ issued: true, replayed: false });
    expect(out.offer.expires_at).toBe('2026-06-15T11:30:00.000Z'); // policy offer_expiry_minutes = 90
    expect(positions(s)).toEqual([
      [1, 'OFFERED'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);
  });

  it('SC-004 US-84.5: 50 workers releasing one place produce exactly one current offer and no other position changes', async () => {
    const s = await setup();
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, n) => s.releasePlace(n)),
    );
    expect(results.filter((r) => r.issued)).toHaveLength(1);
    const current = s.w.db
      .rows('tertiary_admission_waitlist_offers')
      .filter((o) => o.state === 'CURRENT');
    expect(current).toHaveLength(1);
    expect(new Set(results.map((r) => r.offer.id))).toEqual(
      new Set([current[0].id]),
    );
    expect(positions(s)).toEqual([
      [1, 'OFFERED'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
  });

  it('FR-006: a replayed or lost release delivery returns the same offer and issues nothing new', async () => {
    const s = await setup();
    const first = await s.releasePlace(1);
    const again = await s.releasePlace(1);
    expect(again).toMatchObject({ issued: false, replayed: true });
    expect(again.offer.id).toBe(first.offer.id);
    await expect(
      s.release.release(s.w.actor, s.offering.id, {
        organization_id: SCHOOL,
        release_ref: 'another-place',
        intent_id: 'intent-release-1',
      }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    // A second place is a second offer to the next applicant.
    const second = await s.releasePlace(2, 'place-2');
    expect(second.issued).toBe(true);
    expect(positions(s)).toEqual([
      [1, 'OFFERED'],
      [2, 'OFFERED'],
      [3, 'WAITING'],
    ]);
  });

  it('FR-006: a response replays idempotently after a lost delivery, enrols nobody and keeps response history', async () => {
    const s = await setup();
    const { offer } = await s.releasePlace(1);
    const first = await s.respond(offer.id);
    const retry = await s.respond(offer.id);
    expect(first).toMatchObject({ state: 'ACCEPTED', replayed: false });
    expect(retry).toMatchObject({ state: 'ACCEPTED', replayed: true });
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);
    const stored = s.w.db.rows('tertiary_admission_waitlist_offers')[0];
    expect(
      (stored.response_history as Array<{ event: string }>).map((h) => h.event),
    ).toEqual(['ISSUED', 'ACCEPT']);
    expect(s.w.db.rows('tertiary_admission_cases')[0].status).toBe(
      'OFFER_ACCEPTED',
    );
    await expect(
      s.respond(offer.id, { response: 'DECLINE' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
  });

  it('US-84.5: an expired response is refused, enrols nobody and erases no other position (retain policy keeps the expired one waiting)', async () => {
    const s = await setup();
    const { offer } = await s.releasePlace(1);
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date('2026-06-15T11:30:00Z')); // exactly the expiry instant
    await expect(s.respond(offer.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_OFFER_EXPIRED),
    );
    expect(s.w.db.rows('tertiary_admission_waitlist_offers')[0].state).toBe(
      'EXPIRED',
    );
    expect(positions(s)).toEqual([
      [1, 'WAITING'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
    expect(s.w.db.rows('tertiary_enrolments')).toHaveLength(0);
    // The released place can now be offered again.
    expect((await s.releasePlace(9)).issued).toBe(true);
  });

  it('FR-006: a decline withdraws only that applicant; others keep their positions', async () => {
    const s = await setup();
    const { offer } = await s.releasePlace(1);
    await s.respond(offer.id, { response: 'DECLINE' });
    expect(positions(s)).toEqual([
      [1, 'WITHDRAWN'],
      [2, 'WAITING'],
      [3, 'WAITING'],
    ]);
    expect((await s.releasePlace(2)).issued).toBe(true);
    expect(positions(s)).toEqual([
      [1, 'WITHDRAWN'],
      [2, 'OFFERED'],
      [3, 'WAITING'],
    ]);
  });

  it('FR-006: another applicant, a wrong school or a missing policy cannot answer or release', async () => {
    const s = await setup();
    const { offer } = await s.releasePlace(1);
    await expect(
      s.respond(offer.id, { applicant_ref: 'applicant-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      s.responses.respond(actorFor([SIBLING_SCHOOL]), offer.id, {
        organization_id: SIBLING_SCHOOL,
        response: 'ACCEPT',
        applicant_ref: 'applicant-1',
        intent_id: 'intent-x',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_POLICY_MISSING));
    s.w.db.rows('tertiary_policy_versions').splice(0);
    await expect(s.releasePlace(5, 'place-5')).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'waitlist' },
      },
    });
  });

  it('FR-006: an empty waitlist answers no current offer', async () => {
    const s = await setup(0);
    await expect(s.releasePlace(1)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_WAITLIST_NO_CURRENT_OFFER),
    );
  });

  it('FR-006: only a waitlisted application of the offering joins, once, with a fresh rank', async () => {
    const s = await setup(1);
    const row = s.w.db.rows('tertiary_admission_cases')[0];
    row.status = 'SUBMITTED';
    await expect(
      s.waitlist.join(s.w.actor, s.offering.id, {
        organization_id: SCHOOL,
        case_id: row.id as string,
        intent_id: 'intent-join-again',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    expect(
      (
        await s.waitlist.join(s.w.actor, s.offering.id, {
          organization_id: SCHOOL,
          case_id: row.id as string,
          intent_id: 'intent-join-1',
        })
      ).replayed,
    ).toBe(true);
  });
});

describe('FR-006 place release edge paths', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());
  /** The memory client is a Proxy, so overrides wrap it rather than spy on it. */
  const wrap = (base: object, over: Record<string, unknown>): never =>
    new Proxy(
      {},
      {
        get: (_t, n: string) =>
          n in over ? over[n] : (base as Record<string, unknown>)[n],
      },
    ) as never;
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
  const releaseWith = (
    s: Awaited<ReturnType<typeof setup>>,
    over: Record<string, unknown>,
    n = 9,
    ref = 'place-1',
  ) =>
    new TertiaryWaitlistReleaseService(
      wrap(s.w.prisma, over),
      s.w.audit as never,
    ).release(s.w.actor, s.offering.id, {
      organization_id: SCHOOL,
      release_ref: ref,
      intent_id: `intent-release-x${n}`,
    });
  /** findFirst on offers: the first `nulls` calls see nothing, later calls read the store. */
  const offersHiding = (
    s: Awaited<ReturnType<typeof setup>>,
    nulls: number,
  ) => {
    const real = s.w.prisma.tertiary_admission_waitlist_offers;
    let n = 0;
    return wrap(real, {
      findFirst: (a: never) =>
        n++ < nulls ? Promise.resolve(null) : real.findFirst(a),
    });
  };

  it('an unknown or unpublished offering is not found', async () => {
    const s = await setup(1);
    await expect(
      s.release.release(s.w.actor, randomUUID(), {
        organization_id: SCHOOL,
        release_ref: 'p',
        intent_id: 'intent-r-nf',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
  });

  it('a second delivery for an offered place returns the standing offer and issues nothing', async () => {
    const s = await setup();
    const first = await s.releasePlace(1);
    const other = await s.releasePlace(2);
    expect(other).toMatchObject({ issued: false, replayed: false });
    expect(other.offer.id).toBe(first.offer.id);
  });

  it('with nobody waiting the release is refused', async () => {
    const s = await setup(0);
    await expect(s.releasePlace(1)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_WAITLIST_NO_CURRENT_OFFER),
    );
  });

  it('with nobody waiting, an offer made concurrently for the place is returned', async () => {
    const s = await setup(1);
    const first = await s.releasePlace(1);
    // byIntent and the first current-offer read miss; the queue is now empty; the re-read finds the winner.
    const out = await releaseWith(s, {
      tertiary_admission_waitlist_offers: offersHiding(s, 2),
    });
    expect(out).toMatchObject({ issued: false, replayed: false });
    expect(out.offer.id).toBe(first.offer.id);
  });

  it('a changed applicant position rolls the offer back and is a state conflict', async () => {
    const s = await setup(1);
    const $transaction = (cb: (tx: unknown) => unknown) =>
      s.w.prisma.$transaction((tx) =>
        cb(
          wrap(tx, {
            tertiary_admission_waitlist_positions: wrap(
              tx.tertiary_admission_waitlist_positions,
              { updateMany: () => Promise.resolve({ count: 0 }) },
            ),
          }),
        ),
      );
    await expect(releaseWith(s, { $transaction })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    expect(s.w.db.rows('tertiary_admission_waitlist_offers')).toHaveLength(0);
  });

  it('losing the unique race returns the winner; an unrelated failure propagates', async () => {
    const s = await setup(2);
    const first = await s.releasePlace(1);
    const out = await releaseWith(s, {
      tertiary_admission_waitlist_offers: offersHiding(s, 2),
      tertiary_admission_waitlist_positions:
        s.w.prisma.tertiary_admission_waitlist_positions,
      $transaction: () => Promise.reject(unique()),
    });
    expect(out.offer.id).toBe(first.offer.id);
    const boom = new Error('db down');
    await expect(
      releaseWith(
        s,
        { $transaction: () => Promise.reject(boom) },
        10,
        'place-2',
      ),
    ).rejects.toBe(boom);
  });
});
