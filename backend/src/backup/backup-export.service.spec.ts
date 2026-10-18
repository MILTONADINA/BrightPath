import { Test, TestingModule } from '@nestjs/testing';
import { BackupExportService } from './backup-export.service';
import { PrismaService } from '../prisma/prisma.service';
import { PayloadTooLargeException } from '@nestjs/common';

// Builds an in-memory KEYSET-paginating findMany over a fixed row array, so a
// test can prove the export reads EVERY row (not a truncated first page). R76:
// production now uses `where: { id: { gt: cursor } }` (deletion-immune) instead
// of Prisma `cursor`/`skip`. Rows are { id } objects ordered id-ascending.
function pagedFindMany(rows: Array<{ id: string }>) {
  return jest.fn(
    async (args: { take: number; where?: { id?: { gt?: string } } }) => {
      const gt = args.where?.id?.gt;
      const start = gt
        ? rows.findIndex((r) => r.id > gt) === -1
          ? rows.length
          : rows.findIndex((r) => r.id > gt)
        : 0;
      return rows.slice(start, start + args.take);
    },
  );
}

const EMPTY_TABLES = [
  'staff',
  'departments',
  'class_sections',
  'subjects',
  'grades',
  'assessments',
  'invoices',
  'payments',
  'attendance',
  'timetables',
  'timetable_entries',
  'terms',
  'academic_years',
];

/** A prisma mock whose tables all paginate; students seeded by the caller. */
function makePrisma(studentRows: Array<{ id: string }>) {
  const prisma: Record<string, any> = {
    students: { findMany: pagedFindMany(studentRows) },
  };
  for (const t of EMPTY_TABLES) {
    prisma[t] = { findMany: pagedFindMany([]) };
  }
  prisma.$transaction = jest.fn(async (callback: (tx: unknown) => unknown) =>
    callback(prisma),
  );
  return prisma;
}

// Test subclass: shrink the page size and cap so the multi-page sweep and the
// ceiling branch are exercisable without millions of rows.
class TinyExportService extends BackupExportService {
  constructor(prisma: PrismaService, pageSize: number, maxRows: number) {
    super(prisma);
    this.pageSize = pageSize;
    this.maxRowsPerTable = maxRows;
  }
}

function rows(n: number, prefix = 's'): Array<{ id: string }> {
  // Zero-padded ids so findIndex-by-id is stable and ordering is well-defined.
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-${String(i).padStart(6, '0')}`,
  }));
}

describe('BackupExportService (R7-23 — no silent truncation)', () => {
  async function build(
    studentRows: Array<{ id: string }>,
    pageSize: number,
    maxRows: number,
  ) {
    const prisma = makePrisma(studentRows);
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    // Build the subclass manually (the module supplies the prisma mock).
    const svc = new TinyExportService(
      module.get(PrismaService),
      pageSize,
      maxRows,
    );
    return { svc, prisma };
  }

  afterEach(() => jest.clearAllMocks());

  it('cursor-paginates EVERY row across multiple pages (not just the first page)', async () => {
    // 2500 rows with a page size of 1000 → 3 reads (1000, 1000, 500).
    const studentRows = rows(2500);
    const { svc, prisma } = await build(studentRows, 1000, 1_000_000);

    const result = await svc.exportData('tenant-1');

    expect(result.tables.students).toHaveLength(2500);
    // Pre-fix regression: a single `take: 10000` would have read once. Here the
    // sweep pages until a short page is returned.
    expect(prisma.students.findMany).toHaveBeenCalledTimes(3);
    // R76: keyset advanced past the first full page (id > last id) on call 2.
    expect(prisma.students.findMany.mock.calls[1][0].where).toMatchObject({
      id: { gt: studentRows[999].id },
    });
    expect(result.metadata.complete).toBe(true);
    expect(result.metadata.totalRecords).toBe(2500);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
  });

  it('records a COMPLETE export and advances the last-backup stamp', async () => {
    const { svc } = await build(rows(10), 1000, 1_000_000);

    expect(svc.getLastBackup('tenant-1')).toBeUndefined();
    const result = await svc.exportData('tenant-1');

    expect(result.metadata.complete).toBe(true);
    expect(svc.getLastBackup('tenant-1')).toBeInstanceOf(Date);
  });

  it('fails with 413 before returning a partial export at the hard ceiling', async () => {
    // 5 rows but a cap of 3. Page size 2 crosses the cap on the second page.
    const { svc } = await build(rows(5), 2, 3);

    await expect(svc.exportData('tenant-1')).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
    expect(svc.getLastBackup('tenant-1')).toBeUndefined();
  });

  it('allows a table whose row count is exactly the hard ceiling', async () => {
    const { svc } = await build(rows(4), 2, 4);

    const result = await svc.exportData('tenant-1');

    expect(result.tables.students).toHaveLength(4);
    expect(result.metadata.complete).toBe(true);
  });

  it('scopes the grades read by deleted_at:null and tenant_id', async () => {
    const { svc, prisma } = await build(rows(1), 1000, 1_000_000);

    await svc.exportData('tenant-9');

    expect(prisma.grades.findMany.mock.calls[0][0].where).toEqual({
      deleted_at: null,
      tenant_id: 'tenant-9',
    });
    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-9',
    });
  });

  it('exports all 14 tables with the 1.0.0 metadata envelope', async () => {
    const { svc } = await build(rows(1), 1000, 1_000_000);

    const result = await svc.exportData('tenant-1');

    expect(Object.keys(result.tables)).toHaveLength(14);
    expect(result.metadata.version).toBe('1.0.0');
    expect(result.metadata.tableCount).toBe(14);
    expect(result.tenantId).toBe('tenant-1');
    expect(result.exportedAt).toBeDefined();
  });

  it('handles an exactly-page-aligned table (final short page is empty)', async () => {
    // 2000 rows, page size 1000 → reads 1000, 1000, then 0 (loop terminates on
    // the empty page since 0 < pageSize).
    const { svc, prisma } = await build(rows(2000), 1000, 1_000_000);

    const result = await svc.exportData('tenant-1');

    expect(result.tables.students).toHaveLength(2000);
    expect(result.metadata.complete).toBe(true);
    expect(prisma.students.findMany).toHaveBeenCalledTimes(3);
  });
});
