/**
 * Feature 36 US-36.5: claim a slug and verify a domain without gaining access.
 * Controller-level behaviour (server-derived tenant, deny-by-default grants)
 * over the real services and the in-memory fixture.
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  DenyAllTenancyLifecycleGrants,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { SlugClaimController } from './slug-claim.controller';
import { SlugClaimService } from './slug-claim.service';
import { DomainClaimController } from './domain-claim.controller';
import { DomainClaimService } from './domain-claim.service';
import { UnconfiguredDomainProof } from './domain-proof.port';
import { makeClaimsDb } from './testing/claims-db.fixture';
import { FakeDomainProof } from './testing/domain-proof.fake';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '33333333-3333-4333-8333-333333333333';
const USER_A = '22222222-2222-4222-8222-222222222222';
const USER_B = '44444444-4444-4444-8444-444444444444';

const req = (sub: string, tenant: string) =>
  ({ user: { sub, tenant_id: tenant } }) as unknown as RoleScopedRequest;

const granted = new TenancyLifecycleAuthority(
  { isGranted: async () => true },
  new UnverifiedTenancyLifecycleStepUp(),
);
const denied = new TenancyLifecycleAuthority(
  new DenyAllTenancyLifecycleGrants(),
  new UnverifiedTenancyLifecycleStepUp(),
);

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a DomainException');
}

describe('US-36.5 claim a slug and verify a domain without gaining access', () => {
  it('Scenario BP-TENANT-SLUG-CLAIM-AC-001: two identical claims race through the route; one namespace owner is bound', async () => {
    const db = makeClaimsDb();
    const controller = new SlugClaimController(
      granted,
      new SlugClaimService(db.prisma),
    );
    const outcomes = await Promise.allSettled([
      controller.reserve(
        TENANT_A,
        { slug: 'unity-academy', intent_id: 'a' },
        req(USER_A, TENANT_A),
      ),
      controller.reserve(
        TENANT_B,
        { slug: 'unity-academy', intent_id: 'b' },
        req(USER_B, TENANT_B),
      ),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(db.slugClaims.rows).toHaveLength(1);
  });

  it('uses the caller tenant, never the path id alone', async () => {
    const db = makeClaimsDb();
    const controller = new SlugClaimController(
      granted,
      new SlugClaimService(db.prisma),
    );
    expect(
      await code(
        controller.reserve(
          TENANT_B,
          { slug: 'not-mine', intent_id: 'x' },
          req(USER_A, TENANT_A),
        ),
      ),
    ).toBe(ErrorCode.TENANT_NOT_FOUND);
    expect(db.slugClaims.rows).toHaveLength(0);
  });

  it('is refused while no grant source answers (OWNER-GRANT-001 deny-by-default)', async () => {
    const db = makeClaimsDb();
    const slugs = new SlugClaimController(
      denied,
      new SlugClaimService(db.prisma),
    );
    const domains = new DomainClaimController(
      denied,
      new DomainClaimService(db.prisma, new FakeDomainProof()),
    );
    expect(
      await code(
        slugs.reserve(
          TENANT_A,
          { slug: 'some-name', intent_id: 'x' },
          req(USER_A, TENANT_A),
        ),
      ),
    ).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
    expect(
      await code(
        domains.request(
          TENANT_A,
          { domain: 'a.example.org', intent_id: 'y' },
          req(USER_A, TENANT_A),
        ),
      ),
    ).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
    expect(db.events.rows).toHaveLength(0);
  });

  it('Scenario BP-TENANT-DOMAIN-VERIFY-AC-001: custom domains stay disabled in release 1 (O-36-3)', async () => {
    const db = makeClaimsDb();
    const controller = new DomainClaimController(
      granted,
      new DomainClaimService(db.prisma, new UnconfiguredDomainProof()),
    );
    expect(
      await code(
        controller.request(
          TENANT_A,
          { domain: 'a.example.org', intent_id: 'z' },
          req(USER_A, TENANT_A),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('Scenario BP-TENANT-DOMAIN-VERIFY-AC-001: a verified domain grants no access to another tenant id on the path', async () => {
    const db = makeClaimsDb();
    const proof = new FakeDomainProof();
    const t0 = new Date('2026-11-12T08:00:00Z');
    proof.clock = () => t0;
    const service = new DomainClaimService(db.prisma, proof);
    const controller = new DomainClaimController(granted, service);
    const claim = await controller.request(
      TENANT_A,
      { domain: 'a.example.org', intent_id: 'r' },
      req(USER_A, TENANT_A),
    );
    await service.verify(
      TENANT_A,
      claim.id,
      USER_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'v' },
      new Date(t0.getTime() + 1000),
    );
    expect(
      await code(
        controller.remove(
          TENANT_A,
          claim.id,
          { reason: 'swap', intent_id: 'w' },
          req(USER_B, TENANT_B),
        ),
      ),
    ).toBe(ErrorCode.TENANT_NOT_FOUND);
    expect(db.domainClaims.rows[0].state).toBe('verified');
  });
});
