import { Test, TestingModule } from '@nestjs/testing';
import { TeacherActivityService } from './teacher-activity.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherActivityService', () => {
  let service: TeacherActivityService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    audit_logs: { findMany: jest.fn() },
  };

  const baseRow = {
    id: 'log-1',
    tenant_id: 'tenant-1',
    user_id: 'user-1',
    action: 'grade.saved',
    resource_type: 'grade',
    resource_id: 'g-1',
    changes: { score: 90 },
    created_at: new Date('2026-06-02T08:00:00.000Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherActivityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<TeacherActivityService>(TeacherActivityService);
    jest.clearAllMocks();
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => {});
  });

  it('returns empty when no tenant resolves', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    const result = await service.getFeed('user-1', '');
    expect(result).toEqual([]);
    expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('returns empty when userId is blank', async () => {
    const result = await service.getFeed('', 'tenant-1');
    expect(result).toEqual([]);
    expect(mockPrisma.audit_logs.findMany).not.toHaveBeenCalled();
  });

  it('queries scoped to user + tenant and maps rows with details', async () => {
    mockPrisma.audit_logs.findMany.mockResolvedValue([baseRow]);

    const result = await service.getFeed('user-1', 'tenant-1', 10, 2);

    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-1', user_id: 'user-1' },
        take: 10,
        skip: 2,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(result).toEqual([
      {
        id: 'log-1',
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'grade.saved',
        entity_type: 'grade',
        entity_id: 'g-1',
        details: { score: 90 },
        created_at: '2026-06-02T08:00:00.000Z',
      },
    ]);
  });

  it('resolves the tenant from the profile when none supplied', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-7' });
    mockPrisma.audit_logs.findMany.mockResolvedValue([]);

    await service.getFeed('user-1', '');

    expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-7', user_id: 'user-1' },
      }),
    );
  });

  it('clamps limit/offset and falls back to nulls', async () => {
    mockPrisma.audit_logs.findMany.mockResolvedValue([
      {
        ...baseRow,
        tenant_id: null,
        user_id: null,
        resource_id: null,
        changes: null,
      },
    ]);

    const result = await service.getFeed('user-1', 'tenant-1', 99999, -10);

    expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100, skip: 0 }),
    );
    expect(result[0]).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: null,
        entity_id: '',
        details: undefined,
      }),
    );
  });

  it('uses default limit/offset when omitted', async () => {
    mockPrisma.audit_logs.findMany.mockResolvedValue([]);
    await service.getFeed('user-1', 'tenant-1');
    expect(mockPrisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 20, skip: 0 }),
    );
  });

  it('propagates an activity-feed database failure instead of returning []', async () => {
    const databaseFailure = new Error('db down');
    mockPrisma.audit_logs.findMany.mockRejectedValue(databaseFailure);

    await expect(service.getFeed('user-1', 'tenant-1')).rejects.toBe(
      databaseFailure,
    );
    expect((service as any).logger.error).toHaveBeenCalledWith(
      'teacher activity-feed query failed',
      'db down',
    );
  });

  it('propagates a non-Error activity-feed rejection unchanged', async () => {
    mockPrisma.audit_logs.findMany.mockRejectedValue('boom');
    await expect(service.getFeed('user-1', 'tenant-1')).rejects.toBe('boom');
  });
});
