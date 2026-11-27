import {
  deleteParentWithLockedGuard,
  LOCKED_PARENT_TABLES,
} from './locked-parent-delete.helper';

const ID = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

function makePrisma(rows: Array<{ id: string }>) {
  const queryRaw = jest.fn().mockResolvedValue(rows);
  const tx = { $queryRaw: queryRaw };
  const transaction = jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
    fn(tx),
  );
  return { prisma: { $transaction: transaction }, queryRaw, transaction };
}

describe('deleteParentWithLockedGuard', () => {
  it.each([
    'terms; DROP TABLE grades; --',
    'terms WHERE true --',
    'public.terms',
    '"terms"',
    'terms\n',
    '',
    'a'.repeat(64),
  ])('refuses table %p before any transaction or query runs', async (table) => {
    const { prisma, queryRaw, transaction } = makePrisma([{ id: ID }]);
    const guard = jest.fn();
    await expect(
      deleteParentWithLockedGuard(
        prisma as never,
        table,
        ID,
        TENANT,
        () => new Error('not found'),
        guard,
      ),
    ).rejects.toThrow(/refusing to build SQL with an unsafe/);
    expect(transaction).not.toHaveBeenCalled();
    expect(queryRaw).not.toHaveBeenCalled();
    expect(guard).not.toHaveBeenCalled();
  });

  it.each(['profiles', 'terms', 'tenants', 'user_roles', 'Subjects'])(
    'refuses the well-formed but unlisted table %p before any query runs',
    async (table) => {
      const { prisma, queryRaw, transaction } = makePrisma([{ id: ID }]);
      await expect(
        deleteParentWithLockedGuard(
          prisma as never,
          table,
          ID,
          TENANT,
          () => new Error('not found'),
          jest.fn(),
        ),
      ).rejects.toThrow(/refusing to build SQL with an unsafe/);
      expect(transaction).not.toHaveBeenCalled();
      expect(queryRaw).not.toHaveBeenCalled();
    },
  );

  it.each([...LOCKED_PARENT_TABLES])(
    'accepts the listed table %p',
    async (table) => {
      const { prisma, queryRaw } = makePrisma([{ id: ID }]);
      await deleteParentWithLockedGuard(
        prisma as never,
        table,
        ID,
        TENANT,
        () => new Error('not found'),
        jest.fn().mockResolvedValue(undefined),
      );
      const sql = queryRaw.mock.calls[0][0] as { sql: string };
      expect(sql.sql).toContain(`FROM public.${table}`);
    },
  );

  it('locks the row and runs the guard for a safe table', async () => {
    const { prisma, queryRaw, transaction } = makePrisma([{ id: ID }]);
    const guard = jest.fn().mockResolvedValue('deleted');
    await expect(
      deleteParentWithLockedGuard(
        prisma as never,
        'subjects',
        ID,
        TENANT,
        () => new Error('not found'),
        guard,
        9000,
      ),
    ).resolves.toBe('deleted');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const sql = queryRaw.mock.calls[0][0] as { sql: string; values: unknown[] };
    expect(sql.sql).toContain('FROM public.subjects');
    expect(sql.sql).toContain('FOR UPDATE');
    expect(sql.values).toEqual([ID, TENANT]);
    expect(guard).toHaveBeenCalledTimes(1);
  });

  it('throws the caller notFound error when the row is missing', async () => {
    const { prisma } = makePrisma([]);
    const guard = jest.fn();
    await expect(
      deleteParentWithLockedGuard(
        prisma as never,
        'subjects',
        ID,
        TENANT,
        () => new Error('not found'),
        guard,
      ),
    ).rejects.toThrow('not found');
    expect(guard).not.toHaveBeenCalled();
  });
});
