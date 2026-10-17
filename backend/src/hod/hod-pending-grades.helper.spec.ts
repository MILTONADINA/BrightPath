import { PrismaService } from '../prisma/prisma.service';
import {
  findPendingGradesPage,
  pendingGradesTake,
  PENDING_GRADES_PAGE_SIZE,
} from './hod-pending-grades.helper';

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
// Tagged so a row surfacing from any other source cannot pass for the queue head.
const OLDEST = 'OLDEST-PENDING-G0001';

interface Row {
  id: string;
  tenant_id: string;
  created_at: Date;
  verified_at: Date | null;
}

/**
 * Minimal in-memory `grades.findMany` honouring where/orderBy/take/cursor, so the
 * queue behaviour under a hard cap is exercised for real rather than asserted on
 * the query object.
 */
function fakePrisma(rows: Row[]) {
  const prisma = {
    grades: {
      findMany: jest.fn(async (args: Record<string, any>) => {
        const where = args.where ?? {};
        let list = rows.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            (where.verified_at !== null || r.verified_at === null),
        );
        const first = Array.isArray(args.orderBy)
          ? args.orderBy[0]
          : args.orderBy;
        const direction: 'asc' | 'desc' = first?.created_at ?? 'asc';
        list = [...list].sort((a, b) => {
          const byTime = a.created_at.getTime() - b.created_at.getTime();
          const cmp = byTime !== 0 ? byTime : a.id.localeCompare(b.id);
          return direction === 'asc' ? cmp : -cmp;
        });
        if (args.cursor?.id) {
          const at = list.findIndex((r) => r.id === args.cursor.id);
          list = at === -1 ? [] : list.slice(at + (args.skip ?? 0));
        }
        return list.slice(0, args.take);
      }),
    },
  };
  return prisma as unknown as PrismaService;
}

function makeRows(count: number, tenant = TENANT, offset = 0): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id:
      offset + i === 0 && tenant === TENANT
        ? OLDEST
        : `g-${String(offset + i).padStart(5, '0')}`,
    tenant_id: tenant,
    created_at: new Date(1_700_000_000_000 + (offset + i) * 1000),
    verified_at: null,
  }));
}

const PENDING_WHERE = {
  deleted_at: null,
  tenant_id: TENANT,
  verified_at: null,
};

describe('findPendingGradesPage (F0870)', () => {
  it('drains the queue oldest-first so a backlogged grade cannot be starved', async () => {
    // 150 already pending, and 100 more arrive every round — the exact shape in
    // which a newest-first capped read hides the overdue head forever.
    const rows = makeRows(150);
    const prisma = fakePrisma(rows);
    let nextId = 150;

    for (let round = 0; round < 5; round += 1) {
      const page = await findPendingGradesPage(prisma, PENDING_WHERE);
      expect(page.length).toBeGreaterThan(0);
      for (const row of page as unknown as Row[]) {
        rows.find((r) => r.id === row.id)!.verified_at = new Date();
      }
      rows.push(...makeRows(100, TENANT, nextId));
      nextId += 100;
    }

    const head = rows.find((r) => r.id === OLDEST)!;
    expect(head.verified_at).not.toBeNull();
  });

  it('reaches every pending row past the cap by paging on the cursor', async () => {
    const rows = makeRows(250);
    const prisma = fakePrisma(rows);

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 10; guard += 1) {
      const page = (await findPendingGradesPage(prisma, PENDING_WHERE, {
        cursor,
      })) as unknown as Row[];
      if (page.length === 0) break;
      seen.push(...page.map((r) => r.id));
      cursor = page[page.length - 1].id;
    }

    expect(seen).toHaveLength(250);
    expect(new Set(seen).size).toBe(250);
    expect(seen[0]).toBe(OLDEST);
  });

  it('never returns more than the page cap in one read', async () => {
    const prisma = fakePrisma(makeRows(250));

    const page = await findPendingGradesPage(prisma, PENDING_WHERE, {
      limit: 250,
    });

    expect(page).toHaveLength(PENDING_GRADES_PAGE_SIZE);
  });

  it('returns an empty array for a genuinely empty queue', async () => {
    const prisma = fakePrisma([]);

    await expect(findPendingGradesPage(prisma, PENDING_WHERE)).resolves.toEqual(
      [],
    );
  });

  it('keeps the caller tenant scope — a cursor cannot widen it', async () => {
    const rows = [...makeRows(5), ...makeRows(5, OTHER_TENANT, 1000)];
    const prisma = fakePrisma(rows);

    const page = (await findPendingGradesPage(
      prisma,
      PENDING_WHERE,
    )) as unknown as Row[];

    expect(page).toHaveLength(5);
    expect(page.every((r) => r.tenant_id === TENANT)).toBe(true);
  });

  it('clamps the requested limit into 1..cap', () => {
    expect(pendingGradesTake()).toBe(PENDING_GRADES_PAGE_SIZE);
    expect(pendingGradesTake({ limit: 25 })).toBe(25);
    expect(pendingGradesTake({ limit: 0 })).toBe(1);
    expect(pendingGradesTake({ limit: -5 })).toBe(1);
    expect(pendingGradesTake({ limit: 10_000 })).toBe(PENDING_GRADES_PAGE_SIZE);
    expect(pendingGradesTake({ limit: Number.NaN })).toBe(
      PENDING_GRADES_PAGE_SIZE,
    );
  });
});
