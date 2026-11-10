import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import {
  issueDomainClaim,
  removeDomainClaim,
  verifyDomainClaim,
  type DomainProofReader,
} from './platform-tenant-domain-claim.helper';

/** The 7-day claim window the spec pins (feature-36 FR-021 expiry). */
const CLAIM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001). In-memory stand-in for the
 * tenant_domain_claims table, including the partial unique index that binds one
 * owner per domain (a second BOUND row raises P2002). Real-PostgreSQL proof is
 * the migration's integration suite.
 */
interface Claim {
  id: string;
  tenant_id: string;
  domain: string;
  state: string;
  challenge_token: string;
  expires_at: Date;
  intent_id: string;
  actor_id: string | null;
  created_at: Date;
  bound_at: Date | null;
  removed_at: Date | null;
}

type Where = Record<string, unknown>;

function matches(
  row: Record<string, unknown>,
  where: Where | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

const T1 = 'tenant-1';
const T2 = 'tenant-2';
const DOMAIN = 'school.example.org';
const TOKEN = 'a'.repeat(48);
const NOW = new Date('2026-11-10T12:00:00Z');
const INTENT_1 = 'intent-domain-one-0001';
const INTENT_2 = 'intent-domain-two-0002';

function makeFake(seed: Partial<Claim>[] = [{}]) {
  let rows: Claim[] = seed.map((s, i) => ({
    id: `claim-${i + 1}`,
    tenant_id: T1,
    domain: DOMAIN,
    state: 'PENDING',
    challenge_token: TOKEN,
    expires_at: new Date(NOW.getTime() + CLAIM_TTL_MS),
    intent_id: `seed-intent-${i + 1}-abcdef`,
    actor_id: null,
    created_at: NOW,
    bound_at: null,
    removed_at: null,
    ...s,
  }));
  const touched = new Set<string>();
  let counter = rows.length;

  const delegate = {
    findFirst: ({ where }: { where: Where }) => {
      touched.add('read');
      return Promise.resolve(
        rows.find((r) =>
          matches(r as unknown as Record<string, unknown>, where),
        ) ?? null,
      );
    },
    create: ({ data }: { data: Record<string, unknown> }) => {
      touched.add('create');
      counter += 1;
      const row: Claim = {
        id: `claim-${counter}`,
        bound_at: null,
        removed_at: null,
        created_at: NOW,
        actor_id: null,
        ...(data as unknown as Claim),
      };
      rows.push(row);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: { where: Where; data: Partial<Claim> }) => {
      touched.add('update');
      const hit = rows.filter((r) =>
        matches(r as unknown as Record<string, unknown>, where),
      );
      if (data.state === 'BOUND') {
        const other = rows.some(
          (r) =>
            r.state === 'BOUND' &&
            hit.some((h) => h.domain === r.domain && h.id !== r.id),
        );
        if (other) {
          return Promise.reject(
            Object.assign(new Error('Unique constraint failed'), {
              code: 'P2002',
            }),
          );
        }
      }
      for (const h of hit) Object.assign(h, data);
      return Promise.resolve({ count: hit.length });
    },
  };

  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    tenant_domain_claims: delegate,
  }) as PrismaService;

  return {
    prisma,
    rows: () => rows,
    touched: () => [...touched].sort(),
  };
}

function proofOf(records: Record<string, string[]>): DomainProofReader {
  return {
    resolveTxt: (name: string) => Promise.resolve(records[name] ?? []),
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    return err instanceof DomainException ? err.code : undefined;
  }
}

const EXACT_PROOF = proofOf({
  [`_brightpath-challenge.${DOMAIN}`]: [
    `brightpath-domain-verify=claim-1.${TOKEN}`,
  ],
});

