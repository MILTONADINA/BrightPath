import { Prisma } from '@prisma/client';
import { recordNativeSessionEnds } from './native-custody-session-end.helper';
import { terminateOtherSessions } from '../security/security-session-termination.helper';
import { SecurityWriteService } from '../security/security-write.service';

/**
 * ADR-012 F18 follow-up: the statement every non-native session-ending path
 * runs in its own transaction. The whole-chain behaviour (one row per ended
 * native-bound session, none for a portal-only row, none on a re-end, rollback
 * with the update) is proven on the real engine by
 * adr012-f18-custody-audit.repo-contract.test.ts; this spec pins the statement.
 */
describe('recordNativeSessionEnds (ADR-012 F18)', () => {
  const ENDED = new Date('2026-11-28T12:00:00.000Z');
  const statement = async (
    end: Parameters<typeof recordNativeSessionEnds>[1],
  ) => {
    const tx = { $executeRaw: jest.fn().mockResolvedValue(1) };
    await expect(recordNativeSessionEnds(tx as never, end)).resolves.toBe(1);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    return tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
  };

  it('writes only native-bound, just-ended, not-yet-recorded sessions, with the actor class', async () => {
    const sql = await statement({
      userId: 'u-1',
      tenantId: 't-1',
      sessionIds: ['s-1', 's-2'],
      endedAt: ENDED,
      actor: 'TENANT_ADMINISTRATOR',
    });
    expect(sql.sql).toContain(
      'INSERT INTO public.native_session_custody_events',
    );
    expect(sql.sql).toContain(
      'JOIN public.native_session_revocations r ON r.session_id = s.id',
    );
    expect(sql.sql).toContain('s.is_active = false');
    expect(sql.sql).toContain('s.ended_at = ?::timestamptz');
    expect(sql.sql).toContain('NOT EXISTS');
    expect(sql.sql).toContain('s.tenant_id IS NOT DISTINCT FROM ?::uuid');
    expect(sql.sql).toContain('s.id = ANY(?::uuid[])');
    expect(sql.values).toEqual([
      'TENANT_ADMINISTRATOR',
      'u-1',
      't-1',
      ['s-1', 's-2'],
      ENDED,
    ]);
  });

  it('an identity-wide end has no tenant or id predicate and runs both scopes', async () => {
    const tx = { $executeRaw: jest.fn().mockResolvedValue(1) };
    await expect(
      recordNativeSessionEnds(tx as never, {
        userId: 'u-1',
        endedAt: ENDED,
        actor: 'SERVER_POLICY',
      }),
    ).resolves.toBe(2);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    const [scoped, tenantless] = tx.$executeRaw.mock.calls.map(
      ([arg]) => arg as Prisma.Sql,
    );
    expect(scoped.sql).toContain(
      'INSERT INTO public.native_session_custody_events',
    );
    expect(tenantless.sql).toContain(
      'INSERT INTO public.native_session_custody_unscoped_events',
    );
    for (const sql of [scoped, tenantless]) {
      expect(sql.sql).not.toContain('s.tenant_id IS NOT DISTINCT FROM');
      expect(sql.sql).not.toContain('ANY(');
      expect(sql.values).toEqual(['SERVER_POLICY', 'u-1', ENDED]);
    }
  });

  it('a null tenant matches only rows with no tenant, in the unscoped table', async () => {
    const sql = await statement({
      userId: 'u-1',
      tenantId: null,
      endedAt: ENDED,
      actor: 'SESSION_OWNER',
    });
    expect(sql.sql).toContain(
      'INSERT INTO public.native_session_custody_unscoped_events',
    );
    expect(sql.sql).toContain('s.tenant_id IS NOT DISTINCT FROM ?::uuid');
    expect(sql.values).toEqual(['SESSION_OWNER', 'u-1', null, ENDED]);
  });

  it('the row holds no token, capability or digest value', async () => {
    const sql = await statement({
      userId: 'u-1',
      tenantId: 't-1',
      endedAt: ENDED,
      actor: 'SESSION_OWNER',
    });
    expect(sql.sql).not.toMatch(
      /session_token|capability_hash|provider_session_id/,
    );
  });
});

describe('session-ending callers write the custody row in their own transaction', () => {
  const client = () => {
    const calls: string[] = [];
    const db: Record<string, unknown> = {
      user_sessions: {
        updateMany: jest.fn(async () => {
          calls.push('update');
          return { count: 1 };
        }),
      },
      $executeRaw: jest.fn(async (sql: Prisma.Sql) => {
        calls.push(`custody:${String(sql.values[0])}`);
        return 1;
      }),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
        findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
      },
    };
    const tx = { ...db };
    db.$transaction = jest.fn(async (work: (t: unknown) => unknown) => {
      calls.push('begin');
      const out = await work(tx);
      calls.push('commit');
      return out;
    });
    return { db, calls };
  };

  it.each([
    [{ userId: 'u-1', currentSessionId: 'keep' }, 'SESSION_OWNER', 2],
    [
      { userId: 'u-1', currentSessionId: 'keep', tenantId: 't-1' },
      'TENANT_ADMINISTRATOR',
      1,
    ],
  ])(
    'terminateOtherSessions(%j) records %s',
    async (args, actor, custodyRows) => {
      const { db, calls } = client();
      await expect(terminateOtherSessions(db as never, args)).resolves.toEqual({
        count: 1,
      });
      // An identity-wide end runs both tenant scopes; a tenant end runs one.
      expect(calls).toEqual([
        'begin',
        'update',
        ...Array(custodyRows).fill(`custody:${actor}`),
        'commit',
      ]);
    },
  );

  it('administrative deleteSessions records TENANT_ADMINISTRATOR inside its transaction', async () => {
    const { db, calls } = client();
    await new SecurityWriteService(db as never).deleteSessions(
      'admin',
      'u-1',
      ['s-1'],
      { tenantWide: true, organizationIds: [] },
    );
    expect(calls).toEqual([
      'begin',
      'update',
      'custody:TENANT_ADMINISTRATOR',
      'commit',
    ]);
  });
});
