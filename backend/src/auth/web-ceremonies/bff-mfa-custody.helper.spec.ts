import { randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import type { DomainException } from '../../common/errors/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffKeyVersion,
} from '../bff-session-crypto.helper';
import { BffMfaCustody, type MfaCustody } from './bff-mfa-custody.helper';
import type { CeremonyContext } from './ceremony-context.helper';

const key = (id: string): BffKeyVersion => ({
  id,
  handleKey: randomBytes(32),
  encryptionKey: randomBytes(32),
});
const crypto = new BffSessionCrypto('k1', [key('k1')]);
const receiptKeys = [key('k1')];
const creds = {
  accessToken: 'synthetic-'.padEnd(32, 'x'),
  refreshToken: 'synthetic-'.padEnd(32, 'y'),
};
const TENANT = '30000000-0000-4000-8000-000000000001';
const USER = '20000000-0000-4000-8000-000000000001';
const SESSION = '10000000-0000-4000-8000-000000000001';
const ctx = (over: Partial<CeremonyContext> = {}): CeremonyContext => ({
  userId: USER,
  tenantId: TENANT,
  role: 'admin',
  sessionId: SESSION,
  generation: 2,
  handleDigest: 'digest-1',
  ...over,
});
const bindingOf = (c: CeremonyContext): BffCredentialBinding => ({
  sessionId: c.sessionId,
  userId: c.userId,
  tenantId: c.tenantId,
  scope: c.tenantId === null ? 'identity' : 'tenant',
  generation: c.generation,
});
const sealFor = (c: CeremonyContext) => crypto.encrypt(creds, bindingOf(c));

const db = (fake: Record<string, unknown>) =>
  Object.assign(Object.create(PrismaService.prototype), fake);

async function codeOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    return (error as DomainException).code;
  }
  throw new Error('expected the call to reject');
}

const sqlOf = (query: Prisma.Sql) => query.sql;

