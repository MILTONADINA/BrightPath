/**
 * Feature 36 FR-024 (BP-TENANT-SLUG-CLAIM-001): a tenant slug is reserved,
 * confirmed or released in a verified unique namespace. Tenant creation no
 * longer derives its slug with a racy find-then-suffix loop: it reserves and
 * confirms a slug claim in the same transaction as the tenant insert, and a
 * taken slug is one uniform 409 (no silently different slug).
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { SlugClaimService } from './slug-claim.service';
import { SLUG_RESERVATION_TTL_MS } from './slug-claim.helper';
import { makeClaimsDb, makeTable } from './testing/claims-db.fixture';
import { PlatformTenantsService } from '../platform-tenants.service';

const TENANT_X = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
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
  const tenants = makeTable([
    { name: 'tenants_slug_key', key: (r) => String(r.slug) },
  ]);
  db.models.tenants = tenants;
  const slugClaims = new SlugClaimService(db.prisma);
  return {
    db,
    tenants,
    slugClaims,
    service: new PlatformTenantsService(db.prisma, slugClaims),
  };
}

describe('FR-024 tenant create reserves and confirms its slug claim', () => {
  it('creates the tenant and one confirmed claim for the exact slug', async () => {
    const { db, tenants, service } = setup();
    const tenant = await service.createTenant(
      { name: 'Green Hill Academy', country_code: 'ke' },
      ACTOR,
      T0,
    );
    expect(tenant.slug).toBe('green-hill-academy');
    expect(db.slugClaims.rows).toEqual([
      expect.objectContaining({
        tenant_id: tenant.id,
        slug: 'green-hill-academy',
        state: 'confirmed',
        expires_at: null,
        claimed_by: ACTOR,
      }),
    ]);
    expect(db.events.rows.map((e) => e.transition)).toEqual([
      'reserve',
      'confirm',
    ]);
    expect(tenants.findUnique).not.toHaveBeenCalled(); // no find-then-suffix probe
  });

  it('concurrent identical creates bind exactly one owner; the loser gets a uniform conflict, never a suffixed slug', async () => {
    const { db, tenants, service } = setup();
    const results = await Promise.allSettled([
      service.createTenant(
        { name: 'Green Hill', country_code: 'ke' },
        ACTOR,
        T0,
      ),
      service.createTenant(
        { name: 'Green Hill', country_code: 'ug' },
        ACTOR_B,
        T0,
      ),
    ]);
    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(DomainException);
    expect((lost[0].reason as DomainException).code).toBe(
      ErrorCode.SLUG_CONFLICT,
    );
    expect(tenants.rows.map((t) => t.slug)).toEqual(['green-hill']);
    expect(
      db.slugClaims.rows.filter((c) => c.state === 'confirmed'),
    ).toHaveLength(1);
  });

  it("a slug held by another tenant's live reservation answers the same uniform conflict", async () => {
    const { db, service, slugClaims } = setup();
    db.models.tenants.rows.push({ id: TENANT_X, slug: 'old-x' });
    await slugClaims.reserve(
      TENANT_X,
      ACTOR_B,
      { slug: 'river-side', intent_id: 'x-1' },
      T0,
    );
    const denied = await rejection(
      service.createTenant(
        { name: 'River Side', country_code: 'ke' },
        ACTOR,
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(denied.getResponse()).toEqual({
      code: ErrorCode.SLUG_CONFLICT,
      message: 'This slug is not available',
      details: null,
    });
  });

  it('an expired reservation is reconciled and the namespace frees for a later create', async () => {
    const { db, service, slugClaims } = setup();
    db.models.tenants.rows.push({ id: TENANT_X, slug: 'old-x' });
    await slugClaims.reserve(
      TENANT_X,
      ACTOR_B,
      { slug: 'lake-view', intent_id: 'x-2' },
      T0,
    );
    const later = new Date(T0.getTime() + SLUG_RESERVATION_TTL_MS + 1);
    const tenant = await service.createTenant(
      { name: 'Lake View', country_code: 'ke' },
      ACTOR,
      later,
    );
    expect(tenant.slug).toBe('lake-view');
    expect(
      db.slugClaims.rows.find((c) => c.tenant_id === TENANT_X)!.state,
    ).toBe('expired');
  });

  it('refuses reserved words and malformed slugs without writing a tenant', async () => {
    const { tenants, service } = setup();
    const reserved = await rejection(
      service.createTenant(
        { name: 'x', slug: 'admin', country_code: 'ke' },
        ACTOR,
        T0,
      ),
    );
    expect(reserved.code).toBe(ErrorCode.SLUG_CONFLICT);
    const malformed = await rejection(
      service.createTenant({ name: 'ab', country_code: 'ke' }, ACTOR, T0),
    );
    expect(malformed.code).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(tenants.rows.filter((t) => t.slug === 'ab')).toHaveLength(0);
  });

  it('the claim grants no authority: no session, user, role or membership model is touched', async () => {
    // serialPrisma throws "unexpected model access" for any unlisted model.
    const { service } = setup();
    await expect(
      service.createTenant(
        { name: 'Hill Top School', country_code: 'ke' },
        ACTOR,
        T0,
      ),
    ).resolves.toEqual(expect.objectContaining({ slug: 'hill-top-school' }));
  });
});

describe('BP-TENANT-SLUG-CLAIM-001 FR-024 slug namespace', () => {
  it('BP-TENANT-SLUG-CLAIM-001 FR-024: concurrent identical creates bind one owner with one confirmed claim and an expired reservation frees the slug', async () => {
    const { db, tenants, service, slugClaims } = setup();
    const results = await Promise.allSettled([
      service.createTenant(
        { name: 'Maple Court', country_code: 'ke' },
        ACTOR,
        T0,
      ),
      service.createTenant(
        { name: 'Maple Court', country_code: 'ug' },
        ACTOR_B,
        T0,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const lost = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect((lost.reason as DomainException).code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(tenants.rows.map((t) => t.slug)).toEqual(['maple-court']);
    expect(
      db.slugClaims.rows.filter((c) => c.state === 'confirmed'),
    ).toHaveLength(1);

    db.models.tenants.rows.push({ id: TENANT_X, slug: 'old-x' });
    await slugClaims.reserve(
      TENANT_X,
      ACTOR_B,
      { slug: 'dune-road', intent_id: 'x-24' },
      T0,
    );
    const later = new Date(T0.getTime() + SLUG_RESERVATION_TTL_MS + 1);
    const tenant = await service.createTenant(
      { name: 'Dune Road', country_code: 'ke' },
      ACTOR,
      later,
    );
    expect(tenant.slug).toBe('dune-road');
    expect(
      db.slugClaims.rows.find((c) => c.tenant_id === TENANT_X)!.state,
    ).toBe('expired');
  });
});
