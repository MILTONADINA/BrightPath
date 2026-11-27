/**
 * Feature 36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001, BP-TENANT-DOMAIN-VERIFY-AC-001).
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainClaimService } from './tenant-lifecycle/domain-claim.service';
import { UnconfiguredDomainProof } from './tenant-lifecycle/domain-proof.port';
import { makeClaimsDb } from './tenant-lifecycle/testing/claims-db.fixture';
import {
  CHALLENGE_TTL_MS,
  FakeDomainProof,
} from './tenant-lifecycle/testing/domain-proof.fake';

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

async function openClaim(
  service: DomainClaimService,
  tenant = TENANT_A,
  actor = ACTOR_A,
  intent = 'a-open',
) {
  return service.request(tenant, actor, { domain: DOMAIN, intent_id: intent });
}

describe('BPA-TENANCY-LIFECYCLE D3 BP-TENANT-DOMAIN-VERIFY-AC-001: stale or replayed proof, swapped tenant or conflicting owner cannot bind a domain', () => {
  it('is disabled while no provider is configured (O-36-3: no custom domains in release 1)', async () => {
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
    expect(db.events.rows).toHaveLength(0);
  });

  it('binds through the exact outstanding challenge and grants no access', async () => {
    const { db, service } = setup();
    const claim = await openClaim(service);
    expect(claim.state).toBe('pending');
    const verified = await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    expect(verified.state).toBe('verified');
    expect(verified.challenge_ref).toBeNull();
    // The fixture throws on any other model: no tenant, session, role or routing write.
    expect(Object.keys(verified)).not.toEqual(
      expect.arrayContaining(['session', 'role', 'access_token']),
    );
    const replay = await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    expect(replay.state).toBe('verified');
    expect(
      db.events.rows.filter((e) => e.transition === 'verify'),
    ).toHaveLength(1);
  });

  it('refuses a stale (expired) challenge', async () => {
    const { db, service } = setup();
    const claim = await openClaim(service);
    const late = new Date(T0.getTime() + CHALLENGE_TTL_MS + 1);
    const denied = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-s' },
        late,
      ),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(db.domainClaims.rows[0].state).toBe('pending');
  });

  it('refuses a superseded challenge after rotation', async () => {
    const { service } = setup();
    const claim = await openClaim(service);
    const rotated = await service.rotate(TENANT_A, claim.id, ACTOR_A, {
      intent_id: 'a-r',
    });
    expect(rotated.challenge_ref).not.toBe(claim.challenge_ref);
    const denied = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-old' },
        SOON,
      ),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
  });

  it('refuses a proof bound to a swapped tenant or a swapped claim', async () => {
    const { db, proof, service } = setup();
    const claim = await openClaim(service);
    proof.nextObservation = { bound_tenant_id: TENANT_B };
    const swappedTenant = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-t' },
        SOON,
      ),
    );
    proof.nextObservation = {
      bound_claim_id: '99999999-9999-4999-8999-999999999999',
    };
    const swappedClaim = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR_A,
        { challenge_ref: claim.challenge_ref!, intent_id: 'a-c' },
        SOON,
      ),
    );
    expect(swappedTenant.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(swappedClaim.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(db.domainClaims.rows[0].state).toBe('pending');
  });

  it('refuses a replayed provider proof on a later claim', async () => {
    const { proof, service } = setup();
    const first = await openClaim(service);
    await service.verify(
      TENANT_A,
      first.id,
      ACTOR_A,
      { challenge_ref: first.challenge_ref!, intent_id: 'a-v1' },
      SOON,
    );
    await service.remove(
      TENANT_A,
      first.id,
      ACTOR_A,
      { reason: 'domain lost', intent_id: 'a-rm' },
      SOON,
    );
    const second = await openClaim(service, TENANT_A, ACTOR_A, 'a-open-2');
    proof.nextObservation = { proof_ref: `proof-${first.challenge_ref}` };
    const denied = await rejection(
      service.verify(
        TENANT_A,
        second.id,
        ACTOR_A,
        { challenge_ref: second.challenge_ref!, intent_id: 'a-v2' },
        SOON,
      ),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
  });

  it('refuses a conflicting ownership claim without revealing the owner', async () => {
    const { db, service } = setup();
    const claim = await openClaim(service);
    await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    const denied = await rejection(
      openClaim(service, TENANT_B, ACTOR_B, 'b-open'),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(denied.getResponse()).toEqual({
      code: ErrorCode.DOMAIN_PROOF_INVALID,
      message: 'The domain proof cannot bind this claim',
      details: null,
    });
    expect(db.domainClaims.rows).toHaveLength(1);
  });

  it('follows an audited removal and recovery path on domain loss, even with no provider', async () => {
    const { db, proof, service } = setup();
    const claim = await openClaim(service);
    await service.verify(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { challenge_ref: claim.challenge_ref!, intent_id: 'a-v' },
      SOON,
    );
    proof.configured = false;
    const removed = await service.remove(
      TENANT_A,
      claim.id,
      ACTOR_A,
      { reason: 'domain lost', intent_id: 'a-rm' },
      SOON,
    );
    expect(removed.state).toBe('removed');
    expect(db.audits.rows.map((a) => a.action)).toContain(
      'TENANT_DOMAIN_CLAIM_REMOVE',
    );
    proof.configured = true;
    const recovered = await openClaim(service, TENANT_A, ACTOR_A, 'a-recover');
    expect(recovered.state).toBe('pending');
    expect(recovered.id).not.toBe(claim.id);
  });

  it("answers another tenant's claim id as not found", async () => {
    const { service } = setup();
    const claim = await openClaim(service);
    const denied = await rejection(
      service.verify(
        TENANT_B,
        claim.id,
        ACTOR_B,
        { challenge_ref: claim.challenge_ref!, intent_id: 'b-v' },
        SOON,
      ),
    );
    expect(denied.code).toBe(ErrorCode.TENANT_CLAIM_NOT_FOUND);
  });
});
