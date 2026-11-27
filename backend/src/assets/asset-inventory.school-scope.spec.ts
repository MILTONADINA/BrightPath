import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AssetInventoryService } from './asset-inventory.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-014 (BP-BLUEPRINT-0755-001): every inventory query and write predicates
 * tenant AND school leaf, because Prisma runs as service_role and bypasses RLS.
 * A group-root (tenant-wide) administrator reaches a school only by naming it;
 * a school-scoped actor never reaches another school's stock.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

describe('FR-014 BP-BLUEPRINT-0755-001: inventory school scope', () => {
  let service: AssetInventoryService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn(), findMany: jest.fn() },
    inventory_items: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const asSchoolAdmin = (...orgs: Array<string | null>) =>
    prisma.user_roles.findMany.mockResolvedValue(
      orgs.map((organization_id) => ({ role: 'admin', organization_id })),
    );

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.inventory_items.findMany.mockResolvedValue([]);
    prisma.inventory_items.count.mockResolvedValue(0);
    prisma.inventory_items.create.mockResolvedValue({ id: 'inv-new' });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssetInventoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AssetInventoryService);
  });

  it('lists only the schools a school-scoped actor holds', async () => {
    asSchoolAdmin(SCHOOL_A);
    await service.list('user-1');
    const where = prisma.inventory_items.findMany.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
  });

  it('shows a tenant-wide grant every school of the tenant, still tenant-predicated', async () => {
    asSchoolAdmin(null);
    await service.list('user-1');
    expect(prisma.inventory_items.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
    });
  });

  it('answers 404 for an item in another school and never updates or deletes it', async () => {
    asSchoolAdmin(SCHOOL_A);
    prisma.inventory_items.findFirst.mockResolvedValue(null);
    await expect(
      service.update('inv-b', { quantity: 1 }, 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('inv-b', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.inventory_items.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'inv-b',
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL_A] },
      },
    });
    expect(prisma.inventory_items.update).not.toHaveBeenCalled();
    expect(prisma.inventory_items.deleteMany).not.toHaveBeenCalled();
  });

  it('files a new item under the caller single school without trusting the body', async () => {
    asSchoolAdmin(SCHOOL_A);
    await service.create({ item_name: 'Chalk' }, 'user-1');
    expect(prisma.inventory_items.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
  });

  it('refuses to file an item under a school the actor does not hold (403)', async () => {
    asSchoolAdmin(SCHOOL_A);
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL_B });
    await expect(
      service.create({ item_name: 'Chalk', organization_id: SCHOOL_B }, 'u1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.inventory_items.create).not.toHaveBeenCalled();
  });

  it('refuses a school outside the tenant as not found', async () => {
    asSchoolAdmin(SCHOOL_A);
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      service.create({ item_name: 'Chalk', organization_id: 'foreign' }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign', tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('refuses a group-root admin with no named school in a multi-school tenant (ASSET.INVENTORY.SCHOOL_REQUIRED)', async () => {
    asSchoolAdmin(null);
    prisma.organizations.findMany.mockResolvedValue([
      { id: 'root', parent_organization_id: null },
      { id: SCHOOL_A, parent_organization_id: 'root' },
      { id: SCHOOL_B, parent_organization_id: 'root' },
    ]);
    const attempt = service.create({ item_name: 'Chalk' }, 'user-1');
    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'ASSET.INVENTORY.SCHOOL_REQUIRED' },
    });
    expect(prisma.inventory_items.create).not.toHaveBeenCalled();
  });

  it('files under the only leaf school of a one-school tenant', async () => {
    asSchoolAdmin(null);
    prisma.organizations.findMany.mockResolvedValue([
      { id: 'root', parent_organization_id: null },
      { id: SCHOOL_A, parent_organization_id: 'root' },
    ]);
    await service.create({ item_name: 'Chalk' }, 'user-1');
    expect(prisma.inventory_items.create.mock.calls[0][0].data).toMatchObject({
      organization_id: SCHOOL_A,
    });
  });
});
