import type { LinkCeremony } from './ceremony-catalogue';
import { CeremonyLinkStore } from './ceremony-link.store';
import type { WebCeremonyLimits } from './ceremony-limits.config';
import type { bff_ceremony_links } from '@prisma/client';
import {
  prismaSqlDouble,
  mockPrismaTransaction,
} from '../../common/testing/prisma-sql.spec-helper';
import { stubDelegateMethod } from '../../common/testing/stub-delegate-method.spec-helper';

/** Configured values for this suite (the store reads no constant, FR-013). */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};

const NOW = 1_700_000_000_000;

function linkRow(over: Partial<bff_ceremony_links> = {}): bff_ceremony_links {
  return {
    id: 'l1',
    user_id: 'u1',
    purpose: 'RECOVERY',
    origin: 'https://app.example',
    token_digest: 'digest',
    created_at: new Date(NOW),
    claim_lease_until: null,
    consumed_at: null,
    invalidated_at: null,
    expires_at: new Date(NOW + 60_000),
    claim_attempts: 0,
    claim_intent_id: null,
    completed_intent_id: null,
    ...over,
  };
}

function build() {
  const db = prismaSqlDouble();
  const links = {
    count: jest.spyOn(db.bff_ceremony_links, 'count').mockResolvedValue(0),
    updateMany: jest
      .spyOn(db.bff_ceremony_links, 'updateMany')
      .mockResolvedValue({ count: 1 }),
    findMany: stubDelegateMethod(
      db.bff_ceremony_links,
      'findMany',
    ).mockResolvedValue([]),
    create: jest
      .spyOn(db.bff_ceremony_links, 'create')
      .mockResolvedValue(linkRow({ id: 'new-link' })),
    findUnique: jest
      .spyOn(db.bff_ceremony_links, 'findUnique')
      .mockResolvedValue(null),
  };
  const tx = {
    $executeRaw: jest.mocked(db.$executeRaw),
    bff_ceremony_links: links,
  };
  const transaction = mockPrismaTransaction(db, async (work) => work(db));
  return {
    links,
    tx,
    db,
    transaction,
    store: new CeremonyLinkStore(db, LIMITS),
  };
}

