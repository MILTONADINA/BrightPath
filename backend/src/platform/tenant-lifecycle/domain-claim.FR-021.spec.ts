/**
 * Feature 36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001): a custom domain is verified,
 * bound, rotated or removed only through the exact provider challenge. Stale or
 * replayed proof, a swapped tenant and conflicting ownership cannot bind it;
 * verification grants no tenant access; and the legacy tenant writes that set
 * `tenants.domain` directly (PATCH domain, custom_domain at create) are retired.
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainClaimService } from './domain-claim.service';
import { UnconfiguredDomainProof } from './domain-proof.port';
import { makeClaimsDb } from './testing/claims-db.fixture';
import { CHALLENGE_TTL_MS, FakeDomainProof } from './testing/domain-proof.fake';
import { PlatformTenantsService } from '../platform-tenants.service';
import { UpdateTenantDto } from '../dto/update-tenant.dto';
import { LEGACY_REPLACEMENTS } from '../platform-legacy-bypass.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '33333333-3333-4333-8333-333333333333';
const ACTOR_A = '22222222-2222-4222-8222-222222222222';
const ACTOR_B = '44444444-4444-4444-8444-444444444444';
const T0 = new Date('2026-11-12T08:00:00Z');
const SOON = new Date(T0.getTime() + 60_000);
const DOMAIN = 'school.example.org';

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
  const proof = new FakeDomainProof();
  proof.clock = () => T0;
  return { db, proof, service: new DomainClaimService(db.prisma, proof) };
}

describe('FR-021 a domain binds only through the exact provider challenge', () => {
  it('is disabled while no domain-proof provider is configured (O-36-3)', async () => {
    const db = makeClaimsDb();
    const service = new DomainClaimService(
      db.prisma,
      new UnconfiguredDomainProof(),
    );
    const denied = await rejection(
      service.request(TENANT_A, ACTOR_A, { domain: DOMAIN, intent_id: 'x' }),
    );
    expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(db.domainClaims.rows).toHaveLength(0);
  });

  it('binds through the outstanding challenge without touching tenants, sessions or roles', async () => {
    // The claims fixture throws on any unlisted model, including `tenants`.
    const { db, service } = setup();
    const claim = await service.request(TENANT_A, ACTOR_A, {
      domain: DOMAIN,
      intent_id: 'a-open',
    });
    const verified = await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    expect(verified.state).toBe('verified');
    expect(
      db.events.rows.filter((e) => e.transition === 'verify'),
    ).toHaveLength(1);
  });

  it('refuses a stale challenge and a conflicting owner', async () => {
    const { db, service } = setup();
    const claim = await service.request(TENANT_A, ACTOR_A, {
      domain: DOMAIN,
      intent_id: 'a-open',
    });
    const late = new Date(T0.getTime() + CHALLENGE_TTL_MS + 1);
    const stale = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-s' },
        late,
      ),
    );
    expect(stale.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    const conflict = await rejection(
      service.request(TENANT_B, ACTOR_B, {
        domain: DOMAIN,
        intent_id: 'b-open',
      }),
    );
    expect(conflict.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(db.domainClaims.rows).toHaveLength(1);
  });
});

describe('FR-021 legacy direct domain writes are retired', () => {
  function tenantsService() {
    const tenants = {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    };
    const prisma = { tenants, $transaction: jest.fn() };
    const slugClaims = { reserveInTx: jest.fn(), transitionInTx: jest.fn() };
    return {
      tenants,
      prisma,
      slugClaims,
      service: new PlatformTenantsService(prisma as never, slugClaims as never),
    };
  }

  it('PATCH /platform/tenants/:id rejects `domain` at the DTO (forbidNonWhitelisted)', async () => {
    const dto = plainToInstance(UpdateTenantDto, {
      name: 'Green Hill',
      domain: DOMAIN,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('domain');
  });

  it('the service refuses a domain behind the DTO with a typed 410 naming domain claims', async () => {
    const { tenants, service } = tenantsService();
    const denied = await rejection(
      service.updateTenant(TENANT_A, { domain: DOMAIN } as never),
    );
    expect(denied.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(denied.getStatus()).toBe(HttpStatus.GONE);
    expect(denied.details).toEqual(
      expect.objectContaining({ replacements: [LEGACY_REPLACEMENTS.domain] }),
    );
    expect(tenants.update).not.toHaveBeenCalled();
  });

  it('tenant create refuses custom_domain before any write', async () => {
    const { tenants, prisma, service } = tenantsService();
    const denied = await rejection(
      service.createTenant(
        { name: 'Green Hill', country_code: 'ke', custom_domain: DOMAIN },
        ACTOR_A,
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tenants.create).not.toHaveBeenCalled();
  });
});

describe('BP-TENANT-DOMAIN-VERIFY-001 FR-021 domain ownership via the exact challenge', () => {
  it('BP-TENANT-DOMAIN-VERIFY-001 FR-021: a wrong challenge, a stale proof and a conflicting tenant never bind; the exact challenge binds once', async () => {
    const { db, service } = setup();
    const claim = await service.request(TENANT_A, ACTOR_A, {
      domain: DOMAIN,
      intent_id: 'a-open-21',
    });
    const wrong = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: 'not-the-challenge', intent_id: 'a-w' },
        SOON,
      ),
    );
    expect(wrong.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    const late = new Date(T0.getTime() + CHALLENGE_TTL_MS + 1);
    const stale = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-st' },
        late,
      ),
    );
    expect(stale.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(db.domainClaims.rows[0].state).not.toBe('verified');
    const verified = await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-ok' },
      SOON,
    );
    expect(verified.state).toBe('verified');
    const swapped = await rejection(
      service.request(TENANT_B, ACTOR_B, {
        domain: DOMAIN,
        intent_id: 'b-open-21',
      }),
    );
    expect(swapped.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(
      db.events.rows.filter((e) => e.transition === 'verify'),
    ).toHaveLength(1);
  });
});
