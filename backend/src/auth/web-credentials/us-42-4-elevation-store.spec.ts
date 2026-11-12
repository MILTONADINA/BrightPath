import { SessionElevationStore } from './session-elevation.store';

const T0 = Date.UTC(2026, 10, 10, 9, 0, 0);
const scope = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 1,
};

function fakePrisma() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows)
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        return { count };
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...data });
      return data;
    }),
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        [...rows].reverse().find((row) => matches(row, where)) ?? null,
    ),
  };
  const user_sessions = {
    updateMany: jest.fn(async () => ({ count: 0 })),
    create: jest.fn(async () => ({})),
  };
  const tx = {
    session_elevations,
    user_sessions,
    $executeRaw: jest.fn(async (..._args: unknown[]) => 1),
    $queryRaw: jest.fn(async () => [{ installed: true }]),
  };
  tx.$queryRaw
    .mockResolvedValueOnce([{ installed: true }])
    .mockResolvedValueOnce([{ epoch: 2 }]);
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, rows, tx };
}

describe('US-42.4 TOTP elevation for one purpose cannot be reused; factor removal ends everything', () => {
  it('use for grant issue, then reuse for another purpose is denied', async () => {
    const { prisma } = fakePrisma();
    const store = new SessionElevationStore(prisma as never);
    await store.grant(
      scope,
      'ROLE_GRANT',
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
    const current = { ...scope, currentFactor: { id: 'f1', version: 1 } };
    await expect(
      store.decide({ ...current, purpose: 'ROLE_GRANT' }, T0 + 1000),
    ).resolves.toEqual({
      elevated: true,
    });
    await expect(
      store.decide({ ...current, purpose: 'TENANT_LIFECYCLE' }, T0 + 1000),
    ).resolves.toMatchObject({ elevated: false });
  });

  it('a second grant for the same purpose leaves only one active elevation', async () => {
    const { prisma, rows } = fakePrisma();
    const store = new SessionElevationStore(prisma as never);
    await store.grant(
      scope,
      'ROLE_GRANT',
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
    await store.grant(
      scope,
      'ROLE_GRANT',
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0 + 5,
    );
    expect(rows.filter((r) => r.revoked_at === null)).toHaveLength(1);
  });

  it('removing the factor ends the elevation and all sessions of the principal', async () => {
    const { prisma, tx } = fakePrisma();
    const store = new SessionElevationStore(prisma as never);
    await store.grant(
      scope,
      'ROLE_GRANT',
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
    tx.$queryRaw.mockReset();
    tx.$queryRaw.mockResolvedValueOnce([{ installed: true }]);
    await store.endAssuranceOnFactorChange(
      { tenantId: 't1', userId: 'u1' },
      T0 + 10,
    );
    await expect(
      store.decide(
        {
          ...scope,
          purpose: 'ROLE_GRANT',
          currentFactor: { id: 'f1', version: 1 },
        },
        T0 + 20,
      ),
    ).resolves.toMatchObject({ elevated: false, reason: 'NONE' });
    // Device sessions: every active user_sessions row of the user in the tenant.
    expect(tx.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'u1', tenant_id: 't1' }),
      }),
    );
    // BFF sessions of that tenant: the durable terminal transition ran in the same transaction.
    const bffSql = tx.$executeRaw.mock.calls
      .map((c: unknown[]) => (c[0] as { sql?: string }).sql ?? '')
      .find((sql: string) => sql.includes('public.bff_sessions'));
    expect(bffSql).toContain("state = 'REVOKED'");
  });

  it('every elevation query carries tenant, user and session predicates', async () => {
    const { prisma, tx } = fakePrisma();
    const store = new SessionElevationStore(prisma as never);
    await store.decide(
      {
        ...scope,
        purpose: 'ROLE_GRANT',
        currentFactor: { id: 'f1', version: 1 },
      },
      T0,
    );
    expect(tx.session_elevations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          user_id: 'u1',
          session_id: 's1',
        }),
      }),
    );
  });
});
