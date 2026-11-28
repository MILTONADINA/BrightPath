import { CeremonyLinkStore } from './ceremony-link.store';
import type { WebCeremonyLimits } from './ceremony-limits.config';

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

function linkRow(over: Record<string, unknown> = {}) {
  return {
    id: 'l1',
    user_id: 'u1',
    purpose: 'RECOVERY',
    origin: 'https://app.example',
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
  const links = {
    count: jest.fn().mockResolvedValue(0),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    create: jest.fn().mockResolvedValue({ id: 'new-link' }),
    findUnique: jest.fn(),
  };
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(0),
    bff_ceremony_links: links,
  };
  const db = {
    bff_ceremony_links: links,
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { links, tx, db, store: new CeremonyLinkStore(db as never, LIMITS) };
}

describe('CeremonyLinkStore', () => {
  describe('issue', () => {
    it('serialises per account+purpose, retires the live link and stores only a digest', async () => {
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
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          user_id: 'u1',
          purpose: 'RECOVERY',
          consumed_at: null,
          invalidated_at: null,
        },
        data: { invalidated_at: new Date(NOW) },
      });
      const data = t.links.create.mock.calls[0][0].data;
      expect(data.user_id).toBe('u1');
      expect(data.origin).toBe('https://app.example');
      expect(data.expires_at).toEqual(new Date(NOW + LIMITS.recoveryLinkMs));
      expect(JSON.stringify(data)).not.toContain(r!.token);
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
      t.db.$transaction.mockRejectedValue(new Error('pg down'));
      await expect(
        t.store.issue('u1', 'PASSWORD_RECOVERY', 'o', NOW),
      ).rejects.not.toThrow(/pg down/);
    });
  });

  describe('claim', () => {
    const claim = (
      t: ReturnType<typeof build>,
      over: Record<string, unknown> = {},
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
      });
      const arg = t.links.updateMany.mock.calls[0][0];
      expect(arg.where).toMatchObject({
        id: 'l1',
        consumed_at: null,
        invalidated_at: null,
        claim_attempts: { lt: LIMITS.claimAttempts },
        OR: [
          { claim_intent_id: null },
          { claim_intent_id: 'intent-1' },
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

    it('a lost reservation on the last attempt exhausts and invalidates the link', async () => {
      const t = build();
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        claim(t, { claim_attempts: LIMITS.claimAttempts - 1 }),
      ).resolves.toMatchObject({ reason: 'CLAIMS_EXHAUSTED' });
      expect(t.links.updateMany).toHaveBeenCalledTimes(2);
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
      await expect(t.store.complete('l1', 'i1', NOW)).resolves.toBe(true);
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'l1',
          consumed_at: null,
          invalidated_at: null,
          claim_intent_id: 'i1',
        },
        data: { consumed_at: new Date(NOW), completed_intent_id: 'i1' },
      });
      t.links.updateMany.mockResolvedValue({ count: 0 });
      await expect(t.store.complete('l1', 'i1', NOW)).resolves.toBe(false);
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.complete('l1', 'i1', NOW)).rejects.toBeDefined();
    });

    it('failClaim invalidates only after the attempt limit and swallows errors', async () => {
      const t = build();
      await t.store.failClaim('l1', NOW);
      expect(t.links.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'l1',
          consumed_at: null,
          invalidated_at: null,
          claim_attempts: { gte: LIMITS.claimAttempts },
        },
        data: { invalidated_at: new Date(NOW) },
      });
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.failClaim('l1', NOW)).resolves.toBeUndefined();
    });

    it('invalidate swallows errors', async () => {
      const t = build();
      t.links.updateMany.mockRejectedValue(new Error('x'));
      await expect(t.store.invalidate('l1', NOW)).resolves.toBeUndefined();
    });
  });
});
