import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AdminTablesService } from './admin-tables.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdminTablesService', () => {
  let service: AdminTablesService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findMany: jest.fn(), count: jest.fn() },
    tenants: { findMany: jest.fn(), count: jest.fn() },
  };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        AdminTablesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = moduleRef.get(AdminTablesService);
    jest.clearAllMocks();
  });

  it('rejects tables not on the whitelist', async () => {
    await expect(
      service.getTable('tenant-1', 'auth_users', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('returns empty when the caller has no tenant', async () => {
    const result = await service.getTable('', 'students', {});
    expect(result).toEqual({ rows: [], total: 0 });
    expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
  });

  it('returns empty when the authorized tenant context is absent', async () => {
    const result = await service.getTable('', 'students', {});
    expect(result).toEqual({ rows: [], total: 0 });
    expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
  });

  it('returns paginated tenant-scoped rows with defaults', async () => {
    mockPrisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
    mockPrisma.students.count.mockResolvedValue(1);

    const result = await service.getTable('ten-1', 'students', {});

    expect(mockPrisma.students.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1' },
      skip: 0,
      take: 25,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
    });
    expect(mockPrisma.students.count).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1' },
    });
    expect(result).toEqual({ rows: [{ id: 's1' }], total: 1 });
  });

  it('honours page, pageSize and an ascending sort directive (0-indexed offset)', async () => {
    mockPrisma.students.findMany.mockResolvedValue([]);
    mockPrisma.students.count.mockResolvedValue(0);

    await service.getTable('ten-1', 'students', {
      page: 3,
      pageSize: 10,
      sort: 'updated_at:asc',
    });

    expect(mockPrisma.students.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1' },
      // 0-indexed: offset = page * pageSize = 3 * 10
      skip: 30,
      take: 10,
      orderBy: [{ updated_at: 'asc' }, { id: 'asc' }],
    });
  });

  // R13-04: the sort column is used verbatim as a Prisma orderBy key. An unknown
  // column must produce a clean 400 here, never an unhandled Prisma 500 (which
  // leaks internal field detail) — and the DB must not be touched.
  it('rejects a sort column outside the sortable allowlist with a 400', async () => {
    await expect(
      service.getTable('ten-1', 'students', { sort: 'does_not_exist:asc' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // The bad column never reaches Prisma.
    expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
  });

  it('accepts every allowlisted sort column (id, created_at, updated_at)', async () => {
    mockPrisma.students.findMany.mockResolvedValue([]);
    mockPrisma.students.count.mockResolvedValue(0);

    for (const col of ['id', 'created_at', 'updated_at']) {
      jest.clearAllMocks();
      mockPrisma.students.findMany.mockResolvedValue([]);
      mockPrisma.students.count.mockResolvedValue(0);

      await service.getTable('ten-1', 'students', { sort: `${col}:asc` });

      expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy:
            col === 'id' ? [{ id: 'asc' }] : [{ [col]: 'asc' }, { id: 'asc' }],
        }),
      );
    }
  });

  it('accepts page=0 as the first page (0-indexed, skip 0)', async () => {
    mockPrisma.students.findMany.mockResolvedValue([]);
    mockPrisma.students.count.mockResolvedValue(0);

    await service.getTable('ten-1', 'students', { page: 0, pageSize: 25 });

    expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 25 }),
    );
  });

  it('falls back to created_at:desc when sort has an empty column', async () => {
    mockPrisma.students.findMany.mockResolvedValue([]);
    mockPrisma.students.count.mockResolvedValue(0);

    await service.getTable('ten-1', 'students', { sort: ':asc' });

    expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      }),
    );
  });

  it("browses the self-scoped tenants table by the caller's own tenant id", async () => {
    mockPrisma.tenants.findMany.mockResolvedValue([{ id: 'ten-1', name: 'A' }]);
    mockPrisma.tenants.count.mockResolvedValue(1);

    const result = await service.getTable('ten-1', 'tenants', {});

    expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith({
      where: { id: 'ten-1' },
      skip: 0,
      take: 25,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
    });
    expect(mockPrisma.tenants.count).toHaveBeenCalledWith({
      where: { id: 'ten-1' },
    });
    expect(result).toEqual({ rows: [{ id: 'ten-1', name: 'A' }], total: 1 });
  });

  it('returns empty for the tenants table without authorized tenant context', async () => {
    const result = await service.getTable('', 'tenants', {});
    expect(result).toEqual({ rows: [], total: 0 });
    expect(mockPrisma.tenants.findMany).not.toHaveBeenCalled();
  });

  it('never switches to a profile tenant after role authorization', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-b-survivor-tag',
    });
    mockPrisma.students.findMany.mockResolvedValue([
      { id: 'student-a-tag', tenant_id: 'tenant-a-authorized-tag' },
    ]);
    mockPrisma.students.count.mockResolvedValue(1);

    const result = await service.getTable(
      'tenant-a-authorized-tag',
      'students',
      {},
    );

    expect(result.rows).not.toHaveLength(0);
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-a-authorized-tag' },
      }),
    );
    expect(result.rows[0]).toMatchObject({
      id: 'student-a-tag',
      tenant_id: 'tenant-a-authorized-tag',
    });
  });

  it('returns a non-empty redacted global tenant registry for platform admins', async () => {
    mockPrisma.tenants.findMany.mockResolvedValue([
      { id: 'tenant-platform-tag', name: 'Platform Tenant Tag' },
    ]);
    mockPrisma.tenants.count.mockResolvedValue(1);

    const result = await service.getPlatformTenants({ page: 1, pageSize: 10 });

    expect(result.rows).not.toHaveLength(0);
    expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith({
      skip: 10,
      take: 10,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        type: true,
        slug: true,
        status: true,
        country_code: true,
        currency: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });
    expect(result.rows[0]).toMatchObject({ name: 'Platform Tenant Tag' });
  });
});
