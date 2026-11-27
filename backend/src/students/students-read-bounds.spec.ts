import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { StudentRecordPageQueryDto } from './dto/student-record-page-query.dto';
import {
  getStudentAchievements,
  getStudentCertificates,
} from './students-profile-records.helper';
import { StudentsProfileService } from './students-profile.service';
import { StudentsTranscriptService } from './students-transcript.service';

/**
 * INV-TRUTH-004 / INV-TRUTH-022: a capped student record list must say it is
 * capped. Each list returns one bounded page in `{ data, meta }`; paging with
 * `meta.nextCursor` until `meta.hasMore` is false must return every row once.
 * The fake honours `take`, `skip`, `cursor` and the newest-first order, so the
 * paging contract is exercised rather than a single slice.
 */

type Row = { id: string; [key: string]: unknown };

/** Newest first by `key`, then by `id` descending: the production order. */
function pagedFake(rows: Row[], key: string) {
  const sorted = [...rows].sort((a, b) => {
    const diff = (b[key] as Date).getTime() - (a[key] as Date).getTime();
    if (diff !== 0) return diff;
    return a.id > b.id ? -1 : 1;
  });
  return {
    findMany: jest.fn(
      async (args: {
        take?: number;
        skip?: number;
        cursor?: { id: string };
      }) => {
        const start = args.cursor
          ? sorted.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
          : 0;
        const end = args.take === undefined ? undefined : start + args.take;
        return sorted.slice(start, end);
      },
    ),
    count: jest.fn(async () => rows.length),
  };
}

/** Walks every page with the cursor the envelope hands back. */
async function collectAllPages(
  read: (cursor?: string) => Promise<{
    data: Row[];
    meta: { hasMore: boolean; nextCursor: string | null; total: number };
  }>,
): Promise<{ ids: string[]; firstPage: number; total: number }> {
  const ids: string[] = [];
  let cursor: string | undefined;
  let firstPage = -1;
  let total = -1;
  for (;;) {
    const page = await read(cursor);
    if (firstPage < 0) {
      firstPage = page.data.length;
      total = page.meta.total;
    }
    ids.push(...page.data.map((r) => r.id));
    if (!page.meta.hasMore) break;
    cursor = page.meta.nextCursor ?? undefined;
  }
  return { ids, firstPage, total };
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';

describe('student record reads are bounded pages (INV-TRUTH-004 / INV-TRUTH-022)', () => {
  it('transcript history of 501 grades is paged, reports hasMore, and pages to all 501', async () => {
    const grades: Row[] = Array.from({ length: 501 }, (_, i) => ({
      id: `g-${String(i).padStart(3, '0')}`,
      created_at: new Date(2026, 0, 1, 0, 0, i),
    }));
    const gradesFake = pagedFake(grades, 'created_at');
    const prisma = {
      profiles: {
        findUnique: jest.fn(async () => ({ tenant_id: T })),
      },
      students: {
        findFirst: jest.fn(async () => ({ id: 'stu-a' })),
      },
      grades: gradesFake,
    };
    const svc = new StudentsTranscriptService(prisma as never as PrismaService);
    const scope = { tenantWide: true, organizationIds: [] };

    const first = await svc.getHistory('stu-a', 'admin-a', scope);
    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({ total: 501, limit: 100, hasMore: true });
    expect(first.meta.nextCursor).toBe(first.data.at(-1)?.id);

    const all = await collectAllPages((cursor) =>
      svc.getHistory('stu-a', 'admin-a', scope, cursor ? { cursor } : {}),
    );
    expect(all.ids).toHaveLength(501);
    expect(new Set(all.ids).size).toBe(501);
    expect(gradesFake.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ student_id: 'stu-a', tenant_id: T }),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 101,
      }),
    );
  });

  it('student certificates of 101 rows are paged, report hasMore, and page to all 101', async () => {
    const certs: Row[] = Array.from({ length: 101 }, (_, i) => ({
      id: `c-${String(i).padStart(3, '0')}`,
      issued_date: new Date(2026, 0, 1 + i),
    }));
    const prisma = {
      student_certificates: pagedFake(certs, 'issued_date'),
    };
    const first = await getStudentCertificates(
      prisma as never as PrismaService,
      'stu-a',
      T,
    );
    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({ total: 101, hasMore: true });

    const all = await collectAllPages((cursor) =>
      getStudentCertificates(prisma as never as PrismaService, 'stu-a', T, {
        cursor,
      }),
    );
    expect(all.ids).toHaveLength(101);
    expect(new Set(all.ids).size).toBe(101);
  });

  it('student achievements of 101 rows are paged the same way', async () => {
    const rows: Row[] = Array.from({ length: 101 }, (_, i) => ({
      id: `a-${String(i).padStart(3, '0')}`,
      achievement_date: new Date(2026, 0, 1 + i),
    }));
    const prisma = {
      student_achievements: pagedFake(rows, 'achievement_date'),
    };
    const all = await collectAllPages((cursor) =>
      getStudentAchievements(prisma as never as PrismaService, 'stu-a', T, {
        cursor,
      }),
    );
    expect(all.firstPage).toBe(100);
    expect(all.total).toBe(101);
    expect(all.ids).toHaveLength(101);
  });

  it('a page limit above 100 or a malformed cursor is refused by validation', () => {
    const tooBig = validateSync(
      plainToInstance(StudentRecordPageQueryDto, { limit: '101' }),
    );
    const badCursor = validateSync(
      plainToInstance(StudentRecordPageQueryDto, { cursor: 'not-a-uuid' }),
    );
    const ok = validateSync(
      plainToInstance(StudentRecordPageQueryDto, {
        limit: '100',
        cursor: '6f1c1e0a-2b3c-4d5e-8f70-123456789abc',
      }),
    );
    expect(tooBig.length).toBeGreaterThan(0);
    expect(badCursor.length).toBeGreaterThan(0);
    expect(ok).toHaveLength(0);
  });

  it('by-profile read is an explicit allowlist: no legacy students.notes (INV-TENANCY-013)', async () => {
    const row = {
      id: 'stu-a',
      profile_id: 'prof-a',
      tenant_id: T,
      organization_id: SCHOOL_A,
      deleted_at: null,
      first_name: 'Asha',
      notes: 'legacy free-text note',
    };
    const findFirst = jest.fn(
      async (args: { select?: Record<string, unknown> }) => {
        // A real select returns only the requested columns; an include
        // returns every scalar, which is how the legacy note leaked.
        if (!args.select) return row;
        return Object.fromEntries(
          Object.entries(args.select)
            .filter(([, want]) => want === true)
            .map(([key]) => [key, (row as Record<string, unknown>)[key]]),
        );
      },
    );
    const svc = new StudentsProfileService({
      students: { findFirst },
    } as never as PrismaService);

    const result = (await svc.getByProfile('prof-a', T)) as Record<
      string,
      unknown
    > | null;

    expect(result).not.toBeNull();
    expect(result).not.toHaveProperty('notes');
    const args = findFirst.mock.calls[0]?.[0] as {
      select?: Record<string, unknown>;
      include?: unknown;
    };
    expect(args.select).toBeDefined();
    expect(args.select).not.toHaveProperty('notes');
    expect(args.include).toBeUndefined();
  });
});
