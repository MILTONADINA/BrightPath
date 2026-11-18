import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-014 (BP-BLUEPRINT-0752-001): every work-order query and write predicates
 * tenant AND school leaf, because Prisma runs as service_role and bypasses RLS.
 * A school-scoped actor never reads or writes another school's work order, and a
 * legacy work order with no school is invisible to them.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

describe('FR-014 BP-BLUEPRINT-0752-001: maintenance school scope', () => {
  let service: MaintenanceRequestsService;
  const prisma = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
    tenants: { findUnique: jest.fn() },
    maintenance_requests: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const holds = (...orgs: Array<string | null>) =>
    prisma.user_roles.findMany.mockResolvedValue(
      orgs.map((organization_id) => ({
        role: 'maintenance_officer',
        organization_id,
      })),
    );

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    prisma.maintenance_requests.findMany.mockResolvedValue([]);
    prisma.maintenance_requests.count.mockResolvedValue(0);
    prisma.maintenance_requests.create.mockResolvedValue({ id: 'wo-new' });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaintenanceRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaintenanceRequestsService);
  });

  const body = { title: 't', category: 'c', priority: 'low' as const };

  it('lists and counts only the schools a school-scoped actor holds', async () => {
    holds(SCHOOL_A);
    await service.list('u1');
    await service.stats('u1');
    const scoped = { tenant_id: TENANT, organization_id: { in: [SCHOOL_A] } };
    expect(prisma.maintenance_requests.findMany.mock.calls[0][0].where).toEqual(
      scoped,
    );
    for (const [arg] of prisma.maintenance_requests.count.mock.calls) {
      expect(arg.where).toMatchObject(scoped);
    }
  });

  it('answers 404 for a work order in another school and writes nothing', async () => {
    holds(SCHOOL_A);
    prisma.maintenance_requests.findFirst.mockResolvedValue(null);
    await expect(
      service.update('u1', 'wo-b', { notes: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.maintenance_requests.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'wo-b',
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL_A] },
      },
    });
    expect(prisma.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('writes an update against the exact school the scoped read found', async () => {
    holds(SCHOOL_A);
    prisma.maintenance_requests.findFirst.mockResolvedValue({
      id: 'wo-a',
      status: 'pending',
      organization_id: SCHOOL_A,
    });
    prisma.maintenance_requests.updateMany.mockResolvedValue({ count: 1 });
    await service.update('u1', 'wo-a', { notes: 'x' });
    expect(
      prisma.maintenance_requests.updateMany.mock.calls[0][0].where,
    ).toEqual({ id: 'wo-a', tenant_id: TENANT, organization_id: SCHOOL_A });
  });

  it('files a new work order under the caller single school', async () => {
    holds(SCHOOL_A);
    await service.create('u1', body);
    expect(
      prisma.maintenance_requests.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL_A });
  });

  it('refuses a work order for a school the actor does not hold (403)', async () => {
    holds(SCHOOL_A);
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_B });
    await expect(
      service.create('u1', { ...body, organization_id: SCHOOL_B }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.maintenance_requests.create).not.toHaveBeenCalled();
  });

  it('refuses a group-root admin with no named school in a multi-school tenant (MAINTENANCE.REQUEST.SCHOOL_REQUIRED)', async () => {
    holds(null);
    prisma.organizations.findMany.mockResolvedValue([
      { id: 'root', parent_organization_id: null },
      { id: SCHOOL_A, parent_organization_id: 'root' },
      { id: SCHOOL_B, parent_organization_id: 'root' },
    ]);
    const attempt = service.create('u1', body);
    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.REQUEST.SCHOOL_REQUIRED' },
    });
    expect(prisma.maintenance_requests.create).not.toHaveBeenCalled();
  });
});
