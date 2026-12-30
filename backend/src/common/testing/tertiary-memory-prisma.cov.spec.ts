import { Prisma } from '@prisma/client';
import { TertiaryMemoryDb } from './tertiary-memory-prisma';

describe('TertiaryMemoryDb', () => {
  it('sorts, pages, and returns a unique row', async () => {
    const db = new TertiaryMemoryDb();
    db.seed('notes', { name: 'b', rank: 2 });
    db.seed('notes', { name: 'a', rank: 2 });
    db.seed('notes', { name: 'a', rank: 1 });
    const client = db.prisma() as unknown as {
      notes: {
        findMany: (
          args?: object,
        ) => Promise<Array<{ id: string; name: string }>>;
        findUnique: (args: object) => Promise<{ name: string } | null>;
        findFirst: (args?: object) => Promise<{ name: string } | null>;
        count: (args?: object) => Promise<number>;
      };
    };
    const many = await client.notes.findMany({
      orderBy: [{ rank: 'asc' }, { name: 'asc' }],
    });
    expect(many.map((row) => row.name)).toEqual(['a', 'a', 'b']);
    const desc = await client.notes.findMany({ orderBy: { name: 'desc' } });
    expect(desc[0].name).toBe('b');
    const page = await client.notes.findMany({
      orderBy: { name: 'asc' },
      cursor: { id: many[1].id },
      skip: 1,
      take: 1,
    });
    expect(page).toHaveLength(1);
    expect(
      await client.notes.findUnique({ where: { name: 'missing' } }),
    ).toBeNull();
    expect(await client.notes.findFirst()).toBeTruthy();
    expect(await client.notes.count({ where: { name: 'a' } })).toBe(2);
    expect(await client.notes.findMany()).toHaveLength(3);
  });

  it('refuses a partial unique clash and skips a row outside the predicate', async () => {
    const db = new TertiaryMemoryDb();
    const client = db.prisma() as unknown as {
      tertiary_policy_versions: {
        create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
      };
    };
    const base = {
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      policy_kind: 'admission',
      version_no: 1,
      intent_id: 'intent-1',
      status: 'draft',
    };
    await client.tertiary_policy_versions.create({ data: base });
    await client.tertiary_policy_versions.create({
      data: {
        ...base,
        intent_id: 'intent-2',
        version_no: 2,
        status: 'published',
      },
    });
    await expect(
      client.tertiary_policy_versions.create({
        data: { ...base, intent_id: 'intent-3', status: 'published' },
      }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('creates many rows and rolls an increment back when the transaction fails', async () => {
    const db = new TertiaryMemoryDb();
    const prisma = db.prisma() as unknown as {
      $transaction: (cb: (tx: unknown) => Promise<unknown>) => Promise<unknown>;
      counters: { findMany: () => Promise<Array<{ n: number }>> };
    };
    await prisma
      .$transaction(async (tx) => {
        const client = tx as {
          counters: {
            createMany: (args: {
              data: object[];
            }) => Promise<{ count: number }>;
            updateMany: (args: object) => Promise<{ count: number }>;
            update: (args: object) => Promise<unknown>;
          };
        };
        const created = await client.counters.createMany({
          data: [{ n: 1 }, { n: 2 }],
        });
        expect(created.count).toBe(2);
        await client.counters.updateMany({ data: { n: { increment: 3 } } });
        await expect(
          client.counters.update({ where: { n: 99 } }),
        ).rejects.toThrow('Record to update not found');
        throw new Error('rollback');
      })
      .catch((error: Error) => expect(error.message).toBe('rollback'));
    const left = await prisma.counters.findMany();
    expect(left).toEqual([]);
  });

  it('keeps an increment from a committed transaction and records audit calls', async () => {
    const db = new TertiaryMemoryDb();
    const prisma = db.prisma() as unknown as {
      $transaction: (cb: (tx: unknown) => Promise<unknown>) => Promise<unknown>;
      counters: { findFirst: () => Promise<{ n: number } | null> };
    };
    await prisma.$transaction(async (tx) => {
      const client = tx as {
        counters: {
          create: (args: { data: object }) => Promise<{ n: number }>;
          updateMany: (args: object) => Promise<unknown>;
        };
      };
      await client.counters.create({ data: { n: 4 } });
      await client.counters.updateMany({ data: { n: { increment: 1 } } });
    });
    expect((await prisma.counters.findFirst())?.n).toBe(5);
    await db.audit().logAwait({ action: 'read' }, { tx: true });
    expect(db.auditCalls).toEqual([
      { params: { action: 'read' }, opts: { tx: true } },
    ]);
  });
});
