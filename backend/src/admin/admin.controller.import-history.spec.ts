import { Test, TestingModule } from '@nestjs/testing';
import { AdminController } from './admin.controller';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Reader side of the import-history contract: the tenant + resource_type +
 * action-prefix predicate, explicit paging, and the flattened response row the
 * portal renders (DataTools.tsx reads top-level file_name/records_*).
 */
describe('AdminController GET /admin/import-history (reader)', () => {
  let controller: AdminController;
  let prisma: any;
  const user = { userId: 'user-1', tenant_id: 'tenant-1' };
  const createdAt = new Date('2026-11-01T00:00:00Z');
  const auditRow = {
    id: 'r1',
    tenant_id: 'tenant-1',
    user_id: 'user-1',
    action: 'import_students',
    resource_type: 'import',
    resource_id: 'job-1',
    changes: {
      import_type: 'students',
      file_name: 'kids.csv',
      records_total: 3,
      records_success: 2,
      records_failed: 1,
    },
    status: 'success',
    created_at: createdAt,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            audit_logs: { findMany: jest.fn(), count: jest.fn() },
            grades: { deleteMany: jest.fn() },
            attendance_entries: { deleteMany: jest.fn() },
            invoices: { deleteMany: jest.fn() },
            $transaction: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AdminController>(AdminController);
    prisma = module.get(PrismaService);
    prisma.audit_logs.findMany.mockResolvedValue([auditRow]);
    prisma.audit_logs.count.mockResolvedValue(1);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns each import flattened so the portal reads file_name and records_* at top level', async () => {
    const result = await controller.getImportHistory(user, {});

    expect(result).toEqual([
      expect.objectContaining({
        id: 'r1',
        import_type: 'students',
        file_name: 'kids.csv',
        records_total: 3,
        records_success: 2,
        records_failed: 1,
        status: 'success',
        started_at: createdAt,
      }),
    ]);
  });

  it('filters on tenant, resource_type import, and the import_ action prefix', async () => {
    await controller.getImportHistory(user, {});

    expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          resource_type: 'import',
          action: { startsWith: 'import_' },
        },
      }),
    );
  });

  it('applies explicit page and limit as skip and take with a stable order', async () => {
    await controller.getImportHistory(user, { page: 2, limit: 5 });

    expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('defaults to page 1 and limit 10', async () => {
    await controller.getImportHistory(user, {});

    expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 10 }),
    );
  });
});
