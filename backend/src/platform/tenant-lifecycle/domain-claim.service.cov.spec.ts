import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainClaimService } from './domain-claim.service';
import { UnconfiguredDomainProof } from './domain-proof.port';
import { makeClaimsDb } from './testing/claims-db.fixture';
import { FakeDomainProof } from './testing/domain-proof.fake';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');
const SOON = new Date(T0.getTime() + 60_000);
const DOMAIN = 'school.example.org';

async function rejection(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException) return e;
    throw e;
  }
  throw new Error('expected a DomainException');
}

function setup() {
  const db = makeClaimsDb();
  const proof = new FakeDomainProof();
  proof.clock = () => T0;
  return { db, proof, service: new DomainClaimService(db.prisma, proof) };
}

describe('DomainClaimService request/verify/rotate/remove edges', () => {
  it('replays the same request intent to the same claim', async () => {
    const { db, service, proof } = setup();
    const a = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    const b = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    expect(b.id).toBe(a.id);
    expect(db.domainClaims.rows).toHaveLength(1);
    expect(proof.issued).toHaveLength(1);
  });

  it('a provider failure leaves a pending claim without a challenge that rotate recovers', async () => {
    const { db, service, proof } = setup();
    const spy = jest
      .spyOn(proof, 'issueChallenge')
      .mockRejectedValueOnce(new Error('provider down'));
    await expect(
      service.request(TENANT_A, ACTOR, { domain: DOMAIN, intent_id: 'i1' }),
    ).rejects.toThrow('provider down');
    expect(spy).toHaveBeenCalledTimes(1);
    const row = db.domainClaims.rows[0];
    expect(row.challenge_ref ?? null).toBeNull();
    const again = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    expect(again.challenge_ref).toBeTruthy();
  });

  it('verify replays an already-applied intent without a second provider observation', async () => {
    const { db, service, proof } = setup();
    const claim = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    const dto = { challenge_ref: claim.challenge_ref!, intent_id: 'v1' };
    const first = await service.verify(TENANT_A, claim.id, ACTOR, dto, SOON);
    const observe = jest.spyOn(proof, 'observe');
    const again = await service.verify(TENANT_A, claim.id, ACTOR, dto, SOON);
    expect(again.state).toBe('verified');
    expect(again.id).toBe(first.id);
    expect(observe).not.toHaveBeenCalled();
    expect(
      db.events.rows.filter((e) => e.transition === 'verify'),
    ).toHaveLength(1);
  });

  it('verify refuses a claim of another tenant', async () => {
    const { service } = setup();
    const claim = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    const denied = await rejection(
      service.verify(
        TENANT_B,
        claim.id,
        ACTOR,
        { challenge_ref: claim.challenge_ref!, intent_id: 'v1' },
        SOON,
      ),
    );
    expect(denied).toBeInstanceOf(DomainException);
  });

  it('verify refuses an observation that binds another tenant', async () => {
    const { service, proof } = setup();
    const claim = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    proof.nextObservation = { bound_tenant_id: TENANT_B };
    const denied = await rejection(
      service.verify(
        TENANT_A,
        claim.id,
        ACTOR,
        { challenge_ref: claim.challenge_ref!, intent_id: 'v1' },
        SOON,
      ),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
  });

  it('reports a missing provider record as unbound (never coerced to an empty tenant/claim)', async () => {
    const proof = new FakeDomainProof();
    const observation = await proof.observe({
      tenantId: TENANT_A,
      claimId: 'claim-1',
      domain: DOMAIN,
      challengeRef: 'missing-challenge',
    });
    expect(observation.status).toBe('absent');
    expect(observation.bound_tenant_id).toBe('UNBOUND');
    expect(observation.bound_claim_id).toBe('UNBOUND');
  });

  it('rotate issues a new challenge, replays by intent, and refuses a verified claim', async () => {
    const { db, service, proof } = setup();
    const claim = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    const rotated = await service.rotate(TENANT_A, claim.id, ACTOR, {
      intent_id: 'r1',
    });
    expect(rotated.challenge_ref).not.toBe(claim.challenge_ref);
    expect(proof.issued).toHaveLength(2);
    const replay = await service.rotate(TENANT_A, claim.id, ACTOR, {
      intent_id: 'r1',
    });
    expect(replay.challenge_ref).toBe(rotated.challenge_ref);
    expect(proof.issued).toHaveLength(2);
    expect(
      db.events.rows.filter((e) => e.transition === 'rotate'),
    ).toHaveLength(1);
    await service.verify(
      TENANT_A,
      claim.id,
      ACTOR,
      { challenge_ref: rotated.challenge_ref!, intent_id: 'v1' },
      SOON,
    );
    const denied = await rejection(
      service.rotate(TENANT_A, claim.id, ACTOR, { intent_id: 'r2' }),
    );
    expect(denied.code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
  });

  it('remove marks the claim removed once, withdraws at the provider, and converges on replay', async () => {
    const { db, service, proof } = setup();
    const claim = await service.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    const removed = await service.remove(
      TENANT_A,
      claim.id,
      ACTOR,
      { intent_id: 'd1', reason: 'lost domain' },
      SOON,
    );
    expect(removed.state).toBe('removed');
    expect(proof.withdrawn).toEqual([claim.id]);
    const replay = await service.remove(
      TENANT_A,
      claim.id,
      ACTOR,
      { intent_id: 'd1', reason: 'lost domain' },
      SOON,
    );
    expect(replay.state).toBe('removed');
    const other = await service.remove(
      TENANT_A,
      claim.id,
      ACTOR,
      { intent_id: 'd2', reason: 'again' },
      SOON,
    );
    expect(other.state).toBe('removed');
    expect(proof.withdrawn).toHaveLength(1);
    expect(
      db.events.rows.filter((e) => e.transition === 'remove'),
    ).toHaveLength(1);
  });

  it('remove still works with no provider configured and ignores a withdraw failure', async () => {
    const db = makeClaimsDb();
    const fake = new FakeDomainProof();
    fake.clock = () => T0;
    const svc = new DomainClaimService(db.prisma, fake);
    const claim = await svc.request(TENANT_A, ACTOR, {
      domain: DOMAIN,
      intent_id: 'i1',
    });
    jest
      .spyOn(fake, 'withdraw')
      .mockRejectedValueOnce(new Error('provider down'));
    const out = await svc.remove(
      TENANT_A,
      claim.id,
      ACTOR,
      { intent_id: 'd1', reason: 'x y z' },
      SOON,
    );
    expect(out.state).toBe('removed');
    const disabled = new DomainClaimService(
      db.prisma,
      new UnconfiguredDomainProof(),
    );
    const claim2 = await svc.request(TENANT_A, ACTOR, {
      domain: 'other.example.org',
      intent_id: 'i2',
    });
    const out2 = await disabled.remove(
      TENANT_A,
      claim2.id,
      ACTOR,
      { intent_id: 'd2', reason: 'x y z' },
      SOON,
    );
    expect(out2.state).toBe('removed');
  });
});
