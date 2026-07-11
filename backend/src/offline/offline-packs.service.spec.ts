import { NotFoundException } from '@nestjs/common';
import { OfflinePacksService } from './offline-packs.service';

const CREATED = new Date('2026-01-01T00:00:00.000Z');

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pack-1',
    tenant_id: 't1',
    name: 'Term 1 Maths',
    version: '3',
    data_size_bytes: BigInt(2048),
    manifest: {
      school_id: 'sch-1',
      description: 'desc',
      course_id: 'crs-1',
      department_id: 'dep-1',
      class_id: 'cls-1',
      term_id: 'trm-1',
      file_count: 5,
      extra: 'kept',
    },
    is_current: true,
    created_at: CREATED,
    download_count: BigInt(7),
    ...overrides,
  };
}

describe('OfflinePacksService', () => {
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    courses: { findMany: jest.Mock };
    departments: { findMany: jest.Mock };
  };
  let service: OfflinePacksService;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      courses: { findMany: jest.fn().mockResolvedValue([]) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new OfflinePacksService(prisma as never);
  });

  describe('list', () => {
    it('maps a full row to the portal view and resolves relation names', async () => {
      prisma.$queryRaw.mockResolvedValue([row()]);
      prisma.courses.findMany.mockResolvedValue([
        { id: 'crs-1', course_name: 'Calculus' },
      ]);
      prisma.departments.findMany.mockResolvedValue([
        { id: 'dep-1', name: 'Science' },
      ]);
      const [view] = await service.list('t1');
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      // relation lookups are tenant-scoped and batched by the row ids
      expect(prisma.courses.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: { in: ['crs-1'] } },
        select: { id: true, course_name: true },
      });
      expect(prisma.departments.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: { in: ['dep-1'] } },
        select: { id: true, name: true },
      });
      expect(view).toEqual({
        id: 'pack-1',
        tenant_id: 't1',
        school_id: 'sch-1',
        name: 'Term 1 Maths',
        description: 'desc',
        course_id: 'crs-1',
        department_id: 'dep-1',
        class_id: 'cls-1',
        term_id: 'trm-1',
        manifest: row().manifest,
        size_bytes: 2048,
        file_count: 5,
        version: 3,
        is_published: true,
        published_at: CREATED.toISOString(),
        download_count: 7,
        created_at: CREATED.toISOString(),
        courses: { name: 'Calculus' },
        departments: { name: 'Science' },
      });
    });

    it('leaves relations null when ids are unset or unresolved', async () => {
      // course_id present but not found; department_id absent from manifest
      prisma.$queryRaw.mockResolvedValue([
        row({ manifest: { course_id: 'missing-crs', file_count: 1 } }),
      ]);
      const [view] = await service.list('t1');
      expect(view.courses).toBeNull();
      expect(view.departments).toBeNull();
      // no department ids to resolve -> the departments lookup is skipped
      expect(prisma.departments.findMany).not.toHaveBeenCalled();
    });

    it('applies the class filter branch when classId is supplied', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const res = await service.list('t1', 'cls-1');
      expect(res).toEqual([]);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('defaults derived fields for sparse rows', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({
          version: null,
          data_size_bytes: null,
          manifest: null,
          is_current: false,
          download_count: 0,
        }),
      ]);
      const [view] = await service.list('t1');
      expect(view.version).toBe(1);
      expect(view.size_bytes).toBeNull();
      expect(view.manifest).toEqual({});
      expect(view.file_count).toBe(0);
      expect(view.school_id).toBeNull();
      expect(view.is_published).toBe(false);
      expect(view.published_at).toBeNull();
      expect(view.download_count).toBe(0);
    });

    it('falls back to version 1 when the version string is non-numeric', async () => {
      prisma.$queryRaw.mockResolvedValue([row({ version: 'abc' })]);
      const [view] = await service.list('t1');
      expect(view.version).toBe(1);
    });

    it('treats a non-string manifest field as null', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({ manifest: { school_id: 123, file_count: 'nope' } }),
      ]);
      const [view] = await service.list('t1');
      expect(view.school_id).toBeNull();
      expect(view.file_count).toBe(0);
    });
  });

  describe('create', () => {
    it('inserts and returns the mapped view (rich payload)', async () => {
      prisma.$queryRaw.mockResolvedValue([row({ download_count: 0 })]);
      const view = await service.create('t1', {
        name: 'Term 1 Maths',
        description: 'desc',
        school_id: 'sch-1',
        course_id: 'crs-1',
        department_id: 'dep-1',
        class_id: 'cls-1',
        term_id: 'trm-1',
        manifest: { foo: 'bar' },
        size_bytes: 2048,
        file_count: 5,
        is_published: true,
      });
      expect(view.id).toBe('pack-1');
      expect(view.download_count).toBe(0);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('applies defaults for a minimal payload', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({ is_current: false, data_size_bytes: null, download_count: 0 }),
      ]);
      const view = await service.create('t1', { name: 'Bare' });
      expect(view.is_published).toBe(false);
      expect(view.size_bytes).toBeNull();
    });
  });

  describe('recordDownload', () => {
    it('throws NotFound when the pack is not in the tenant', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(
        service.recordDownload('t1', 'u1', 'pack-1', {}),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('inserts a download row with a device id', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'pack-1' }]);
      prisma.$executeRaw.mockResolvedValue(1);
      await service.recordDownload('t1', 'u1', 'pack-1', {
        device_id: 'dev-9',
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('tolerates missing/!string device info (null device id)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'pack-1' }]);
      prisma.$executeRaw.mockResolvedValue(1);
      await service.recordDownload('t1', 'u1', 'pack-1');
      await service.recordDownload('t1', 'u1', 'pack-1', { device_id: 42 });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    });
  });

  describe('logInstall', () => {
    it('inserts an install row from device info', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.logInstall('t1', 'u1', {
        device_id: 'dev-9',
        platform: 'android',
        browser: 'chrome',
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('tolerates absent device info (all null)', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.logInstall('t1', 'u1');
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });
});