describe('BffMfaCustody.capture', () => {
  it('returns the epoch, envelope and decrypted credentials for the live session', async () => {
    const c = ctx();
    const envelope = sealFor(c);
    const queries: Prisma.Sql[] = [];
    const custody = new BffMfaCustody(
      db({
        $queryRaw: jest.fn(async (query: Prisma.Sql) => {
          queries.push(query);
          return [{ principal_epoch: 3, credential_envelope: envelope }];
        }),
      }),
      crypto,
      receiptKeys,
    );

    const result = await custody.capture(c);

    expect(result).toEqual<MfaCustody>({
      epoch: 3,
      envelope,
      credentials: creds,
    });
    expect(queries).toHaveLength(1);
    expect(queries[0].values).toEqual(
      expect.arrayContaining([SESSION, USER, 'digest-1', 2, TENANT]),
    );
    expect(sqlOf(queries[0])).toContain("s.state = 'ACTIVE'");
  });

  it('decrypts an identity-scoped envelope when the session has no tenant', async () => {
    const c = ctx({ tenantId: null });
    const envelope = sealFor(c);
    const custody = new BffMfaCustody(
      db({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([
            { principal_epoch: 1, credential_envelope: envelope },
          ]),
      }),
      crypto,
      receiptKeys,
    );

    await expect(custody.capture(c)).resolves.toEqual({
      epoch: 1,
      envelope,
      credentials: creds,
    });
  });

  it('refuses with the unavailable ceremony code when no live session matches', async () => {
    const custody = new BffMfaCustody(
      db({ $queryRaw: jest.fn().mockResolvedValue([]) }),
      crypto,
      receiptKeys,
    );

    await expect(codeOf(custody.capture(ctx()))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
  });

  it('refuses a principal epoch that is not a safe integer', async () => {
    const c = ctx();
    const custody = new BffMfaCustody(
      db({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([
            { principal_epoch: 1.5, credential_envelope: sealFor(c) },
          ]),
      }),
      crypto,
      receiptKeys,
    );

    await expect(codeOf(custody.capture(c))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
  });

  it('refuses a tampered envelope without exposing the decryption failure', async () => {
    const c = ctx();
    const custody = new BffMfaCustody(
      db({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([
            { principal_epoch: 1, credential_envelope: 'v1.k1.bad.bad.bad' },
          ]),
      }),
      crypto,
      receiptKeys,
    );

    await expect(codeOf(custody.capture(c))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
  });

  it('maps a database failure to the unavailable ceremony code', async () => {
    const custody = new BffMfaCustody(
      db({
        $queryRaw: jest.fn().mockRejectedValue(new Error('connection reset')),
      }),
      crypto,
      receiptKeys,
    );

    await expect(codeOf(custody.capture(ctx()))).resolves.toBe(
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
  });
});

describe('BffMfaCustody.grant', () => {
  const before: MfaCustody = {
    epoch: 4,
    credentials: { accessToken: 'before-a', refreshToken: 'before-r' },
    envelope: 'v1.k1.before.before.before',
  };
  const fresh = {
    accessToken: 'synthetic-'.padEnd(32, 'a'),
    refreshToken: 'synthetic-'.padEnd(32, 'b'),
  };

  /**
   * Transaction fake: each statement is matched by its SQL text, the write
   * is recorded, and unknown statements fail the test loudly.
   */
  function transactional(
    options: {
      principal?: unknown[];
      session?: unknown[];
      receipt?: unknown[];
    } = {},
  ) {
    const writes: Prisma.Sql[] = [];
    const tx = db({
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        const text = sqlOf(query);
        if (text.includes('FROM public.bff_session_principals'))
          return options.principal ?? [{ epoch: before.epoch }];
        if (
          text.includes(
            'SELECT id, absolute_expires_at FROM public.bff_sessions',
          )
        )
          return (
            options.session ?? [
              {
                id: SESSION,
                absolute_expires_at: new Date(Date.now() + 7200000),
              },
            ]
          );
        if (text.includes('DELETE FROM public.auth_mfa_code_receipts'))
          return [];
        if (text.includes('INSERT INTO public.auth_mfa_code_receipts'))
          return options.receipt ?? [{ digest: 'digest' }];
        writes.push(query);
        if (
          text.includes('UPDATE public.auth_mfa_elevations') ||
          text.includes('INSERT INTO public.auth_mfa_elevations') ||
          text.includes('UPDATE public.bff_sessions') ||
          text.includes('INSERT INTO public.bff_session_handle_history') ||
          text.includes('INSERT INTO public.auth_ceremony_events')
        )
          return [];
        throw new Error(`unexpected statement: ${text}`);
      }),
    });
    const database = db({
      $transaction: jest.fn(async (work: (t: unknown) => Promise<unknown>) =>
        work(tx),
      ),
    });
    return { database, writes };
  }

  const grantWith = (
    database: PrismaService,
    code = '123456',
    consumeProof?: (tx: Prisma.TransactionClient) => Promise<boolean>,
  ) =>
    new BffMfaCustody(database, crypto, receiptKeys).grant(
      ctx(),
      before,
      'provider-session-1',
      'factor-1',
      fresh,
      code,
      consumeProof,
    );

  it('re-seals the credentials and records the elevation and audit event', async () => {
    const { database, writes } = transactional();

    await grantWith(database);

    const sealed = writes.find((q) =>
      sqlOf(q).includes('UPDATE public.bff_sessions SET credential_envelope'),
    );
    expect(sealed).toBeDefined();
    const newEnvelope = sealed!.values[0] as string;
    expect(
      crypto.decrypt(newEnvelope, {
        ...bindingOf(ctx()),
        generation: ctx().generation + 1,
      }),
    ).toEqual(fresh);
    expect(() => crypto.decrypt(newEnvelope, bindingOf(ctx()))).toThrow();

    const elevation = writes.find((q) =>
      sqlOf(q).includes('INSERT INTO public.auth_mfa_elevations'),
    );
    expect(elevation!.values).toEqual(
      expect.arrayContaining(['factor-1', 'provider-session-1', before.epoch]),
    );
    expect(writes.some((q) => sqlOf(q).includes("'mfa.verified.bff'"))).toBe(
      true,
    );
  });

  it('runs the caller-supplied proof consumer inside the same transaction', async () => {
    const { database, writes } = transactional();
    const consumeProof = jest.fn().mockResolvedValue(true);

    await grantWith(database, '123456', consumeProof);

    expect(consumeProof).toHaveBeenCalledTimes(1);
    expect(
      writes.some((q) =>
        sqlOf(q).includes('INSERT INTO public.auth_mfa_elevations'),
      ),
    ).toBe(true);
  });

  it('refuses when the consumed proof is rejected, writing nothing', async () => {
    const { database, writes } = transactional();

    await expect(
      codeOf(grantWith(database, '123456', jest.fn().mockResolvedValue(false))),
    ).resolves.toBe(ErrorCode.AUTH_MFA_VERIFICATION_FAILED);
    expect(writes).toHaveLength(0);
  });

  it('refuses a malformed TOTP code before any elevation is written', async () => {
    const { database, writes } = transactional();

    await expect(codeOf(grantWith(database, '12345'))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(writes).toHaveLength(0);
  });

  it('refuses when the principal epoch moved since the pre-verification capture', async () => {
    const { database, writes } = transactional({
      principal: [{ epoch: before.epoch + 1 }],
    });

    await expect(codeOf(grantWith(database))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(writes).toHaveLength(0);
  });

  it('refuses when the session no longer matches the captured row', async () => {
    const { database, writes } = transactional({ session: [] });

    await expect(codeOf(grantWith(database))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(writes).toHaveLength(0);
  });

  it('refuses a replayed code whose receipt insert conflicts', async () => {
    const { database, writes } = transactional({ receipt: [] });

    await expect(codeOf(grantWith(database))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(writes).toHaveLength(0);
  });
});
