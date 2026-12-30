import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BackupService, BackupExportResult } from './backup.service';
import { BackupRestoreService } from './backup-restore.service';
import { BackupExportService } from './backup-export.service';
import { PrismaService } from '../prisma/prisma.service';
import { CASCADE_DESCENDANTS } from './backup-restore-guard.helper';

describe('BackupService', () => {
  let service: BackupService;

  const mockPrismaService = {
    students: {
      count: jest.fn().mockResolvedValue(10),
      findMany: jest.fn().mockResolvedValue([]),
    },
    staff: {
      count: jest.fn().mockResolvedValue(5),
      findMany: jest.fn().mockResolvedValue([]),
    },
    invoices: {
      // Default 0 so the restore data-loss guard passes; restore tests exercise
      // a config-only tenant. The abort path is covered by its own locking test.
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    grades: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    student_enrollments: {
      count: jest.fn().mockResolvedValue(0),
    },
    fee_structures: {
      count: jest.fn().mockResolvedValue(0),
    },
    attendance: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    payments: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    departments: {
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    class_sections: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    subjects: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    assessments: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    timetables: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    timetable_entries: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    terms: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    academic_years: {
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: jest.fn((fn) => fn(mockPrismaService)),
    // Parent row locks (FOR UPDATE) + tenant counts for the cascade
    // descendants Prisma does not model (discussion_forums / forum_posts).
    $queryRaw: jest.fn((q: unknown) => {
      const o = q as { strings?: string[] };
      const text = Array.isArray(o?.strings) ? o.strings.join(' ') : '';
      if (/FOR UPDATE/.test(text)) return Promise.resolve([]);
      return Promise.resolve([{ count: BigInt(0) }]);
    }),
  };

  // The real PrismaService exposes `count` on EVERY model. The cascade guard now
  // fails closed — "could not look" is not "no rows" — so this double has to be
  // as complete as the client it stands in for, or the restore aborts.
  for (const children of Object.values(CASCADE_DESCENDANTS)) {
    for (const table of children) {
      const model = (mockPrismaService as Record<string, any>)[table] ?? {};
      model.count = model.count ?? jest.fn().mockResolvedValue(0);
      (mockPrismaService as Record<string, any>)[table] = model;
    }
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BackupService,
        BackupRestoreService,
        BackupExportService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<BackupService>(BackupService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getStatus', () => {
    it('counts only the caller tenant rows in every table', async () => {
      await service.getStatus('tenant-1');

      for (const table of ['students', 'staff', 'invoices'] as const) {
        expect(mockPrismaService[table].count.mock.calls).toEqual([
          [{ where: { tenant_id: 'tenant-1' } }],
        ]);
      }
      expect(mockPrismaService.grades.count.mock.calls).toEqual([
        [{ where: { deleted_at: null, tenant_id: 'tenant-1' } }],
      ]);
    });

    it('should return backup status for a tenant', async () => {
      const result = await service.getStatus('tenant-1');

      expect(result.tenantId).toBe('tenant-1');
      expect(result.tablesIncluded).toBeDefined();
      expect(Array.isArray(result.tablesIncluded)).toBe(true);
    });

    it('should include all 14 exportable tables', async () => {
      const result = await service.getStatus('tenant-1');

      expect(result.tablesIncluded).toHaveLength(14);
      expect(result.tablesIncluded).toContain('students');
      expect(result.tablesIncluded).toContain('academic_years');
    });

    it('should return null lastBackupAt when no backup has been done', async () => {
      const result = await service.getStatus('tenant-1');

      expect(result.lastBackupAt).toBeNull();
    });

    it('should estimate size based on record counts', async () => {
      const result = await service.getStatus('tenant-1');

      // estimatedSize is derived from the per-table record counts (a defined,
      expect(result.estimatedSize).toBeDefined();
      expect(typeof result.estimatedSize).toBe('string');
    });
  });

  // ========== exportData (createBackup) ==========
  describe('exportData', () => {
    it('should export all tables scoped by tenant_id', async () => {
      const mockStudents = [
        { id: 's-1', name: 'Alice', tenant_id: 'tenant-1' },
      ];
      const mockStaff = [{ id: 'st-1', name: 'Bob', tenant_id: 'tenant-1' }];
      mockPrismaService.students.findMany.mockResolvedValue(mockStudents);
      mockPrismaService.staff.findMany.mockResolvedValue(mockStaff);

      const result = await service.exportData('tenant-1');

      expect(result.tenantId).toBe('tenant-1');
      expect(result.tables.students).toEqual(mockStudents);
      expect(result.tables.staff).toEqual(mockStaff);
      expect(result.metadata.version).toBe('1.0.0');
      expect(result.metadata.tableCount).toBe(14);
      expect(result.metadata.totalRecords).toBeGreaterThanOrEqual(2);
      expect(result.exportedAt).toBeDefined();
    });

    it('should update lastBackupAt after export', async () => {
      await service.exportData('tenant-1');

      const status = await service.getStatus('tenant-1');
      expect(status.lastBackupAt).toEqual(expect.any(String));
      expect(Number.isNaN(Date.parse(String(status.lastBackupAt)))).toBe(false);
    });

    it('should include all table categories in export', async () => {
      const result = await service.exportData('tenant-1');

      expect(result.tables).toHaveProperty('students');
      expect(result.tables).toHaveProperty('staff');
      expect(result.tables).toHaveProperty('departments');
      expect(result.tables).toHaveProperty('class_sections');
      expect(result.tables).toHaveProperty('subjects');
      expect(result.tables).toHaveProperty('grades');
      expect(result.tables).toHaveProperty('assessments');
      expect(result.tables).toHaveProperty('invoices');
      expect(result.tables).toHaveProperty('payments');
      expect(result.tables).toHaveProperty('attendance');
      expect(result.tables).toHaveProperty('timetables');
      expect(result.tables).toHaveProperty('timetable_entries');
      expect(result.tables).toHaveProperty('terms');
      expect(result.tables).toHaveProperty('academic_years');
    });
  });

  // ========== restoreData ==========
  describe('restoreData', () => {
    const validBackup: BackupExportResult = {
      exportedAt: new Date().toISOString(),
      tenantId: 'tenant-1',
      tables: {
        departments: [{ id: 'd-1', name: 'Science' }],
        academic_years: [{ id: 'ay-1', year: '2026' }],
        terms: [{ id: 't-1', name: 'Term 1' }],
        subjects: [{ id: 'sub-1', name: 'Math' }],
      },
      metadata: {
        version: '1.0.0',
        tableCount: 4,
        totalRecords: 4,
      },
    };

    it('should restore data from valid backup in transaction', async () => {
      const result = await service.restoreData('tenant-1', validBackup);

      expect(result.success).toBe(true);
      expect(result.restoredTables).toContain('departments');
      expect(result.restoredTables).toContain('academic_years');
      expect(result.restoredTables).toContain('terms');
      expect(result.restoredTables).toContain('subjects');
      expect(result.totalRecords).toBe(4);
    });

    // Data-loss guard (HIGH): academic_years/terms/subjects are
    // deleted-then-recreated and their child FKs cascade, so restoring over a
    // tenant that already has grades/invoices/enrollments/fee_structures would
    // silently wipe them. The restore must abort loudly and touch nothing.
    it('aborts without deleting when the tenant already has live transactional data', async () => {
      mockPrismaService.academic_years.deleteMany.mockClear();
      mockPrismaService.subjects.deleteMany.mockClear();
      mockPrismaService.grades.count.mockResolvedValueOnce(5); // live grades exist

      await expect(
        service.restoreData('tenant-1', validBackup),
      ).rejects.toThrow(BadRequestException);
      // No destructive delete ran — no changes were made.
      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid backup format (missing metadata)', async () => {
      const badBackup = { tables: {}, tenantId: 'tenant-1' } as any;

      await expect(service.restoreData('tenant-1', badBackup)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for missing version', async () => {
      const noVersionBackup = {
        tables: {},
        metadata: { tableCount: 0, totalRecords: 0 },
        tenantId: 'tenant-1',
        exportedAt: new Date().toISOString(),
      } as any;

      await expect(
        service.restoreData('tenant-1', noVersionBackup),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for cross-tenant restore', async () => {
      const crossTenantBackup = { ...validBackup, tenantId: 'other-tenant' };

      await expect(
        service.restoreData('tenant-1', crossTenantBackup),
      ).rejects.toThrow(BadRequestException);
    });

    it('should call deleteMany then createMany for each table', async () => {
      await service.restoreData('tenant-1', validBackup);

      expect(mockPrismaService.departments.deleteMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.departments.createMany).toHaveBeenCalled();
      expect(mockPrismaService.academic_years.deleteMany).toHaveBeenCalled();
      expect(mockPrismaService.academic_years.createMany).toHaveBeenCalled();
    });

    it('aborts (fail loud) when the backup carries a non-restorable table with rows', async () => {
      // students/grades/etc. are NOT in RESTORABLE_TABLES — restoring would
      // silently drop them, so restore must throw rather than report success.
      const lossyBackup = {
        exportedAt: new Date().toISOString(),
        tenantId: 'tenant-1',
        tables: {
          departments: [{ id: 'd-1', name: 'Science' }],
          students: [{ id: 's-1', name: 'Alice' }],
          grades: [{ id: 'g-1', score: 80 }],
        },
        metadata: { version: '1.0.0', tableCount: 3, totalRecords: 3 },
      } as any;

      await expect(
        service.restoreData('tenant-1', lossyBackup),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.restoreData('tenant-1', lossyBackup),
      ).rejects.toThrow(/students/);
      // No write must have happened — the abort fires before the transaction.
      expect(mockPrismaService.departments.deleteMany).not.toHaveBeenCalled();
    });

    it('ignores empty non-restorable tables (no abort when their row arrays are empty)', async () => {
      // An empty students array carries no data to drop → restore proceeds.
      const result = await service.restoreData('tenant-1', {
        exportedAt: new Date().toISOString(),
        tenantId: 'tenant-1',
        tables: {
          students: [],
          departments: [{ id: 'd-1', name: 'Science' }],
        },
        metadata: { version: '1.0.0', tableCount: 2, totalRecords: 1 },
      } as any);
      expect(result.success).toBe(true);
      expect(result.restoredTables).toContain('departments');
    });

    // ── Mass-assignment defence (allowlist + forced tenant) ──

    it('forces tenant_id to the caller — a row carrying a foreign tenant_id is overridden', async () => {
      // Backup tenantId matches the caller (passes the cross-tenant guard), but
      // an individual ROW smuggles a foreign tenant_id. The allowlist drops it
      // and forces the authenticated caller's tenant onto the written row.
      await service.restoreData('tenant-1', {
        exportedAt: new Date().toISOString(),
        tenantId: 'tenant-1',
        tables: {
          departments: [
            { id: 'd-1', name: 'Science', tenant_id: 'attacker-tenant' },
          ],
        },
        metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
      } as any);

      const arg = mockPrismaService.departments.createMany.mock.calls[0][0];
      expect(arg.data[0].tenant_id).toBe('tenant-1');
      expect(arg.data[0].tenant_id).not.toBe('attacker-tenant');
    });

    it('drops unknown / non-allowlisted columns from restored rows', async () => {
      await service.restoreData('tenant-1', {
        exportedAt: new Date().toISOString(),
        tenantId: 'tenant-1',
        tables: {
          subjects: [
            {
              id: 'sub-1',
              name: 'Math',
              code: 'MTH',
              // Hostile / unknown columns that must NOT reach Prisma:
              role: 'super_admin',
              is_platform_owner: true,
              some_random_column: 'x',
              tenant_id: 'attacker-tenant',
            },
          ],
        },
        metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
      } as any);

      const arg = mockPrismaService.subjects.createMany.mock.calls[0][0];
      const written = arg.data[0];
      // Allowlisted columns survive.
      expect(written.id).toBe('sub-1');
      expect(written.name).toBe('Math');
      expect(written.code).toBe('MTH');
      // tenant forced to caller.
      expect(written.tenant_id).toBe('tenant-1');
      // Unknown / privilege columns are stripped.
      expect(written).not.toHaveProperty('role');
      expect(written).not.toHaveProperty('is_platform_owner');
      expect(written).not.toHaveProperty('some_random_column');
    });

    it('drops a smuggled foreign key not on the table allowlist (academic_years)', async () => {
      // academic_years has no academic_year_id FK; smuggling one must be dropped.
      await service.restoreData('tenant-1', {
        exportedAt: new Date().toISOString(),
        tenantId: 'tenant-1',
        tables: {
          academic_years: [
            {
              id: 'ay-1',
              name: '2026',
              start_date: '2026-01-01',
              end_date: '2026-12-31',
              status: 'active',
              academic_year_id: 'cross-tenant-parent',
            },
          ],
        },
        metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
      } as any);

      const arg = mockPrismaService.academic_years.createMany.mock.calls[0][0];
      const written = arg.data[0];
      expect(written.tenant_id).toBe('tenant-1');
      expect(written).not.toHaveProperty('academic_year_id');
      expect(written.name).toBe('2026');
    });
  });

  describe('formatBytes', () => {
    it('should format 0 bytes correctly', () => {
      const result = service['formatBytes'](0);
      expect(result).toBe('0 B');
    });
  });

  // Each restorable table is restored on its own: only that table is
  // deleted (tenant-predicated) and recreated with the caller's tenant; the
  // others are untouched. (Replaces try/catch-swallowed per-table blocks whose
  // outcome was never checked, and blocks calling getStatus()/restoreData()/
  // restore() with no input or on a method that no longer exists.)
  describe('restoreData — one restorable table at a time', () => {
    const tables = [
      'departments',
      'academic_years',
      'terms',
      'subjects',
    ] as const;
    it.each(tables)('restores only %s, tenant-predicated', async (table) => {
      const result = await service.restoreData('t1', {
        exportedAt: new Date().toISOString(),
        tenantId: 't1',
        tables: { [table]: [{ id: 'row-1', name: 'X' }] },
        metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
      });
      expect(result.restoredTables).toEqual([table]);
      expect(mockPrismaService[table].deleteMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
      const written = mockPrismaService[table].createMany.mock.calls[0][0];
      expect(written.data).toHaveLength(1);
      expect(written.data[0].tenant_id).toBe('t1');
      for (const other of tables.filter((t) => t !== table)) {
        expect(mockPrismaService[other].deleteMany).not.toHaveBeenCalled();
        expect(mockPrismaService[other].createMany).not.toHaveBeenCalled();
      }
    });
  });

  // Branch coverage: L226-253 arm=1 — backup.tables missing individual tables
  describe('restoreData branch: tables missing individual entries', () => {
    it('should skip restoration of tables not present in backup', async () => {
      const tx = {
        departments: { deleteMany: jest.fn(), createMany: jest.fn() },
        academic_years: { deleteMany: jest.fn(), createMany: jest.fn() },
        terms: { deleteMany: jest.fn(), createMany: jest.fn() },
        subjects: { deleteMany: jest.fn(), createMany: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn(async (fn: any) =>
        fn(tx),
      );
      const result = await service.restoreData('t1', {
        exportedAt: new Date().toISOString(),
        tenantId: 't1',
        tables: {},
        metadata: { version: '1.0', tableCount: 0, totalRecords: 0 },
      });
      expect(result.restoredTables).toHaveLength(0);
    });
  });
});
