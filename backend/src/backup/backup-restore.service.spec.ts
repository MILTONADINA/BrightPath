import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BackupRestoreService } from './backup-restore.service';
import { PrismaService } from '../prisma/prisma.service';
import { BackupExportResult } from './backup.service';
import {
  CASCADE_DESCENDANTS,
  CLEAR_DIRECTIVE_KEY,
} from './backup-restore-guard.helper';

const RESTORABLE = ['departments', 'academic_years', 'terms', 'subjects'];

type Mocked = Record<string, any>;

/**
 * Full mock: `count` for every cascading child (so the guard is really
 * exercised) plus deleteMany/createMany for the restorable tables.
 */
function makePrisma(counts: Record<string, number> = {}): Mocked {
  const prisma: Mocked = {};
  const all = new Set<string>(RESTORABLE);
  for (const children of Object.values(CASCADE_DESCENDANTS)) {
    for (const c of children) all.add(c);
  }
  for (const table of all) {
    prisma[table] = {
      count: jest.fn().mockResolvedValue(counts[table] ?? 0),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
  }
  // FK guard lookups (departments.school_id / organization_id / head, terms.ay)
  prisma.schools = { findMany: jest.fn().mockResolvedValue([]) };
  prisma.organizations = { findMany: jest.fn().mockResolvedValue([]) };
  prisma.staff = { findMany: jest.fn().mockResolvedValue([]) };
  // Raw SQL: parent row locks (FOR UPDATE) + counts for the cascade
  // descendants Prisma does not model (discussion_forums / forum_posts).
  prisma.$queryRaw = jest.fn((q: any) => {
    const text = [
      Array.isArray(q?.strings) ? q.strings.join(' ') : '',
      typeof q?.sql === 'string' ? q.sql : '',
      typeof q?.text === 'string' ? q.text : '',
    ].join(' ');
    if (/FOR UPDATE/.test(text)) return Promise.resolve([]);
    const table = /FROM\s+public\.(\w+)/.exec(text)?.[1] ?? '';
    return Promise.resolve([{ count: BigInt(counts[table] ?? 0) }]);
  });
  prisma.$transaction = jest.fn((fn: any) => fn(prisma));
  return prisma;
}

async function build(prisma: Mocked): Promise<BackupRestoreService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      BackupRestoreService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return module.get(BackupRestoreService);
}

const envelope = (tables: Record<string, unknown[]>): BackupExportResult =>
  ({
    exportedAt: new Date().toISOString(),
    tenantId: 't1',
    tables,
    metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
  }) as unknown as BackupExportResult;

