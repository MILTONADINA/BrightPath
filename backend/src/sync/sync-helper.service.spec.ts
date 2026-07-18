import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  SyncHelperService,
  ALLOWED_SYNC_TABLES,
  SyncableTable,
} from './sync-helper.service';

describe('SyncHelperService', () => {
  let service: SyncHelperService;
  let prisma: { $queryRaw: jest.Mock; $executeRaw: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncHelperService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SyncHelperService);
  });

  it('exports the allow-list of syncable tables', () => {
    expect(ALLOWED_SYNC_TABLES).toEqual([
      'attendance_records',
      'grades',
      'clinic_visits',
      'security_rounds',
      'students',
      'classes',
    ]);
  });

  describe('queryTableSafe', () => {
    const since = new Date('2026-04-01T00:00:00Z');
    const tenant = 'tenant-1';

    it.each(['students', 'classes', 'subjects', 'staff'])(
      'queries %s with tenant + since when since is provided',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([{ id: '1' }]);
        const rows = await service.queryTableSafe(table, tenant, since);
        expect(rows).toEqual([{ id: '1' }]);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    it.each(['students', 'classes', 'subjects', 'staff'])(
      'queries %s with tenant only when since is null',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([]);
        const rows = await service.queryTableSafe(table, tenant, null);
        expect(rows).toEqual([]);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    // Offline-first completeness (HIGH): the pull must return the FULL roster,
    // not a fixed LIMIT 100 page. Since getOfflinePack advances lastSync to now,
    // any row not delivered on the first pull is permanently excluded from later
    // `since` pulls — so a >100-row roster must page to exhaustion, here across
    // two pages (a full 500 then a short tail).
    it('pages the full roster past one page (no fixed-LIMIT truncation)', async () => {
      const fullPage = Array.from({ length: 500 }, (_, i) => ({
        id: `id-${String(i).padStart(4, '0')}`,
      }));
      const tailPage = Array.from({ length: 12 }, (_, i) => ({
        id: `id-1${String(i).padStart(4, '0')}`,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(fullPage)
        .mockResolvedValueOnce(tailPage);

      const rows = await service.queryTableSafe('students', tenant, since);

      expect(rows).toHaveLength(512); // 500 + 12 — not capped at one page
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    it('returns [] for unknown tables (default branch)', async () => {
      const rows = await service.queryTableSafe(
        'evil_drop_table',
        tenant,
        since,
      );
      expect(rows).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('forwards prisma rejections', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection lost'));
      await expect(
        service.queryTableSafe('students', tenant, since),
      ).rejects.toThrow('connection lost');
    });
  });

  // R44: the incremental pull must deliver tombstones (ids soft-deleted since
  // the device's last sync) or a withdrawn student / deactivated class persists
  // on-device forever (the live pull never signals a deletion).
  describe('queryTombstonesSafe', () => {
    const since = new Date('2026-04-01T00:00:00Z');
    const tenant = 'tenant-1';

    it.each(['students', 'staff', 'classes'])(
      'returns the tombstoned ids for %s',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([{ id: 'gone-1' }, { id: 'gone-2' }]);
        const ids = await service.queryTombstonesSafe(table, tenant, since);
        expect(ids).toEqual(['gone-1', 'gone-2']);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    it('returns [] for a table with no soft-delete concept (subjects)', async () => {
      const ids = await service.queryTombstonesSafe('subjects', tenant, since);
      expect(ids).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('pages the full tombstone set past one page', async () => {
      const full = Array.from({ length: 500 }, (_, i) => ({
        id: `id-${String(i).padStart(4, '0')}`,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(full)
        .mockResolvedValueOnce([{ id: 'tail-1' }]);
      const ids = await service.queryTombstonesSafe('students', tenant, since);
      expect(ids).toHaveLength(501);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });
  });

  describe('softDeleteSafe', () => {
    it.each(ALLOWED_SYNC_TABLES.map((t) => [t]))(
      'issues exactly one $executeRaw for %s',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      },
    );

    // grades/students/clinic_visits carry a deleted_at column and MUST be
    // soft-deleted (BDB-5 added clinic_visits' column in 20260610184814 — a
    // medical record). The rest hard-DELETE (no deleted_at column).
    const sqlOf = (mock: jest.Mock): string =>
      (mock.mock.calls[0][0] as string[]).join(' ');

    it.each([['grades'], ['students'], ['clinic_visits']] as const)(
      'soft-deletes %s via UPDATE ... SET deleted_at',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        const sql = sqlOf(prisma.$executeRaw);
        expect(sql).toMatch(/UPDATE/i);
        expect(sql).toMatch(/deleted_at/i);
        expect(sql).not.toMatch(/DELETE FROM/i);
      },
    );

    it.each([['attendance_records'], ['security_rounds']] as const)(
      'hard-deletes %s via tenant-scoped DELETE (no deleted_at column)',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        const sql = sqlOf(prisma.$executeRaw);
        expect(sql).toMatch(/DELETE FROM/i);
        expect(sql).not.toMatch(/deleted_at/i);
        // tenant isolation: every delete is scoped by tenant_id
        expect(sql).toMatch(/tenant_id/i);
      },
    );

    // classes is soft-DEACTIVATED (is_active=false), mirroring the REST path
    // ClassesService.remove() — NEVER a hard DELETE (which would FK-500 on
    // attendance.class_id and cascade away child history).
    it('soft-deactivates classes via UPDATE ... is_active = false', async () => {
      await service.softDeleteSafe('classes', 'id-1', 't-1');
      const sql = sqlOf(prisma.$executeRaw);
      expect(sql).toMatch(/UPDATE\s+classes/i);
      expect(sql).toMatch(/is_active\s*=\s*false/i);
      expect(sql).not.toMatch(/DELETE FROM classes/i);
      // tenant isolation: scoped by tenant_id
      expect(sql).toMatch(/tenant_id/i);
    });

    it('forwards prisma errors from $executeRaw', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('row locked'));
      await expect(
        service.softDeleteSafe('students', 'id-1', 't-1'),
      ).rejects.toThrow('row locked');
    });

    it('does nothing for unsupported table (TS-only safety)', async () => {
      await service.softDeleteSafe(
        'forbidden' as unknown as SyncableTable,
        'id-1',
        't-1',
      );
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('touchUpdatedAtSafe', () => {
    it.each(ALLOWED_SYNC_TABLES.map((t) => [t]))(
      'issues an updated_at touch for %s',
      async (table) => {
        await service.touchUpdatedAtSafe(table as SyncableTable, 'id-1', 't-1');
        expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      },
    );

    it('does nothing for unsupported table (TS-only safety)', async () => {
      await service.touchUpdatedAtSafe(
        'wat' as unknown as SyncableTable,
        'id-1',
        't-1',
      );
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('forwards prisma errors from $executeRaw', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('deadlock'));
      await expect(
        service.touchUpdatedAtSafe('grades', 'id-1', 't-1'),
      ).rejects.toThrow('deadlock');
    });
  });
});
