import { applyCallerCursorScope } from './keyset-cursor-scope.helper';
import {
  callerCursor,
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from './keyset-pagination.helper';
import { RecognitionAudiencePrismaStore } from '../analytics/recognition-audience-prisma.store';
import {
  cursorNaming,
  type FakeRow,
  fakeTable,
} from './testing/scoped-cursor-fake.spec-helper';

const NOBODY = '99999999-9999-4999-8999-999999999999';
/** The one refusal: never an empty page that reads as a complete list. */
const REFUSED = 'Invalid pagination cursor';

function row(id: string, tenant: string, school: string, day: number): FakeRow {
  return {
    id,
    tenant_id: tenant,
    organization_id: school,
    status: 'open',
    deleted_at: null,
    created_at: new Date(Date.UTC(2026, 0, day)),
  };
}

function setup() {
  const rows = [
    row('a1', 'tenant-a', 'school-1', 9),
    row('a2', 'tenant-a', 'school-1', 7),
    row('a3', 'tenant-a', 'school-1', 5),
    row('a4', 'tenant-a', 'school-1', 3),
    row('b1', 'tenant-b', 'school-9', 6),
    row('s2', 'tenant-a', 'school-2', 6),
  ];
  const items = fakeTable(rows);
  const tx = { items };
  const client = applyCallerCursorScope({
    items,
    $transaction: async (run: (inner: typeof tx) => Promise<unknown>) =>
      run(tx),
  });
  return { rows, items, client };
}

const WHERE = {
  tenant_id: 'tenant-a',
  organization_id: { in: ['school-1'] },
  deleted_at: null,
  status: 'open',
};

type Client = ReturnType<typeof setup>['client'];

async function list(client: Client, after?: string, limit = 2) {
  const rows = await client.items.findMany({
    where: WHERE,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
    take: limit + 1,
  });
  const page = toCursorPage(
    rows as FakeRow[] & { created_at: Date }[],
    limit,
    4,
  );
  return { ids: page.data.map((r) => r.id), meta: page.meta };
}

describe('API-PAGE-AC-002: a caller cursor is resolved in the caller scope', () => {
  it('answers another tenant row id exactly as an id that names no row', async () => {
    const { client } = setup();
    await expect(list(client, cursorNaming('b1'))).rejects.toThrow(REFUSED);
    await expect(list(client, cursorNaming(NOBODY))).rejects.toThrow(REFUSED);
  });

  it('answers a sibling school row id exactly as an id that names no row', async () => {
    const { client } = setup();
    await expect(list(client, cursorNaming('s2'))).rejects.toThrow(REFUSED);
    await expect(list(client, cursorNaming(NOBODY))).rejects.toThrow(REFUSED);
  });

  it('keeps a soft-deleted foreign row indistinguishable from no row', async () => {
    const { client, rows } = setup();
    rows.find((r) => r.id === 'b1')!.deleted_at = new Date();
    await expect(list(client, cursorNaming('b1'))).rejects.toThrow(REFUSED);
    await expect(list(client, cursorNaming(NOBODY))).rejects.toThrow(REFUSED);
  });

  it('continues an in-scope traversal without skip or repeat', async () => {
    const { client } = setup();
    const first = await list(client);
    const second = await list(client, first.meta.nextCursor!);
    expect([...first.ids, ...second.ids]).toEqual(['a1', 'a2', 'a3', 'a4']);
  });

  it.each([
    ['soft-deleted', { deleted_at: new Date() }],
    ['moved to another status', { status: 'closed' }],
  ])(
    'still positions the next page when the cursor row is %s',
    async (_name, change) => {
      const { client, rows } = setup();
      const first = await list(client);
      Object.assign(
        rows.find((r) => r.id === 'a3')!,
        change,
      );
      const second = await list(client, first.meta.nextCursor!);
      expect(second.ids).toEqual(['a4']);
    },
  );

  it('does not look up a cursor the server built from a row it read', async () => {
    const { client, items } = setup();
    await client.items.findMany({
      where: WHERE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs({ id: 'a2' }),
    });
    await client.items.findMany({ where: WHERE });
    expect(items.findFirst).not.toHaveBeenCalled();
  });

  it('resolves the cursor in scope inside an interactive transaction', async () => {
    const { client } = setup();
    const rows = client.$transaction(async (tx) =>
      tx.items.findMany({
        where: WHERE,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...createdAtCursorArgs(decodeCreatedAtCursor(cursorNaming('b1'))),
      }),
    );
    await expect(rows).rejects.toThrow(REFUSED);
  });

  it('resolves a cursor id a caller supplied outside the createdAt codec', async () => {
    const { client } = setup();
    const rows = client.items.findMany({
      where: WHERE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs(callerCursor('b1')),
    });
    await expect(rows).rejects.toThrow(REFUSED);
  });

  it('resolves the forgeable recognition audience cursor in scope', async () => {
    const awards = fakeTable(
      [
        row('a1', 'tenant-a', 'school-1', 9),
        row('a2', 'tenant-a', 'school-1', 3),
        row('a3', 'tenant-a', 'school-1', 1),
        row('b1', 'tenant-b', 'school-9', 6),
      ].map((r) => ({ ...r, student_id: 'learner', definition_id: 'def' })),
    );
    const client = applyCallerCursorScope({
      recognition_awards: {
        ...awards,
        // The fake models flat filters only; drop the audience_history join.
        findMany: (args: { where: Record<string, unknown> }) => {
          const { audience_history: _join, ...where } = args.where;
          return awards.findMany({ ...args, where });
        },
        findFirst: (args: { where: { AND: Record<string, unknown>[] } }) => {
          const [{ audience_history: _join, ...where }, anchor] =
            args.where.AND;
          return awards.findFirst({ where: { AND: [where, anchor] } });
        },
      },
      recognition_definitions: fakeTable([]),
    });
    const store = new RecognitionAudiencePrismaStore(client as never);
    const scope = { tenantId: 'tenant-a', organizationId: 'school-1' };
    await expect(
      store.listVisibleAwards(scope as never, 'learner', 5, 'b1'),
    ).rejects.toThrow(REFUSED);
  });
});

describe('API-PAGE-AC-002: everything else reaches Prisma untouched', () => {
  it('returns the delegate promise itself for a call with no caller cursor', () => {
    const own = Promise.resolve([]);
    const client = applyCallerCursorScope({
      items: { findMany: jest.fn(() => own), findFirst: jest.fn() },
    });
    expect(client.items.findMany()).toBe(own);
    expect(client.items.findMany(createdAtCursorArgs({ id: 'a1' }))).toBe(own);
    expect(client.items.findFirst).not.toHaveBeenCalled();
  });

  it('hands the array form of $transaction its argument unchanged', async () => {
    const run = jest.fn(async (batch: unknown) => batch);
    const client = applyCallerCursorScope({ $transaction: run });
    const batch = [Promise.resolve(1)];
    await client.$transaction(batch);
    expect(run.mock.calls[0][0]).toBe(batch);
  });

  it('refuses a caller cursor on a delegate that cannot look the row up', async () => {
    const client = applyCallerCursorScope({
      items: { findMany: jest.fn(async (_args: object) => []) },
    });
    await expect(
      client.items.findMany(createdAtCursorArgs(callerCursor('a1'))),
    ).rejects.toThrow(TypeError);
  });
});
