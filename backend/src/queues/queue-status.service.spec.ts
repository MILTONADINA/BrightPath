import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { QueueStatusService } from './queue-status.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import { PUBLIC_QUEUE_FAILURE_MESSAGE } from './queue-public-error.helper';

describe('QueueStatusService', () => {
  let service: QueueStatusService;

  const count = jest.fn();
  const findMany = jest.fn();
  const mockPrisma = { job_queue: { count, findMany } };
  const tenantWide = { tenantWide: true, organizationIds: [] };

  const failures = [
    {
      id: 'job-1',
      queue: 'report',
      name: 'generate-report-card',
      attempts: 3,
      last_error: 'pdf engine down',
      updated_at: new Date('2026-06-11T00:00:00Z'),
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    // pending, processing, failed counts in Promise.all order
    count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);
    findMany.mockResolvedValue(failures);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueStatusService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<QueueStatusService>(QueueStatusService);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('returns pending/processing/failed counts + recent failures', async () => {
    const result = await service.getStatus({
      tenantId: 'tenant-1',
      organizationScope: tenantWide,
    });
    expect(result).toEqual({
      pending: 5,
      processing: 2,
      failed: 1,
      recentFailures: [
        {
          ...failures[0],
          last_error: PUBLIC_QUEUE_FAILURE_MESSAGE,
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain('pdf engine down');
  });

  it('scopes every query by tenant_id when a tenant is given', async () => {
    await service.getStatus({
      tenantId: 'tenant-1',
      organizationScope: tenantWide,
    });
    for (const call of count.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    }
    expect(findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ tenant_id: 'tenant-1', status: 'failed' }),
    );
  });

  it('tenant scope wins even for a platform admin who has a tenant', async () => {
    await service.getStatus({
      tenantId: 'tenant-1',
      roles: [APP_ROLES.PLATFORM_ADMIN],
      organizationScope: tenantWide,
    });
    expect(count).toHaveBeenCalled();
    for (const call of count.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    }
  });

  // Global scope is granted by the PLATFORM_ADMIN role, never by the mere
  // absence of a tenant id.
  it('omits tenant scoping for a platform admin with no tenant', async () => {
    await service.getStatus({
      roles: [APP_ROLES.PLATFORM_ADMIN],
      userId: 'u-platform',
      organizationScope: tenantWide,
    });
    expect(count).toHaveBeenCalledTimes(3);
    for (const call of count.mock.calls) {
      expect(call[0].where).not.toHaveProperty('tenant_id');
    }
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('tenant_id');
  });

  it('accepts the super_admin alias as platform admin (role normalization)', async () => {
    await service.getStatus({
      roles: ['super_admin'],
      organizationScope: tenantWide,
    });
    expect(count).toHaveBeenCalledTimes(3);
    for (const call of count.mock.calls) {
      expect(call[0].where).not.toHaveProperty('tenant_id');
    }
  });

  // REGRESSION GUARD (fail-closed): a tenant-less, non-platform-admin caller
  // used to receive the unscoped, ALL-TENANTS queue view.
  it('DENIES a tenant-less ADMIN instead of returning the global view', async () => {
    await expect(
      service.getStatus({
        roles: [APP_ROLES.ADMIN],
        userId: 'u-admin',
        organizationScope: tenantWide,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(count).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('DENIES a tenant-less OWNER and a caller with no roles at all', async () => {
    await expect(
      service.getStatus({
        roles: [APP_ROLES.OWNER],
        userId: 'u-owner',
        organizationScope: tenantWide,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getStatus({})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.getStatus()).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(count).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('makes the denial observable in the log', async () => {
    const warn = jest
      .spyOn(
        (service as unknown as { logger: { warn: (m: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);

    await expect(
      service.getStatus({
        roles: [APP_ROLES.ADMIN],
        userId: 'u-admin',
        organizationScope: tenantWide,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('u-admin'));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Queue status denied'),
    );
    warn.mockRestore();
  });

  it('clamps the failure limit to [1, 100]', async () => {
    await service.getStatus(
      { tenantId: 'tenant-1', organizationScope: tenantWide },
      500,
    );
    expect(findMany.mock.calls[0][0].take).toBe(100);

    jest.clearAllMocks();
    count.mockResolvedValue(0);
    findMany.mockResolvedValue([]);
    await service.getStatus(
      { tenantId: 'tenant-1', organizationScope: tenantWide },
      0,
    );
    expect(findMany.mock.calls[0][0].take).toBe(1);
  });

  it('DENIES a school-scoped admin because jobs have no school ownership key', async () => {
    await expect(
      service.getStatus({
        tenantId: 'tenant-1',
        roles: [APP_ROLES.ADMIN],
        userId: 'school-admin',
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      }),
    ).rejects.toThrow('tenant-wide organization authority');
    expect(count).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });
});
