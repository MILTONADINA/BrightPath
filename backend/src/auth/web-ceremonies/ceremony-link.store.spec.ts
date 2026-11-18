import { CeremonyLinkStore } from './ceremony-link.store';
import { ceremonyDigest } from './ceremony-digest.helper';
import { DomainException } from '../../common/errors/domain.exception';

const NOW = 1_700_000_000_000;
const ORIGIN = 'https://portal.example';

function makeDb() {
  const links = {
    count: jest.fn(),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    create: jest.fn().mockResolvedValue({ id: 'link-1' }),
    findUnique: jest.fn(),
  };
  const tx = { $queryRaw: jest.fn().mockResolvedValue([]), bff_ceremony_links: links };
  const db = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    bff_ceremony_links: links,
  };
  return { db, links, tx };
}

const row = (over: Record<string, unknown> = {}) => ({
  id: 'link-1',
  user_id: 'user-1',
  purpose: 'RECOVERY',
  origin: ORIGIN,
  consumed_at: null,
  invalidated_at: null,
  completed_intent_id: null,
  expires_at: new Date(NOW + 60_000),
  claim_attempts: 0,
  ...over,
});

describe('CeremonyLinkStore', () => {
  describe('issue', () => {
    it('issues a token, retires older links and stores only the digest', async () => {
      const { db, links, tx } = makeDb();
      links.count.mockResolvedValue(0);
      const store = new CeremonyLinkStore(db as never);
      const out = await store.issue('user-1', 'PASSWORD_RECOVERY', ORIGIN, NOW);
      expect(out?.linkId).toBe('link-1');
      expect(typeof out?.token).toBe('string');
      expect(tx.$queryRaw).toHaveBeenCalled();
      expect(links.updateMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1', purpose: 'RECOVERY', consumed_at: null, invalidated_at: null },
        data: { invalidated_at: new Date(NOW) },
      });
      const data = links.create.mock.calls[0][0].data;
      expect(data.token_digest).toBe(ceremonyDigest('link:RECOVERY', out!.token));
      expect(data.token_digest).not.toBe(out!.token);
      expect(data.origin).toBe(ORIGIN);
    });

    it('returns null when the issue budget is spent', async () => {
      const { db, links } = makeDb();
      links.count.mockResolvedValue(3);
      const store = new CeremonyLinkStore(db as never);
      await expect(store.issue('user-1', 'ACCOUNT_SETUP', ORIGIN, NOW)).resolves.toBeNull();
      expect(links.create).not.toHaveBeenCalled();
    });

    it('maps a database failure to the generic unavailable error', async () => {
      const { db } = makeDb();
      db.$transaction.mockRejectedValue(new Error('db down'));
      const store = new CeremonyLinkStore(db as never);
      await expect(store.issue('user-1', 'ACCOUNT_SETUP', ORIGIN, NOW)).rejects.toBeInstanceOf(
        DomainException,
      );
    });
  });

  describe('claim', () => {
    const claim = (db: unknown, intent = 'intent-1') =>
      new CeremonyLinkStore(db as never).claim('PASSWORD_RECOVERY', 'tok', ORIGIN, intent, NOW);

    it('fails closed when the lookup errors', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockRejectedValue(new Error('x'));
      await expect(claim(db)).rejects.toBeInstanceOf(DomainException);
    });

    it('rejects an unknown link or a wrong-purpose link', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValueOnce(null);
      await expect(claim(db)).resolves.toEqual({ outcome: 'INVALID', reason: 'UNKNOWN_LINK' });
      links.findUnique.mockResolvedValueOnce(row({ purpose: 'SETUP' }));
      await expect(claim(db)).resolves.toEqual({ outcome: 'INVALID', reason: 'UNKNOWN_LINK' });
    });

    it('reconciles a replay of the completing intent and refuses other intents', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(
        row({ consumed_at: new Date(NOW), completed_intent_id: 'intent-1' }),
      );
      await expect(claim(db)).resolves.toEqual({ outcome: 'REPLAYED', linkId: 'link-1' });
      await expect(claim(db, 'other')).resolves.toEqual({
        outcome: 'INVALID',
        linkId: 'link-1',
        reason: 'ALREADY_USED',
      });
    });

    it('invalidates the link on origin mismatch', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(row({ origin: 'https://evil.example' }));
      await expect(claim(db)).resolves.toMatchObject({ reason: 'ORIGIN_MISMATCH' });
      expect(links.updateMany).toHaveBeenCalledWith({
        where: { id: 'link-1', consumed_at: null, invalidated_at: null },
        data: { invalidated_at: new Date(NOW) },
      });
    });

    it('rejects invalidated and expired links', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValueOnce(row({ invalidated_at: new Date(NOW) }));
      await expect(claim(db)).resolves.toMatchObject({ reason: 'INVALIDATED' });
      links.findUnique.mockResolvedValueOnce(row({ expires_at: new Date(NOW) }));
      await expect(claim(db)).resolves.toMatchObject({ reason: 'EXPIRED' });
    });

    it('claims when the reservation CAS wins', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(row());
      await expect(claim(db)).resolves.toEqual({
        outcome: 'CLAIMED',
        linkId: 'link-1',
        userId: 'user-1',
      });
      expect(links.updateMany.mock.calls[0][0].data.claim_intent_id).toBe('intent-1');
    });

    it('reports a concurrent claim while attempts remain', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(row({ claim_attempts: 0 }));
      links.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(claim(db)).resolves.toMatchObject({ reason: 'CONCURRENT_CLAIM' });
      expect(links.updateMany).toHaveBeenCalledTimes(1);
    });

    it('invalidates when the last attempt is spent', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(row({ claim_attempts: 2 }));
      links.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(claim(db)).resolves.toMatchObject({ reason: 'CLAIMS_EXHAUSTED' });
      expect(links.updateMany).toHaveBeenCalledTimes(2);
    });

    it('fails closed when the reservation CAS errors', async () => {
      const { db, links } = makeDb();
      links.findUnique.mockResolvedValue(row());
      links.updateMany.mockRejectedValueOnce(new Error('x'));
      await expect(claim(db)).rejects.toBeInstanceOf(DomainException);
    });
  });

  it('completes exactly once, bound to the claiming intent', async () => {
    const { db, links } = makeDb();
    const store = new CeremonyLinkStore(db as never);
    await expect(store.complete('link-1', 'intent-1', NOW)).resolves.toBe(true);
    expect(links.updateMany.mock.calls[0][0].where.claim_intent_id).toBe('intent-1');
    links.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.complete('link-1', 'intent-1', NOW)).resolves.toBe(false);
  });

  it('failClaim invalidates only exhausted links and swallows errors', async () => {
    const { db, links } = makeDb();
    const store = new CeremonyLinkStore(db as never);
    await store.failClaim('link-1', NOW);
    expect(links.updateMany.mock.calls[0][0].where.claim_attempts).toEqual({ gte: 3 });
    links.updateMany.mockRejectedValueOnce(new Error('x'));
    await expect(store.failClaim('link-1', NOW)).resolves.toBeUndefined();
  });

  it('invalidate swallows errors', async () => {
    const { db, links } = makeDb();
    links.updateMany.mockRejectedValueOnce(new Error('x'));
    await expect(new CeremonyLinkStore(db as never).invalidate('l', NOW)).resolves.toBeUndefined();
  });
});