describe('BackupRestoreService — destructive-restore guards', () => {
  it('rejects an explicitly incomplete export before any destructive work', async () => {
    const prisma = makePrisma();
    const service = await build(prisma);
    const incomplete = {
      ...envelope({ subjects: [{ id: 's-1', name: 'Math' }] }),
      metadata: {
        version: '1.0.0',
        tableCount: 1,
        totalRecords: 1,
        complete: false,
      },
    } as BackupExportResult;

    await expect(service.restoreData('t1', incomplete)).rejects.toThrow(
      /incomplete and cannot be restored/,
    );
    expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
  });

  // ── (A) cascade guard must count EVERY cascading child, not just 4 ──
  describe('cascade-wipe guard', () => {
    it.each([
      ['timetables', { academic_years: [{ id: 'ay-1', name: '2026' }] }],
      ['class_subjects', { subjects: [{ id: 's-1', name: 'Math' }] }],
      ['lms_assignments', { subjects: [{ id: 's-1', name: 'Math' }] }],
      ['course_materials', { subjects: [{ id: 's-1', name: 'Math' }] }],
      ['exam_seating', { terms: [{ id: 'tm-1', name: 'Term 1' }] }],
      ['invoice_items', { terms: [{ id: 'tm-1', name: 'Term 1' }] }],
      ['timetable_entries', { subjects: [{ id: 's-1', name: 'Math' }] }],
      ['semesters', { academic_years: [{ id: 'ay-1', name: '2026' }] }],
    ])(
      'aborts (nothing deleted) when %s would be cascade-wiped',
      async (table, tables) => {
        // NOTE: grades/invoices/student_enrollments/fee_structures are all 0 —
        // the OLD guard counted only those four and would have proceeded.
        const prisma = makePrisma({ [table]: 3 });
        const service = await build(prisma);

        await expect(
          service.restoreData('t1', envelope(tables as any)),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.restoreData('t1', envelope(tables as any)),
        ).rejects.toThrow(new RegExp(`3 ${table}`));

        for (const t of RESTORABLE) {
          expect(prisma[t].deleteMany).not.toHaveBeenCalled();
          expect(prisma[t].createMany).not.toHaveBeenCalled();
        }
      },
    );

    // departments children cascade in the LIVE database
    // (baseline.sql:11508/12009/13044); schema.prisma's Restrict comes from the
    // UNAPPLIED 20260817011500. So a departments restore with existing HOD
    // assignments or staff memberships must ABORT — an earlier version of this
    // test asserted it should proceed, which would have cascade-erased them.
    it('aborts a departments restore that would cascade-erase HOD/staff rows', async () => {
      const prisma = makePrisma({ hod_assignments: 3, staff_departments: 7 });
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          envelope({ departments: [{ id: 'd-1', name: 'Sci' }] }),
        ),
      ).rejects.toThrow(BadRequestException);

      for (const t of RESTORABLE) {
        expect(prisma[t].deleteMany).not.toHaveBeenCalled();
      }
    });

    it('does NOT over-block: a departments-only restore is allowed while grades exist', async () => {
      // grades do NOT cascade from departments — blocking here would be a
      // false positive on a supported restore.
      const prisma = makePrisma({ grades: 500, invoices: 12 });
      const service = await build(prisma);

      const res = await service.restoreData(
        't1',
        envelope({ departments: [{ id: 'd-1', name: 'Sci' }] }),
      );

      expect(res.success).toBe(true);
      expect(res.restoredTables).toEqual(['departments']);
      expect(prisma.departments.deleteMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
    });

    it('does not count a cascading child the same restore re-creates', async () => {
      // terms cascade from academic_years, but this backup re-creates them.
      const prisma = makePrisma({ terms: 9 });
      const service = await build(prisma);

      const res = await service.restoreData(
        't1',
        envelope({
          academic_years: [{ id: 'ay-1', name: '2026' }],
          terms: [{ id: 'tm-1', name: 'Term 1' }],
        }),
      );
      expect(res.success).toBe(true);
      expect(res.restoredTables).toEqual(['academic_years', 'terms']);
    });

    it('DOES count a cascading child the restore drops on the floor', async () => {
      // Same live terms, but this backup does not re-create them → real loss.
      const prisma = makePrisma({ terms: 9 });
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          envelope({ academic_years: [{ id: 'ay-1', name: '2026' }] }),
        ),
      ).rejects.toThrow(/9 terms/);
    });

    // ── F0649: the count and the delete must share one transaction ──
    it('R-F0649: counts a child committed after the request started, inside the transaction', async () => {
      const prisma = makePrisma();
      // A concurrent POST /timetables/entries commits the instant the restore
      // transaction opens. Pre-fix the guard had already counted 0 OUTSIDE the
      // transaction, so the restore proceeded and the cascade erased the row
      // while both requests reported success.
      let committedByOtherRequest = 0;
      prisma.$transaction = jest.fn((fn: any) => {
        committedByOtherRequest = 1;
        return fn(prisma);
      });
      prisma.timetable_entries.count = jest.fn(() =>
        Promise.resolve(committedByOtherRequest),
      );
      const service = await build(prisma);

      await expect(
        service.restoreData('t1', envelope({ subjects: [{ id: 's-1' }] })),
      ).rejects.toThrow(/1 timetable_entries/);
      expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
      expect(prisma.subjects.createMany).not.toHaveBeenCalled();
    });

    it('R-F0649: locks the target parents FOR UPDATE before counting anything', async () => {
      const prisma = makePrisma();
      const order: string[] = [];
      const rawImpl = prisma.$queryRaw;
      prisma.$queryRaw = jest.fn((q: any) => {
        const text = Array.isArray(q?.strings) ? q.strings.join(' ') : '';
        order.push(/FOR UPDATE/.test(text) ? 'lock' : 'raw-count');
        return rawImpl(q);
      });
      prisma.class_subjects.count = jest.fn(() => {
        order.push('count');
        return Promise.resolve(0);
      });
      prisma.subjects.deleteMany = jest.fn(() => {
        order.push('delete');
        return Promise.resolve({ count: 0 });
      });
      const service = await build(prisma);

      await service.restoreData('t1', envelope({ subjects: [{ id: 's-1' }] }));

      expect(order.length).toBeGreaterThan(2);
      expect(order[0]).toBe('lock');
      expect(order.indexOf('count')).toBeGreaterThan(order.indexOf('lock'));
      expect(order.indexOf('delete')).toBeGreaterThan(order.indexOf('count'));
    });

    it('R-F0646: aborts when live discussion forums would be cascade-erased', async () => {
      // discussion_forums is not a Prisma model, so it is counted through raw
      // SQL. Pre-fix it was not even in the exposure list.
      const prisma = makePrisma({ discussion_forums: 2 });
      const service = await build(prisma);

      await expect(
        service.restoreData('t1', envelope({ subjects: [{ id: 's-1' }] })),
      ).rejects.toThrow(/2 discussion_forums/);
      expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('scopes every guard count by tenant_id', async () => {
      // Uses a parent that still CASCADES: an unscoped count would see another
      // tenant's rows and either block a valid restore or, worse, be tuned
      // away and let a real cascade through.
      const prisma = makePrisma();
      const service = await build(prisma);
      await service.restoreData(
        't1',
        envelope({ subjects: [{ id: 's-1', name: 'Math' }] }),
      );
      expect(prisma.class_subjects.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
    });
  });

  // ── (B) an empty array must NOT wipe the table ──
  describe('empty-array payload', () => {
    it('does not delete anything when a table is present but empty', async () => {
      const prisma = makePrisma();
      const service = await build(prisma);

      const res = await service.restoreData(
        't1',
        envelope({ subjects: [], academic_years: [], departments: [] }),
      );

      expect(res.success).toBe(true);
      expect(res.restoredTables).toEqual([]);
      expect(res.clearedTables).toEqual([]);
      expect(res.totalRecords).toBe(0);
      for (const t of RESTORABLE) {
        expect(prisma[t].deleteMany).not.toHaveBeenCalled();
      }
      // No guard counts either — nothing is being deleted.
      expect(prisma.grades.count).not.toHaveBeenCalled();
    });

    it('restores the non-empty tables and leaves the empty ones untouched', async () => {
      const prisma = makePrisma();
      const service = await build(prisma);

      const res = await service.restoreData(
        't1',
        envelope({ subjects: [], departments: [{ id: 'd-1', name: 'Sci' }] }),
      );

      expect(res.restoredTables).toEqual(['departments']);
      expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
      expect(prisma.departments.deleteMany).toHaveBeenCalled();
    });

    it('still supports an INTENTIONAL clear via the explicit directive', async () => {
      const prisma = makePrisma();
      const service = await build(prisma);

      const res = await service.restoreData(
        't1',
        envelope({
          subjects: [],
          [CLEAR_DIRECTIVE_KEY]: [{ table: 'subjects' }],
        }),
      );

      expect(res.clearedTables).toEqual(['subjects']);
      expect(res.restoredTables).toEqual([]);
      expect(prisma.subjects.deleteMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
      expect(prisma.subjects.createMany).not.toHaveBeenCalled();
    });

    it('an intentional clear is still cascade-guarded', async () => {
      const prisma = makePrisma({ grades: 2 });
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          envelope({ [CLEAR_DIRECTIVE_KEY]: [{ table: 'subjects' }] }),
        ),
      ).rejects.toThrow(/2 grades/);
      expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects an ambiguous clear+rows payload for the same table', async () => {
      const prisma = makePrisma();
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          envelope({
            subjects: [{ id: 's-1', name: 'Math' }],
            [CLEAR_DIRECTIVE_KEY]: [{ table: 'subjects' }],
          }),
        ),
      ).rejects.toThrow(/ambiguous restore/);
      expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('does not treat the clear directive as an unrestorable table', async () => {
      const prisma = makePrisma();
      const service = await build(prisma);
      await expect(
        service.restoreData(
          't1',
          envelope({ [CLEAR_DIRECTIVE_KEY]: [{ table: 'terms' }] }),
        ),
      ).resolves.toMatchObject({ clearedTables: ['terms'] });
    });
  });

  // INV-TENANCY-001: naming the caller's tenant only passes the cross-check.
  // Every delete and every row must still carry the caller's tenant.
  describe('tenant scoping of the restore writes', () => {
    type Row = Record<string, unknown>;

    /** Tables that behave like the database: an absent filter matches all. */
    function seeded() {
      const prisma = makePrisma();
      const store: Record<string, Row[]> = {};
      for (const table of RESTORABLE) {
        store[table] = [
          { id: `own-${table}`, tenant_id: 't1' },
          { id: `foreign-${table}`, tenant_id: 'other' },
        ];
        prisma[table].deleteMany = jest.fn(({ where }: { where: Row }) => {
          store[table] = store[table].filter(
            (row) =>
              !Object.entries(where ?? {}).every(([k, v]) => row[k] === v),
          );
          return Promise.resolve({ count: 1 });
        });
        prisma[table].createMany = jest.fn(({ data }: { data: Row[] }) => {
          store[table].push(...data);
          return Promise.resolve({ count: data.length });
        });
      }
      return { prisma, store };
    }

    const noTenantId = (tables: Record<string, unknown[]>) => {
      const { exportedAt, metadata } = envelope(tables);
      return { exportedAt, metadata, tables } as BackupExportResult;
    };

    // INV-TENANCY-012: an envelope that names no tenant is refused outright.
    it('refuses an envelope with no tenantId field and changes no row', async () => {
      const { prisma, store } = seeded();
      const service = await build(prisma);
      const before = structuredClone(store);
      const tables = Object.fromEntries(
        RESTORABLE.map((t) => [t, [{ id: `new-${t}`, tenant_id: 'other' }]]),
      );

      await expect(
        service.restoreData('t1', noTenantId(tables)),
      ).rejects.toThrow(/Cross-tenant restore/);

      expect(prisma.$transaction).not.toHaveBeenCalled();
      for (const table of RESTORABLE) {
        expect(prisma[table].deleteMany).not.toHaveBeenCalled();
        expect(prisma[table].createMany).not.toHaveBeenCalled();
      }
      expect(store).toEqual(before);
    });

    it('refuses an unnamed envelope before looking up its parents', async () => {
      const { prisma, store } = seeded();
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          noTenantId({
            terms: [
              { id: 'new-term', academic_year_id: 'foreign-academic_years' },
            ],
          }),
        ),
      ).rejects.toThrow(/Cross-tenant restore/);
      expect(prisma.academic_years.findMany).not.toHaveBeenCalled();
      expect(prisma.terms.deleteMany).not.toHaveBeenCalled();
      expect(prisma.terms.createMany).not.toHaveBeenCalled();
      expect(store.terms).toHaveLength(2);
    });

    it('writes only the caller tenant and leaves every foreign row in place', async () => {
      const { prisma, store } = seeded();
      const service = await build(prisma);
      const tables = Object.fromEntries(
        RESTORABLE.map((t) => [t, [{ id: `new-${t}`, tenant_id: 'other' }]]),
      );

      await expect(
        service.restoreData('t1', envelope(tables)),
      ).resolves.toMatchObject({ success: true, totalRecords: 4 });

      for (const table of RESTORABLE) {
        expect(prisma[table].deleteMany.mock.calls).toEqual([
          [{ where: { tenant_id: 't1' } }],
        ]);
        expect(store[table]).toEqual([
          { id: `foreign-${table}`, tenant_id: 'other' },
          { id: `new-${table}`, tenant_id: 't1' },
        ]);
      }
    });

    it('refuses a row that points at another tenant parent and writes nothing', async () => {
      const { prisma, store } = seeded();
      // The only academic year with this id belongs to another tenant.
      prisma.academic_years.findMany = jest.fn(
        ({ where }: { where: { tenant_id?: string } }) =>
          Promise.resolve(
            where.tenant_id === 't1' ? [] : [{ id: 'foreign-academic_years' }],
          ),
      );
      const service = await build(prisma);

      await expect(
        service.restoreData(
          't1',
          envelope({
            terms: [
              { id: 'new-term', academic_year_id: 'foreign-academic_years' },
            ],
          }),
        ),
      ).rejects.toThrow(
        'Restore rejected: a referenced academic_years record does not belong to your tenant',
      );
      expect(prisma.terms.deleteMany).not.toHaveBeenCalled();
      expect(prisma.terms.createMany).not.toHaveBeenCalled();
      expect(store.terms).toHaveLength(2);
    });
  });

  // ── envelope validation (unchanged contract) ──
  describe('envelope validation', () => {
    it('rejects a cross-tenant backup', async () => {
      const service = await build(makePrisma());
      await expect(
        service.restoreData('t1', {
          ...envelope({ subjects: [{ id: 's-1' }] }),
          tenantId: 'other',
        }),
      ).rejects.toThrow(/Cross-tenant restore/);
    });

    it('rejects a backup with a non-restorable table carrying rows', async () => {
      const service = await build(makePrisma());
      await expect(
        service.restoreData('t1', envelope({ students: [{ id: 's' }] })),
      ).rejects.toThrow(/students/);
    });

    it('rejects a missing version', async () => {
      const service = await build(makePrisma());
      await expect(
        service.restoreData('t1', {
          exportedAt: new Date().toISOString(),
          tenantId: 't1',
          tables: {},
          metadata: { tableCount: 0, totalRecords: 0 },
        } as unknown as BackupExportResult),
      ).rejects.toThrow(/missing version/);
    });

    it('rejects a missing tables map', async () => {
      const service = await build(makePrisma());
      await expect(
        service.restoreData('t1', {
          exportedAt: new Date().toISOString(),
          tenantId: 't1',
          metadata: { version: '1.0.0', tableCount: 0, totalRecords: 0 },
        } as unknown as BackupExportResult),
      ).rejects.toThrow(/missing metadata or tables/);
    });
  });
});

// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D3 domain anchor.
import { reconcileAfterRestore as f81Reconcile } from './backup-effect-reconciliation.helper';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS domain', () => {
  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', async () => {
    const sent: string[] = [];
    const out = await f81Reconcile(
      'tenant-1',
      new Date('2026-11-10T08:00:00Z'),
      [
        {
          operationId: 'finance.collect',
          idempotencyKey: 'k-1',
          committedAt: new Date('2026-11-10T09:00:00Z'),
          localState: 'INDETERMINATE',
        },
        {
          operationId: 'finance.collect',
          idempotencyKey: 'k-0',
          committedAt: new Date('2026-11-10T07:00:00Z'),
          localState: 'COMMITTED',
        },
      ],
      {
        findByIdempotencyKeys: async (_t, keys) => {
          sent.push(...keys);
          return [
            {
              idempotencyKey: 'k-1',
              providerReference: 'p-1',
              status: 'SUCCEEDED',
            },
          ];
        },
      },
    );
    expect(sent).toEqual(['k-1']);
    expect(out.results).toEqual([
      expect.objectContaining({
        idempotencyKey: 'k-1',
        state: 'RECONCILED',
        action: 'MATCHED',
        reissue: false,
      }),
    ]);
    expect(out.reissued).toBe(0);
  });
});
