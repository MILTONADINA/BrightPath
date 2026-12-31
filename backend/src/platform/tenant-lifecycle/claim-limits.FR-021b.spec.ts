/** Feature 36 FR-021b and FR-024a: claim limits, expiry, held and platform names. */
import { ErrorCode } from '../../common/errors/error-codes';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { DomainClaimService } from './domain-claim.service';
import { SlugClaimService } from './slug-claim.service';
import { makeClaimsDb, makeTable } from './testing/claims-db.fixture';
import { FakeDomainProof } from './testing/domain-proof.fake';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function domains() {
  const db = makeClaimsDb();
  const proof = new FakeDomainProof();
  proof.clock = () => T0;
  const service = new DomainClaimService(db.prisma, proof);
  const request = (domain: string, tenant = TENANT) =>
    service.request(tenant, ACTOR, {
      domain,
      intent_id: `i-${tenant}-${domain}`,
    });
  const age = (days: number) =>
    db.domainClaims.rows.forEach((row) => {
      row.created_at = new Date(Date.now() - days * DAY);
    });
  return { db, service, request, age };
}

describe('pending domain claims', () => {
  it('holds at most five per school', async () => {
    const { db, request } = domains();
    for (let n = 1; n <= 5; n++) await request(`s${n}.ac.ke`);
    await expect(request('s6.ac.ke')).rejects.toThrow('five');
    expect(db.domainClaims.rows).toHaveLength(5);
    await expect(request('s6.ac.ke', OTHER)).resolves.toMatchObject({
      state: 'pending',
    });
  });

  it('expires after seven days, freeing the name and the place', async () => {
    const { db, service, request, age } = domains();
    for (let n = 1; n <= 5; n++) await request(`s${n}.ac.ke`);
    age(8);
    await expect(service.list(TENANT)).resolves.toMatchObject({ items: [] });
    await expect(request('s1.ac.ke', OTHER)).resolves.toMatchObject({
      state: 'pending',
    });
    await expect(request('s6.ac.ke')).resolves.toMatchObject({
      state: 'pending',
    });
    expect(db.domainClaims.rows[0]).toMatchObject({ state: 'removed' });
  });

  it('cannot be rotated once expired', async () => {
    const { service, request, age } = domains();
    const claim = await request('s1.ac.ke');
    age(8);
    await expect(
      service.rotate(TENANT, claim.id, ACTOR, { intent_id: 'r' }),
    ).rejects.toMatchObject({ code: ErrorCode.DOMAIN_PROOF_INVALID });
  });

  it.each([
    'brightpath.app',
    'mail.brightpath.africa',
    'school.vercel.app',
    'x.supabase.co',
  ])('refuses the platform host %s', async (host) => {
    const { db, request } = domains();
    await expect(request(host)).rejects.toThrow('platform');
    expect(db.domainClaims.rows).toHaveLength(0);
  });
});

describe('a slug another school holds in tenants', () => {
  function slugs() {
    const db = makeClaimsDb();
    db.models.tenants = makeTable();
    return { db, service: new SlugClaimService(db.prisma) };
  }
  const hold = (db: ReturnType<typeof makeClaimsDb>, id: string) =>
    (db.models.tenants as ReturnType<typeof makeTable>).rows.push({
      id,
      slug: 'green-hill',
    });
  const reserve = (service: SlugClaimService) =>
    service.reserve(TENANT, ACTOR, { slug: 'green-hill', intent_id: 'a' }, T0);

  it('cannot be reserved', async () => {
    const { db, service } = slugs();
    hold(db, OTHER);
    await expect(reserve(service)).rejects.toMatchObject({
      code: ErrorCode.SLUG_CONFLICT,
    });
    expect(db.slugClaims.rows).toHaveLength(0);
  });

  it('cannot be confirmed', async () => {
    const { db, service } = slugs();
    const claim = await reserve(service);
    hold(db, OTHER);
    await expect(
      service.confirm(TENANT, claim.id, ACTOR, { intent_id: 'c' }, T0),
    ).rejects.toMatchObject({ code: ErrorCode.SLUG_CONFLICT });
  });

  it('is still the school’s own', async () => {
    const { db, service } = slugs();
    hold(db, TENANT);
    await expect(reserve(service)).resolves.toMatchObject({
      state: 'reserved',
    });
  });
});

describe('a refused step-up says nothing was written', () => {
  it.each([false, true])('grant answered %s', async (granted) => {
    const authority = new TenancyLifecycleAuthority(
      { isGranted: async () => granted } as never,
      { hasFreshElevation: async () => false } as never,
    );
    await expect(
      authority.assert(ACTOR, 'tenant.slug.claim' as never),
    ).rejects.toMatchObject({ provenNoEffect: true });
  });
});
