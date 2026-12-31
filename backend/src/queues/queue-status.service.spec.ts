import { liveOperatorReads } from '../auth/live-operator.spec-helper';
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
  // FR-011 (feature 95): authority comes from the caller's persisted
  // user_roles ROWS for jobs.queue_status.read, never from role labels.
  interface RoleRow {
    user_id: string;
    role: string;
    tenant_id: string | null;
    organization_id: string | null;
  }
  let roleRows: RoleRow[] = [];
  const roleFindMany = jest.fn(
    async (args: {
      where: {
        user_id: string;
        tenant_id: string | null;
        organization_id?: string | null;
      };
    }) =>
      roleRows
        .filter(
          (r) =>
            r.user_id === args.where.user_id &&
            r.tenant_id === args.where.tenant_id &&
            (!('organization_id' in args.where) ||
              r.organization_id === args.where.organization_id),
        )
        .map(({ role, organization_id }) => ({ role, organization_id })),
  );
  const mockPrisma = {
    // INV-AUTHZ-350: the platform principals here are live operators.
    ...liveOperatorReads('u-platform', 'u-super'),
    job_queue: { count, findMany },
    user_roles: { findMany: roleFindMany },
  };
  const grant = (
    user_id: string,
    role: string,
    tenant_id: string | null,
    organization_id: string | null = null,
  ) => roleRows.push({ user_id, role, tenant_id, organization_id });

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
    roleRows = [];
    // pending, processing, failed, blocked counts in Promise.all order
    count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(6); // SCALE-4 dead-lettered count
    findMany.mockResolvedValue(failures);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueStatusService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<QueueStatusService>(QueueStatusService);
  });

  it('returns pending/processing/failed/blocked counts + recent failures', async () => {
    grant('u1', APP_ROLES.ADMIN, 'tenant-1');
    const result = await service.getStatus({
      tenantId: 'tenant-1',
      userId: 'u1',
    });
    expect(result).toEqual({
      pending: 5,
      processing: 2,
      failed: 1,
      blocked: 4,
      recentFailures: [
        expect.objectContaining({
          ...failures[0],
          last_error: PUBLIC_QUEUE_FAILURE_MESSAGE,
        }),
      ],
      deadLettered: 6,
      recentDeadLetters: [
        expect.objectContaining({
          ...failures[0],
          last_error: PUBLIC_QUEUE_FAILURE_MESSAGE,
        }),
      ],
    });
    expect(JSON.stringify(result)).not.toContain('pdf engine down');
  });

  it('scopes every query by tenant_id when a tenant is given', async () => {
    grant('u1', APP_ROLES.ADMIN, 'tenant-1');
    await service.getStatus({ tenantId: 'tenant-1', userId: 'u1' });
    expect(count).toHaveBeenCalledTimes(5); // + SCALE-4 dead-letter count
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
    grant('u-platform', APP_ROLES.ADMIN, 'tenant-1');
    grant('u-platform', APP_ROLES.PLATFORM_ADMIN, null);
    await service.getStatus({ tenantId: 'tenant-1', userId: 'u-platform' });
    expect(count).toHaveBeenCalled();
    for (const call of count.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    }
  });

  it('a platform label on a school account gives no queue view (INV-AUTHZ-350)', async () => {
    grant('u-school', APP_ROLES.PLATFORM_ADMIN, 'tenant-1');
    await expect(
      service.getStatus({ tenantId: 'tenant-1', userId: 'u-school' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(count).not.toHaveBeenCalled();
  });

  // Global scope is granted by a GLOBAL platform-admin capability row, never
  // by the mere absence of a tenant id; it is control-plane counts only.
  it('omits tenant scoping for a platform admin with no tenant (counts only)', async () => {
    grant('u-platform', APP_ROLES.PLATFORM_ADMIN, null);
    const result = await service.getStatus({ userId: 'u-platform' });
    expect(count).toHaveBeenCalledTimes(5); // + SCALE-4 dead-letter count
    for (const call of count.mock.calls) {
      expect(call[0].where).not.toHaveProperty('tenant_id');
    }
    // No per-job rows or error details from any tenant leave the control plane.
    expect(findMany).not.toHaveBeenCalled();
    expect(result.recentFailures).toEqual([]);
    expect(result.recentDeadLetters).toEqual([]);
  });

  it('SCALE-4-dead-letter-listing: dead letters are listed in the caller scope, bounded and newest first', async () => {
    grant('u1', APP_ROLES.ADMIN, 'tenant-1');
    await service.getStatus({ tenantId: 'tenant-1', userId: 'u1' }, 10_000);
    const dead = findMany.mock.calls.find(
      (c) => c[0].where.dead_lettered_at,
    )![0];
    expect(dead.where).toEqual({
      tenant_id: 'tenant-1',
      dead_lettered_at: { not: null },
    });
    expect(dead.take).toBe(100);
    expect(dead.orderBy).toEqual([
      { dead_lettered_at: 'desc' },
      { id: 'desc' },
    ]);
  });

  it('accepts the super_admin alias as platform admin (role normalization)', async () => {
    grant('u-super', 'super_admin', null);
    await service.getStatus({ userId: 'u-super' });
    expect(count).toHaveBeenCalledTimes(5); // + SCALE-4 dead-letter count
    for (const call of count.mock.calls) {
      expect(call[0].where).not.toHaveProperty('tenant_id');
    }
  });

  // REGRESSION GUARD (fail-closed): a tenant-less, non-platform-admin caller
  // used to receive the unscoped, ALL-TENANTS queue view.
  it('DENIES a tenant-less ADMIN instead of returning the global view', async () => {
    grant('u-admin', APP_ROLES.ADMIN, null);
    await expect(
      service.getStatus({ userId: 'u-admin' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(count).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('DENIES a tenant-less OWNER and a caller with no roles at all', async () => {
    grant('u-owner', APP_ROLES.OWNER, null);
    await expect(
      service.getStatus({ userId: 'u-owner' }),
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

  it('DENIES a tenant caller holding no capability row (a role label is not authority)', async () => {
    grant('u-teacher', APP_ROLES.TEACHER, 'tenant-1');
    await expect(
      service.getStatus({ tenantId: 'tenant-1', userId: 'u-teacher' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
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
    grant('u-admin', APP_ROLES.ADMIN, null);

    await expect(
      service.getStatus({ userId: 'u-admin' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('u-admin'));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Queue status denied'),
    );
    warn.mockRestore();
  });

  it('clamps the failure limit to [1, 100]', async () => {
    grant('u1', APP_ROLES.ADMIN, 'tenant-1');
    await service.getStatus({ tenantId: 'tenant-1', userId: 'u1' }, 500);
    expect(findMany.mock.calls[0][0].take).toBe(100);

    jest.clearAllMocks();
    count.mockResolvedValue(0);
    findMany.mockResolvedValue([]);
    await service.getStatus({ tenantId: 'tenant-1', userId: 'u1' }, 0);
    expect(findMany.mock.calls[0][0].take).toBe(1);
  });

  // FR-011: a school-scoped capability row sees only its schools' jobs -
  // every query carries the tenant AND the leaf-school predicate.
  it('predicates tenant AND leaf school for a school-scoped admin', async () => {
    grant('school-admin', APP_ROLES.ADMIN, 'tenant-1', 'school-a');
    await service.getStatus({ tenantId: 'tenant-1', userId: 'school-admin' });
    const leaf = {
      tenant_id: 'tenant-1',
      organization_id: { in: ['school-a'] },
    };
    for (const call of count.mock.calls) {
      expect(call[0].where).toEqual(expect.objectContaining(leaf));
    }
    expect(findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ ...leaf, status: 'failed' }),
    );
  });
});