describe('CeremonyLinkStore', () => {
  describe('issue', () => {
    it('serialises per account+purpose, retires no live link below the bound and stores only a digest', async () => {
      const t = build();
      const r = await t.store.issue(
        'u1',
        'PASSWORD_RECOVERY',
        'https://app.example',
        NOW,
      );
      expect(r).toEqual({ token: expect.any(String), linkId: 'new-link' });
      expect(t.tx.$executeRaw).toHaveBeenCalledTimes(1);
      expect(t.tx.$executeRaw.mock.calls[0][0]).toMatchObject({
        values: ['ceremony-link:u1:RECOVERY'],
      });
      expect(t.tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        t.links.count.mock.invocationCallOrder[0],
      );
      expect(t.links.count).toHaveBeenCalledWith({
        where: {
          user_id: 'u1',
          purpose: 'RECOVERY',
          created_at: { gte: new Date(NOW - LIMITS.issueWindowMs) },
        },
      });
      // CTO-LOGIN-BUDGET-001 / feature 42 FR-013 (changed expectation): a new
      // request no longer retires every live link of the account.
      expect(t.links.updateMany).not.toHaveBeenCalled();
      const data = t.links.create.mock.calls[0][0].data;
      expect(data.user_id).toBe('u1');
      expect(data.origin).toBe('https://app.example');
      expect(data.expires_at).toEqual(new Date(NOW + LIMITS.recoveryLinkMs));
      expect(JSON.stringify(data)).not.toContain(r!.token);
    });

    it('a request from another client never retires a live, unexpired link while under the live bound', async () => {
      const t = build();
      t.links.findMany.mockResolvedValue([linkRow({ id: 'owner-link' })]);
      await t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW, '203.0.113.9');
      expect(t.links.updateMany).not.toHaveBeenCalled();
      expect(t.links.create).toHaveBeenCalledTimes(1);
      expect(t.links.findMany.mock.calls[0][0]?.where).toMatchObject({
        consumed_at: null,
        invalidated_at: null,
        expires_at: { gt: new Date(NOW) },
      });
    });

    it('retires only the oldest links beyond the live bound (issue limit)', async () => {
      const t = build();
      t.links.findMany.mockResolvedValue([
        linkRow({ id: 'a' }),
        linkRow({ id: 'b' }),
        linkRow({ id: 'c' }),
      ]);
      await t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW);
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['a'] } },
        data: { invalidated_at: new Date(NOW) },
      });
    });

    it('reads the live links oldest first, bounded by the links kept plus one retirement batch', async () => {
      const t = build();
      await t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW);
      const query = t.links.findMany.mock.calls[0][0];
      expect(query?.take).toBe(LIMITS.issueLimit - 1 + 100);
      expect(query?.orderBy).toEqual({ created_at: 'asc' });
    });

    it('still retires the oldest excess when the configured issue limit is above the batch size', async () => {
      const t = build();
      const store = new CeremonyLinkStore(t.db, { ...LIMITS, issueLimit: 101 });
      t.links.findMany.mockResolvedValue(
        Array.from({ length: 150 }, (_, i) => linkRow({ id: `l${i}` })),
      );
      await store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW);
      expect(t.links.findMany.mock.calls[0][0]?.take).toBe(200);
      // 150 live against 100 kept: the 50 oldest are retired, none newer.
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          id: { in: Array.from({ length: 50 }, (_, i) => `l${i}`) },
        },
        data: { invalidated_at: new Date(NOW) },
      });
    });

    it('converges to the live bound from a state far over it, for any configured issue limit', async () => {
      for (const issueLimit of [1, 3, 100, 101, 250]) {
        const t = build();
        const store = new CeremonyLinkStore(t.db, { ...LIMITS, issueLimit });
        let live = 1000;
        for (let round = 0; round < 14; round += 1) {
          t.links.updateMany.mockClear();
          // What the database returns for the store's bounded, oldest-first read.
          const page = Math.min(live, issueLimit - 1 + 100);
          t.links.findMany.mockResolvedValue(
            Array.from({ length: page }, (_, i) => linkRow({ id: `l${i}` })),
          );
          await store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW);
          const retired = Math.max(0, page - (issueLimit - 1));
          if (retired > 0) {
            // The store retires exactly the oldest `retired` rows of the page.
            expect(t.links.updateMany).toHaveBeenCalledWith({
              where: {
                id: { in: Array.from({ length: retired }, (_, i) => `l${i}`) },
              },
              data: { invalidated_at: new Date(NOW) },
            });
          } else {
            expect(t.links.updateMany).not.toHaveBeenCalled();
          }
          const next = live - retired + 1;
          if (live > issueLimit) expect(next).toBeLessThan(live);
          live = next;
        }
        expect(live).toBeLessThanOrEqual(issueLimit);
      }
    });

    describe('keyed (account, source) budget', () => {
      const keyed = () => {
        const t = build();
        const charge = jest.fn().mockResolvedValue(true);
        const store = new CeremonyLinkStore(t.db, LIMITS, {
          budgets: { charge },
          config: { hashKey: Buffer.alloc(32, 1) },
        });
        return { ...t, store, charge };
      };

      it('charges the (account, source) pair first, then the account-wide limit, which is exactly the feature-42 issue limit', async () => {
        const t = keyed();
        await t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW, '203.0.113.9');
        const charges = t.charge.mock.calls[0][1];
        expect(charges.map((c: { scope: string }) => c.scope)).toEqual([
          'link-issue:pair:RECOVERY',
          'link-issue:account:RECOVERY',
        ]);
        expect(charges[0].limit).toBe(LIMITS.issueLimit);
        expect(charges[1].limit).toBe(LIMITS.issueLimit);
        expect(JSON.stringify(charges)).not.toContain('203.0.113.9\u0000x');
      });

      it('one source that spent its pair allowance cannot create a link, while another source still can', async () => {
        const t = keyed();
        t.charge.mockResolvedValueOnce(false);
        await expect(
          t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW, '203.0.113.9'),
        ).resolves.toBeNull();
        expect(t.links.create).not.toHaveBeenCalled();
        await expect(
          t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW, '198.51.100.20'),
        ).resolves.not.toBeNull();
      });

      it('without a source (administrator invitation) the strict account-wide limit applies', async () => {
        const t = keyed();
        t.links.count.mockResolvedValue(LIMITS.issueLimit);
        await expect(
          t.store.issue('u1', 'ACCOUNT_SETUP', 'o', NOW),
        ).resolves.toBeNull();
        expect(t.charge).not.toHaveBeenCalled();
      });
    });

    it('returns null without creating when the issue budget is spent', async () => {
      const t = build();
      t.links.count.mockResolvedValue(LIMITS.issueLimit);
      await expect(
        t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW),
      ).resolves.toBeNull();
      expect(t.links.updateMany).not.toHaveBeenCalled();
      expect(t.links.create).not.toHaveBeenCalled();
    });

    it('maps a database failure to the opaque unavailable error', async () => {
      const t = build();
      t.transaction.mockRejectedValue(new Error('pg down'));
      await expect(
        t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW),
      ).rejects.not.toThrow(/pg down/);
    });
  });

  describe('complete', () => {
    it('consuming one link ends every other live link of the account and purpose', async () => {
      const t = build();
      t.links.findUnique.mockResolvedValue(
        linkRow({
          user_id: 'u1',
          purpose: 'RECOVERY',
        }),
      );
      await expect(t.store.complete('l1', 'intent-1', NOW, 1)).resolves.toBe(
        true,
      );
      expect(t.links.updateMany).toHaveBeenLastCalledWith({
        where: {
          user_id: 'u1',
          purpose: 'RECOVERY',
          id: { not: 'l1' },
          consumed_at: null,
          invalidated_at: null,
        },
        data: { invalidated_at: new Date(NOW) },
      });
    });

    it('a lost race retires nothing', async () => {
      const t = build();
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(t.store.complete('l1', 'intent-1', NOW, 1)).resolves.toBe(
        false,
      );
      expect(t.links.updateMany).toHaveBeenCalledTimes(1);
    });

    it('a store failure while retiring siblings is the generic unavailable outcome', async () => {
      const t = build();
      t.links.findUnique.mockRejectedValue(new Error('pg down'));
      await expect(
        t.store.complete('l1', 'intent-1', NOW, 1),
      ).rejects.toMatchObject({
        code: 'AUTH.CEREMONY.UNAVAILABLE',
      });
    });
  });

  describe('claim', () => {
    const claim = (
      t: ReturnType<typeof build>,
      over: Partial<bff_ceremony_links> = {},
      origin = 'https://app.example',
    ) => {
      t.links.findUnique.mockResolvedValue(linkRow(over));
      return t.store.claim('PASSWORD_RECOVERY', 'tok', origin, 'intent-1', NOW);
    };

    it('looks the link up by digest only, never the plaintext token', async () => {
      const t = build();
      await claim(t);
      const where = t.links.findUnique.mock.calls[0][0].where;
      expect(where.token_digest).toEqual(expect.any(String));
      expect(where.token_digest).not.toBe('tok');
    });

    it('maps a lookup failure to unavailable', async () => {
      const t = build();
      t.links.findUnique.mockRejectedValue(new Error('x'));
      await expect(
        t.store.claim('PASSWORD_RECOVERY', 't', 'o', 'i', NOW),
      ).rejects.toBeDefined();
    });

    it('unknown link and cross-purpose link are INVALID/UNKNOWN_LINK', async () => {
      const t = build();
      t.links.findUnique.mockResolvedValue(null);
      await expect(
        t.store.claim('PASSWORD_RECOVERY', 't', 'o', 'i', NOW),
      ).resolves.toEqual({ outcome: 'INVALID', reason: 'UNKNOWN_LINK' });
      await expect(claim(t, { purpose: 'SETUP' })).resolves.toEqual({
        outcome: 'INVALID',
        reason: 'UNKNOWN_LINK',
      });
    });

    it('a consumed link replays only for the exact completed intent', async () => {
      const t = build();
      await expect(
        claim(t, {
          consumed_at: new Date(NOW),
          completed_intent_id: 'intent-1',
        }),
      ).resolves.toEqual({ outcome: 'REPLAYED', linkId: 'l1', userId: 'u1' });
      await expect(
        claim(t, { consumed_at: new Date(NOW), completed_intent_id: 'other' }),
      ).resolves.toEqual({
        outcome: 'INVALID',
        linkId: 'l1',
        reason: 'ALREADY_USED',
      });
      expect(t.links.updateMany).not.toHaveBeenCalled();
    });

    it('an origin mismatch burns the link', async () => {
      const t = build();
      await expect(claim(t, {}, 'https://evil.example')).resolves.toEqual({
        outcome: 'INVALID',
        linkId: 'l1',
        reason: 'ORIGIN_MISMATCH',
      });
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: { id: 'l1', consumed_at: null, invalidated_at: null },
        data: { invalidated_at: new Date(NOW) },
      });
    });

    it('invalidated and expired (boundary inclusive) links are refused without a reservation', async () => {
      const t = build();
      await expect(
        claim(t, { invalidated_at: new Date(NOW - 1) }),
      ).resolves.toMatchObject({ reason: 'INVALIDATED' });
      await expect(
        claim(t, { expires_at: new Date(NOW) }),
      ).resolves.toMatchObject({ reason: 'EXPIRED' });
      expect(t.links.updateMany).not.toHaveBeenCalled();
    });

    it('reserves one in-flight claim with an attempt-bounded, lease-aware predicate', async () => {
      const t = build();
      await expect(claim(t)).resolves.toEqual({
        outcome: 'CLAIMED',
        linkId: 'l1',
        userId: 'u1',
        generation: 1,
      });
      const arg = t.links.updateMany.mock.calls[0][0];
      expect(arg.where).toMatchObject({
        id: 'l1',
        consumed_at: null,
        invalidated_at: null,
        claim_attempts: 0,
        OR: [
          { claim_intent_id: null },
          { claim_lease_until: { lte: new Date(NOW) } },
        ],
      });
      expect(arg.data).toMatchObject({
        claim_attempts: { increment: 1 },
        claim_intent_id: 'intent-1',
      });
    });

    it('a lost reservation is CONCURRENT_CLAIM while attempts remain', async () => {
      const t = build();
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(claim(t, { claim_attempts: 0 })).resolves.toEqual({
        outcome: 'INVALID',
        linkId: 'l1',
        reason: 'CONCURRENT_CLAIM',
      });
    });

    const ceremonies: LinkCeremony[] = ['PASSWORD_RECOVERY', 'ACCOUNT_SETUP'];
    it.each(ceremonies)(
      '%s refuses a sibling lease, admits after 30 seconds, and refuses after completion',
      async (ceremony) => {
        const t = build();
        const purpose = ceremony === 'ACCOUNT_SETUP' ? 'SETUP' : 'RECOVERY';
        t.links.findUnique.mockResolvedValue(linkRow({ purpose }));
        t.links.findMany.mockResolvedValue([
          linkRow({ id: 'sibling', purpose }),
        ]);
        const claimAt = (at: number) =>
          t.store.claim(ceremony, 'tok', 'https://app.example', 'i', at);
        await expect(claimAt(NOW)).resolves.toMatchObject({
          reason: 'CONCURRENT_CLAIM',
        });
        expect(t.links.updateMany).not.toHaveBeenCalled();
        expect(t.links.findMany).toHaveBeenCalledWith({
          where: {
            user_id: 'u1',
            purpose,
            id: { not: 'l1' },
            OR: [
              { consumed_at: { gte: new Date(NOW) } },
              { consumed_at: null, claim_lease_until: { gt: new Date(NOW) } },
            ],
          },
          select: { id: true },
          take: 1,
        });
        expect(t.tx.$executeRaw.mock.calls[0][0]).toMatchObject({
          values: [`ceremony-link:u1:${purpose}`],
        });
        t.links.findMany.mockResolvedValue([]);
        await expect(claimAt(NOW + 30_000)).resolves.toMatchObject({
          outcome: 'CLAIMED',
        });
        expect(
          t.links.updateMany.mock.calls[0][0].data.claim_lease_until,
        ).toEqual(new Date(NOW + 60_000));
        t.links.updateMany.mockClear();
        t.links.findMany.mockResolvedValue([
          linkRow({ id: 'sibling', consumed_at: new Date(NOW + 1) }),
        ]);
        await expect(claimAt(NOW + 31_000)).resolves.toMatchObject({
          reason: 'CONCURRENT_CLAIM',
        });
        expect(t.links.updateMany).not.toHaveBeenCalled();
      },
    );

    it('a lost reservation before the last attempt conflicts without invalidating the link', async () => {
      const t = build();
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        claim(t, { claim_attempts: LIMITS.claimAttempts - 1 }),
      ).resolves.toMatchObject({ reason: 'CONCURRENT_CLAIM' });
      expect(t.links.updateMany).toHaveBeenCalledTimes(1);
    });

    it('maps a reservation failure to unavailable', async () => {
      const t = build();
      t.links.findUnique.mockResolvedValue(linkRow());
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(
        t.store.claim(
          'PASSWORD_RECOVERY',
          't',
          'https://app.example',
          'i',
          NOW,
        ),
      ).rejects.toBeDefined();
    });
  });

  describe('complete / failClaim / invalidate', () => {
    it('complete consumes only for the claiming intent and reports a lost race', async () => {
      const t = build();
      await expect(t.store.complete('l1', 'i1', NOW, 1)).resolves.toBe(true);
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'l1',
          consumed_at: null,
          invalidated_at: null,
          claim_intent_id: 'i1',
          claim_attempts: 1,
          claim_lease_until: { gt: new Date(NOW) },
        },
        data: { consumed_at: new Date(NOW), completed_intent_id: 'i1' },
      });
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(t.store.complete('l1', 'i1', NOW, 1)).resolves.toBe(false);
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.complete('l1', 'i1', NOW, 1)).rejects.toBeDefined();
    });

    it('failClaim invalidates only after the attempt limit and swallows errors', async () => {
      const t = build();
      await t.store.failClaim('l1', NOW, 'i1', LIMITS.claimAttempts);
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'l1',
          consumed_at: null,
          invalidated_at: null,
          claim_attempts: LIMITS.claimAttempts,
          claim_intent_id: 'i1',
          claim_lease_until: { gt: new Date(NOW) },
        },
        data: { invalidated_at: new Date(NOW) },
      });
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.failClaim('l1', NOW, 'i1', 1)).resolves.toBe(
        'UNAVAILABLE',
      );
    });

    it('invalidate swallows errors', async () => {
      const t = build();
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.invalidate('l1', NOW)).resolves.toBeUndefined();
    });
  });
});