describe('FR-021 BP-TENANT-DOMAIN-VERIFY-001 custom-domain claim', () => {
  it('FR-021 issues a pending claim whose challenge names the claim and token, and replays the same intent', async () => {
    const fake = makeFake([]);
    const first = await issueDomainClaim(fake.prisma, {
      tenantId: T1,
      domain: DOMAIN,
      intentId: INTENT_1,
      actorId: 'owner-1',
      now: NOW,
      token: TOKEN,
    });
    expect(first).toMatchObject({
      domain: DOMAIN,
      state: 'PENDING',
      replayed: false,
      challengeRecordName: `_brightpath-challenge.${DOMAIN}`,
    });
    expect(first.challengeValue).toBe(
      `brightpath-domain-verify=${first.id}.${TOKEN}`,
    );
    const replay = await issueDomainClaim(fake.prisma, {
      tenantId: T1,
      domain: DOMAIN,
      intentId: INTENT_1,
      actorId: 'owner-1',
      now: NOW,
      token: 'b'.repeat(48),
    });
    expect(replay).toMatchObject({ id: first.id, replayed: true });
    expect(fake.rows()).toHaveLength(1);
  });

  it('FR-021 refuses a non-canonical domain with no claim row', async () => {
    const fake = makeFake([]);
    const code = await codeOf(
      issueDomainClaim(fake.prisma, {
        tenantId: T1,
        domain: 'School.Example.org',
        intentId: INTENT_1,
        actorId: null,
        now: NOW,
      }),
    );
    expect(code).toBe(ErrorCode.DOMAIN_CLAIM_INVALID);
    expect(fake.rows()).toHaveLength(0);
  });

  it('FR-021 refuses a domain already bound to another tenant without revealing the owner', async () => {
    const fake = makeFake([{ tenant_id: T2, state: 'BOUND', bound_at: NOW }]);
    const error = await issueDomainClaim(fake.prisma, {
      tenantId: T1,
      domain: DOMAIN,
      intentId: INTENT_1,
      actorId: null,
      now: NOW,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.DOMAIN_CLAIM_CONFLICT,
    );
    expect((error as DomainException).message).not.toContain(T2);
    expect(fake.rows()).toHaveLength(1);
  });

  it('FR-021 binds a pending claim only on the exact provider challenge', async () => {
    const fake = makeFake();
    const bound = await verifyDomainClaim(fake.prisma, EXACT_PROOF, {
      tenantId: T1,
      claimId: 'claim-1',
      now: NOW,
    });
    expect(bound).toMatchObject({ state: 'BOUND', replayed: false });
    expect(fake.rows()[0]).toMatchObject({ state: 'BOUND' });
  });

  it('FR-021 refuses a swapped proof that names another claim or tenant', async () => {
    const fake = makeFake();
    const swapped = proofOf({
      [`_brightpath-challenge.${DOMAIN}`]: [
        `brightpath-domain-verify=claim-other.${TOKEN}`,
      ],
    });
    const code = await codeOf(
      verifyDomainClaim(fake.prisma, swapped, {
        tenantId: T1,
        claimId: 'claim-1',
        now: NOW,
      }),
    );
    expect(code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(fake.rows()[0].state).toBe('PENDING');
  });

  it('FR-021 refuses a stale proof after the claim expired', async () => {
    const fake = makeFake();
    const later = new Date(NOW.getTime() + CLAIM_TTL_MS + 1000);
    const code = await codeOf(
      verifyDomainClaim(fake.prisma, EXACT_PROOF, {
        tenantId: T1,
        claimId: 'claim-1',
        now: later,
      }),
    );
    expect(code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(fake.rows()[0].state).toBe('PENDING');
  });

  it('FR-021 fails closed when the provider lookup errors (no bind)', async () => {
    const fake = makeFake();
    const failing: DomainProofReader = {
      resolveTxt: () => Promise.reject(new Error('dns unavailable')),
    };
    const code = await codeOf(
      verifyDomainClaim(fake.prisma, failing, {
        tenantId: T1,
        claimId: 'claim-1',
        now: NOW,
      }),
    );
    expect(code).toBe(ErrorCode.DOMAIN_PROOF_INVALID);
    expect(fake.rows()[0].state).toBe('PENDING');
  });

  it('FR-021 returns null for a claim of another tenant (404, no write)', async () => {
    const fake = makeFake();
    const result = await verifyDomainClaim(fake.prisma, EXACT_PROOF, {
      tenantId: T2,
      claimId: 'claim-1',
      now: NOW,
    });
    expect(result).toBeNull();
    expect(fake.rows()[0].state).toBe('PENDING');
  });

  it('FR-021 lets exactly one tenant bind a contested domain under a race', async () => {
    const fake = makeFake([
      { id: 'claim-1', tenant_id: T1, intent_id: 'intent-race-t1-abcdef' },
      { id: 'claim-2', tenant_id: T2, intent_id: 'intent-race-t2-abcdef' },
    ]);
    const proof = proofOf({
      [`_brightpath-challenge.${DOMAIN}`]: [
        `brightpath-domain-verify=claim-1.${TOKEN}`,
        `brightpath-domain-verify=claim-2.${TOKEN}`,
      ],
    });
    const settled = await Promise.allSettled([
      verifyDomainClaim(fake.prisma, proof, {
        tenantId: T1,
        claimId: 'claim-1',
        now: NOW,
      }),
      verifyDomainClaim(fake.prisma, proof, {
        tenantId: T2,
        claimId: 'claim-2',
        now: NOW,
      }),
    ]);
    const bound = fake.rows().filter((r) => r.state === 'BOUND');
    expect(bound).toHaveLength(1);
    const loser = settled.find((s) => s.status === 'rejected') as
      PromiseRejectedResult | undefined;
    expect(loser?.reason).toBeInstanceOf(DomainException);
    expect((loser?.reason as DomainException).code).toBe(
      ErrorCode.DOMAIN_CLAIM_CONFLICT,
    );
  });

  it('FR-021 grants no access: verification writes only the claim row', async () => {
    const fake = makeFake();
    await verifyDomainClaim(fake.prisma, EXACT_PROOF, {
      tenantId: T1,
      claimId: 'claim-1',
      now: NOW,
    });
    expect(fake.touched()).toEqual(['read', 'update']);
  });

  it('FR-021 removes a bound claim as an auditable transition that keeps the row', async () => {
    const fake = makeFake([{ state: 'BOUND', bound_at: NOW }]);
    const removed = await removeDomainClaim(fake.prisma, {
      tenantId: T1,
      claimId: 'claim-1',
      now: NOW,
    });
    expect(removed).toMatchObject({ state: 'REMOVED', replayed: false });
    expect(fake.rows()).toHaveLength(1);
    expect(fake.rows()[0].removed_at).toEqual(NOW);
  });

  it('FR-021 refuses to remove a pending claim', async () => {
    const fake = makeFake();
    const code = await codeOf(
      removeDomainClaim(fake.prisma, {
        tenantId: T1,
        claimId: 'claim-1',
        now: NOW,
      }),
    );
    expect(code).toBe(ErrorCode.DOMAIN_CLAIM_STATE_CONFLICT);
    expect(fake.rows()[0].state).toBe('PENDING');
  });
});
