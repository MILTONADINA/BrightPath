import { Prisma } from '@prisma/client';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffRefreshFamilyFence } from './bff-refresh-family.helper';
import type { BffRefreshClaim } from './bff-session.store';

const userId = '10000000-0000-4000-8000-000000000061';
const sessionId = '20000000-0000-4000-8000-000000000061';
const providerId = '30000000-0000-4000-8000-000000000061';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const access = (payload: unknown) =>
  `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
const claim = (
  accessToken = access({ sub: userId, session_id: providerId }),
): BffRefreshClaim => ({
  binding: {
    userId,
    sessionId,
    generation: 2,
    scope: 'identity',
    tenantId: null,
  },
  credentials: { accessToken, refreshToken: 'refresh-1' },
  attemptId: '40000000-0000-4000-8000-000000000061',
  idleExpiresAt: new Date(Date.now() + 60000),
  absoluteExpiresAt: new Date(Date.now() + 120000),
});

describe('SEC-061 durable refresh consumption fence', () => {
  it('records only bound keyed receipts before allowing one provider exchange', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ ok: true }]) };
    const signOut = jest.fn();
    const material = claim();
    await expect(
      new BffRefreshFamilyFence(db, crypto, signOut).consume(material),
    ).resolves.toBeUndefined();
    expect(signOut).not.toHaveBeenCalled();
    const sql = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.text).toContain('public.bff_consume_refresh');
    expect(sql.values).toEqual([
      sessionId,
      userId,
      material.attemptId,
      2,
      crypto.digestRefreshToken('refresh-1', material.binding),
      providerId,
    ]);
    expect(JSON.stringify(sql.values)).not.toContain('refresh-1');
    expect(JSON.stringify(sql.values)).not.toContain(
      material.credentials.accessToken,
    );
  });

  it.each([false, true])(
    'refuses a committed family revocation even if supplementary provider sign-out fails (%s)',
    async (fail) => {
      const db = { $queryRaw: jest.fn().mockResolvedValue([{ ok: false }]) };
      const signOut = jest.fn(async () => {
        if (fail) throw new Error('provider unavailable');
      });
      const material = claim();
      await expect(
        new BffRefreshFamilyFence(db, crypto, signOut).consume(material),
      ).rejects.toMatchObject({ status: 401 });
      expect(signOut).toHaveBeenCalledWith(
        material.credentials.accessToken,
        userId,
      );
      expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    },
  );

  it('refuses without optional sign-out transport after durable revocation', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ ok: false }]) };
    await expect(
      new BffRefreshFamilyFence(db, crypto).consume(claim()),
    ).rejects.toMatchObject({ status: 401 });
  });

  it.each([null, [], [{}], [{ ok: 'true' }], [{ ok: true }, { ok: true }]])(
    'fails closed on ambiguous receipt acknowledgement %#',
    async (rows) => {
      const db = { $queryRaw: jest.fn().mockResolvedValue(rows) };
      await expect(
        new BffRefreshFamilyFence(db, crypto).consume(claim()),
      ).rejects.toMatchObject({ status: 503 });
      expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    },
  );

  it('never retries or exposes a storage error', async () => {
    const db = {
      $queryRaw: jest
        .fn()
        .mockRejectedValue(new Error('private database detail')),
    };
    const signOut = jest.fn();
    const result = new BffRefreshFamilyFence(db, crypto, signOut).consume(
      claim(),
    );
    await expect(result).rejects.toMatchObject({ status: 503 });
    await expect(result).rejects.not.toThrow('private database detail');
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
  });

  it.each([
    'malformed',
    access(null),
    access('text'),
    access({ sub: 'another', session_id: providerId }),
    access({ sub: userId }),
    access({ sub: userId, session_id: 1 }),
    access({ sub: userId, session_id: 'invalid' }),
  ])(
    'never derives a provider deletion target from malformed or mismatched custody %#',
    async (value) => {
      const db = { $queryRaw: jest.fn().mockResolvedValue([{ ok: true }]) };
      await new BffRefreshFamilyFence(db, crypto).consume(claim(value));
      expect(
        (db.$queryRaw.mock.calls[0][0] as Prisma.Sql).values[5],
      ).toBeNull();
    },
  );
});
