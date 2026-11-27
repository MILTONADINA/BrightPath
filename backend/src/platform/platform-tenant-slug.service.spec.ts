/**
 * Feature 36 FR-024 (BP-TENANT-SLUG-CLAIM-001, BP-TENANT-SLUG-CLAIM-AC-001).
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SlugClaimService } from './tenant-lifecycle/slug-claim.service';
import { SLUG_RESERVATION_TTL_MS } from './tenant-lifecycle/slug-claim.helper';
import { makeClaimsDb } from './tenant-lifecycle/testing/claims-db.fixture';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '33333333-3333-4333-8333-333333333333';
const ACTOR_A = '22222222-2222-4222-8222-222222222222';
const ACTOR_B = '44444444-4444-4444-8444-444444444444';
const T0 = new Date('2026-11-12T08:00:00Z');

async function rejection(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a DomainException');
}

function setup() {
  const db = makeClaimsDb();
  return { db, service: new SlugClaimService(db.prisma) };
}

describe('BPA-TENANCY-LIFECYCLE D3 BP-TENANT-SLUG-CLAIM-AC-001: concurrent identical claims yield one owner; expiry reconciles; a slug grants no authority', () => {
  it('binds exactly one owner when two tenants race for the same slug', async () => {
    const { db, service } = setup();
    const results = await Promise.allSettled([
      service.reserve(
        TENANT_A,
        ACTOR_A,
        { slug: 'green-hill', intent_id: 'a-1' },
        T0,
      ),
      service.reserve(
        TENANT_B,
        ACTOR_B,
        { slug: 'green-hill', intent_id: 'b-1' },
        T0,
      ),
    ]);
    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0].reason as DomainException).code).toBe(
      ErrorCode.SLUG_CONFLICT,
    );
    expect(
      db.slugClaims.rows.filter((r) => r.slug === 'green-hill'),
    ).toHaveLength(1);
  });

  it('returns the same claim for identical concurrent claims with one intent (one row, one fact)', async () => {
    const { db, service } = setup();
    const dto = { slug: 'river-side', intent_id: 'a-dup' };
    const [first, second] = await Promise.all([
      service.reserve(TENANT_A, ACTOR_A, dto, T0),
      service.reserve(TENANT_A, ACTOR_A, dto, T0),
    ]);
    expect(second.id).toBe(first.id);
    expect(db.slugClaims.rows).toHaveLength(1);
    expect(db.events.rows).toHaveLength(1);
    expect(db.audits.rows).toHaveLength(1);
  });

  it('recovers a lost response by replaying the intent; a reused intent for another slug is refused', async () => {
    const { db, service } = setup();
    const original = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'lake-view', intent_id: 'a-2' },
      T0,
    );
    const replay = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'lake-view', intent_id: 'a-2' },
      T0,
    );
    expect(replay).toEqual(original);
    const reused = await rejection(
      service.reserve(
        TENANT_A,
        ACTOR_A,
        { slug: 'other-name', intent_id: 'a-2' },
        T0,
      ),
    );
    expect(reused.code).toBe(ErrorCode.LIFECYCLE_INTENT_CONFLICT);
    expect(db.slugClaims.rows).toHaveLength(1);
  });

  it('reconciles expiry onto the same claim and frees the namespace', async () => {
    const { db, service } = setup();
    const claim = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'sun-rise', intent_id: 'a-3' },
      T0,
    );
    const late = new Date(T0.getTime() + SLUG_RESERVATION_TTL_MS + 1);
    const confirm = await rejection(
      service.confirm(TENANT_A, claim.id, ACTOR_A, { intent_id: 'a-3c' }, late),
    );
    expect(confirm.code).toBe(ErrorCode.SLUG_CONFLICT);
    const replay = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'sun-rise', intent_id: 'a-3' },
      late,
    );
    expect(replay.id).toBe(claim.id);
    expect(replay.state).toBe('expired');
    const taken = await service.reserve(
      TENANT_B,
      ACTOR_B,
      { slug: 'sun-rise', intent_id: 'b-3' },
      late,
    );
    expect(taken.tenant_id).toBe(TENANT_B);
    expect(
      db.slugClaims.rows.filter((r) => r.state === 'expired'),
    ).toHaveLength(1);
  });

  it('refuses reserved words and held slugs with the same opaque answer', async () => {
    const { service } = setup();
    await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'held-name', intent_id: 'a-4' },
      T0,
    );
    const reserved = await rejection(
      service.reserve(
        TENANT_B,
        ACTOR_B,
        { slug: 'admin', intent_id: 'b-4' },
        T0,
      ),
    );
    const held = await rejection(
      service.reserve(
        TENANT_B,
        ACTOR_B,
        { slug: 'held-name', intent_id: 'b-5' },
        T0,
      ),
    );
    expect(reserved.getResponse()).toEqual(held.getResponse());
    expect(held.getResponse()).toEqual({
      code: ErrorCode.SLUG_CONFLICT,
      message: 'This slug is not available',
      details: null,
    });
    expect(JSON.stringify(held.getResponse())).not.toContain(TENANT_A);
  });

  it('confirms once under replay and releases into the namespace', async () => {
    const { db, service } = setup();
    const claim = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'oak-tree', intent_id: 'a-5' },
      T0,
    );
    const confirmed = await service.confirm(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { intent_id: 'a-5c' },
      T0,
    );
    const again = await service.confirm(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { intent_id: 'a-5c' },
      T0,
    );
    expect(confirmed.state).toBe('confirmed');
    expect(again).toEqual(confirmed);
    expect(
      db.events.rows.filter((e) => e.transition === 'confirm'),
    ).toHaveLength(1);
    const released = await service.release(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { intent_id: 'a-5r' },
      T0,
    );
    expect(released.state).toBe('released');
    const next = await service.reserve(
      TENANT_B,
      ACTOR_B,
      { slug: 'oak-tree', intent_id: 'b-6' },
      T0,
    );
    expect(next.tenant_id).toBe(TENANT_B);
  });

  it("answers another tenant's claim id as not found", async () => {
    const { service } = setup();
    const claim = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'pine-wood', intent_id: 'a-6' },
      T0,
    );
    const denied = await rejection(
      service.confirm(TENANT_B, claim.id, ACTOR_B, { intent_id: 'b-7' }, T0),
    );
    expect(denied.code).toBe(ErrorCode.TENANT_CLAIM_NOT_FOUND);
  });

  it('grants no session, tenant or school authority: only claim, fact and audit tables are written', async () => {
    const { db, service } = setup();
    // The fixture throws on any other model (users, user_roles, sessions, tenants, organizations).
    const claim = await service.reserve(
      TENANT_A,
      ACTOR_A,
      { slug: 'no-access', intent_id: 'a-7' },
      T0,
    );
    const view = await service.confirm(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { intent_id: 'a-7c' },
      T0,
    );
    expect(Object.keys(view).sort()).toEqual([
      'confirmed_at',
      'expires_at',
      'id',
      'released_at',
      'slug',
      'state',
      'tenant_id',
      'version',
    ]);
    expect(
      db.audits.rows.every(
        (a) => !JSON.stringify(a.changes).includes('no-access'),
      ),
    ).toBe(true);
  });
});
