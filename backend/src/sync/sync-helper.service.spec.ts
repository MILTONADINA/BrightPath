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

  describe('softDeleteSafe', () => {
    it.each(ALLOWED_SYNC_TABLES.map((t) => [t]))(
      'issues a soft-delete UPDATE for %s',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      },
    );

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
        await service.touchUpdatedAtSafe(
          table as SyncableTable,
          'id-1',
          't-1',
        );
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
