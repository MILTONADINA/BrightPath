import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ParentsProfileService } from './parents-profile.service';

/**
 * INV-TENANCY-001: a parent's channel toggles are read and written only inside
 * the caller's tenant. The backend bypasses RLS, so the predicate must be in
 * the query: a row the same identity holds in another tenant is invisible and
 * is never overwritten.
 */
type Row = {
  id: string;
  user_id: string;
  tenant_id: string | null;
  push_enabled: boolean | null;
};

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') {
      return (value as Record<string, unknown>[]).some((b) => matches(row, b));
    }
    return (row as Record<string, unknown>)[key] === value;
  });
}

function fakePrisma(rows: Row[]) {
  const prefs = {
    findFirst: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      structuredClone(rows.find((row) => matches(row, where)) ?? null),
    ),
    upsert: jest.fn(
      async ({
        where,
        update,
      }: {
        where: Record<string, unknown>;
        update: Partial<Row>;
      }) => {
        const row = rows.find((r) => matches(r, where));
        if (row) Object.assign(row, update);
        return row;
      },
    ),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return { count: hit.length };
      },
    ),
    update: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        const row = rows.find((r) => matches(r, where));
        if (!row) throw new Error('record not found');
        return Object.assign(row, data);
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      if (rows.some((row) => row.user_id === data.user_id)) {
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      const row = { ...data, id: `np-${rows.length + 1}` };
      rows.push(row);
      return row;
    }),
  };
  const prisma = {
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'parent-1' }) },
    notification_preferences: prefs,
    $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
      work(prisma),
    ),
  };
  return prisma;
}

describe('ParentsProfileService notification preferences tenancy', () => {
  const foreign = (): Row => ({
    id: 'np-foreign',
    user_id: 'parent-1',
    tenant_id: 'tenant-B',
    push_enabled: true,
  });

  it("never returns the same identity's preferences from another tenant", async () => {
    const prisma = fakePrisma([foreign()]);
    const service = new ParentsProfileService(prisma as never);
    await expect(
      service.getNotificationPreferences('tenant-A', 'parent-1'),
    ).resolves.toBeNull();
  });

  it("refuses to overwrite another tenant's row and leaves it unchanged", async () => {
    const rows = [foreign()];
    const service = new ParentsProfileService(fakePrisma(rows) as never);
    await expect(
      service.updateNotificationPreferences('tenant-A', 'parent-1', {
        push_enabled: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(rows).toEqual([foreign()]);
  });

  it('claims a legacy tenant-less row for the caller tenant, then updates it', async () => {
    const rows: Row[] = [
      {
        id: 'np-legacy',
        user_id: 'parent-1',
        tenant_id: null,
        push_enabled: true,
      },
    ];
    const service = new ParentsProfileService(fakePrisma(rows) as never);
    await service.updateNotificationPreferences('tenant-A', 'parent-1', {
      push_enabled: false,
    });
    expect(rows).toEqual([
      {
        id: 'np-legacy',
        user_id: 'parent-1',
        tenant_id: 'tenant-A',
        push_enabled: false,
      },
    ]);
  });

  it('creates a first row bound to the caller tenant', async () => {
    const rows: Row[] = [];
    const service = new ParentsProfileService(fakePrisma(rows) as never);
    await service.updateNotificationPreferences('tenant-A', 'parent-1', {
      push_enabled: false,
    });
    expect(rows).toEqual([
      expect.objectContaining({
        user_id: 'parent-1',
        tenant_id: 'tenant-A',
        push_enabled: false,
      }),
    ]);
  });
});
