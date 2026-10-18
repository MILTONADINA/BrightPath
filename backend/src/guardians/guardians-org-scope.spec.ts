import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { GuardiansService } from './guardians.service';
import { GuardiansLinksService } from './guardians-links.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-003 — GET /guardians is documented as "List all guardians for an
 * organization" and accepts organizationId; the service discarded it and
 * filtered on tenant_id alone, so a two-school tenant served every other
 * school's guardian directory behind a school-scoped label.
 */
describe('GuardiansService.findAll organization scope (INV-TENANCY-003)', () => {
  const ORG_A = '11111111-1111-4111-8111-111111111111';
  const ORG_B = '22222222-2222-4222-8222-222222222222';
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

  let service: GuardiansService;
  const prisma = {
    guardians: { findMany: jest.fn(), count: jest.fn() },
    student_guardians: {},
    students: {},
    organizations: { count: jest.fn(), findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.guardians.findMany.mockResolvedValue([]);
    prisma.guardians.count.mockResolvedValue(0);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GuardiansService,
        GuardiansLinksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GuardiansService);
  });

  const listArgs = () => prisma.guardians.findMany.mock.calls[0][0];

  it('filters guardians through students.organization_id for the requested school', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: ORG_A });

    await service.findAll('tenant-1', ORG_A, {}, TENANT_WIDE);

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: ORG_A, tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(listArgs().where).toEqual({
      tenant_id: 'tenant-1',
      student_guardians: {
        some: {
          tenant_id: 'tenant-1',
          students: {
            tenant_id: 'tenant-1',
            organization_id: ORG_A,
            deleted_at: null,
          },
        },
      },
    });
    // The nested link list is scoped too — an org-labelled row must not carry
    // links to another school's students.
    expect(listArgs().select.student_guardians.where).toEqual({
      students: {
        tenant_id: 'tenant-1',
        organization_id: ORG_A,
        deleted_at: null,
      },
    });
  });

  it('never returns another tenant organization: unknown and foreign ids answer alike', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);

    await expect(
      service.findAll('tenant-1', ORG_B, {}, TENANT_WIDE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.guardians.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when a multi-organization tenant sends no scope', async () => {
    prisma.organizations.count.mockResolvedValue(2);

    await expect(
      service.findAll('tenant-1', undefined, {}, TENANT_WIDE),
    ).rejects.toMatchObject({
      response: { code: 'ORGANIZATION_SCOPE_REQUIRED' },
    });
    expect(prisma.guardians.findMany).not.toHaveBeenCalled();
  });

  it('keeps the tenant-wide list for a single-organization tenant', async () => {
    prisma.organizations.count.mockResolvedValue(1);

    await service.findAll('tenant-1', undefined, {}, TENANT_WIDE);

    expect(listArgs().where).toEqual({ tenant_id: 'tenant-1' });
    expect(listArgs().select.student_guardians.where).toBeUndefined();
  });

  it('treats a blank organizationId as "no scope supplied"', async () => {
    prisma.organizations.count.mockResolvedValue(1);

    await service.findAll('tenant-1', '   ', {}, TENANT_WIDE);

    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(listArgs().where).toEqual({ tenant_id: 'tenant-1' });
  });

  it('rejects a non-UUID organizationId with 400 rather than a Prisma 500', async () => {
    await expect(
      service.findAll('tenant-1', 'not-a-uuid', {}, TENANT_WIDE),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('still clamps the sensitive PII columns while scoped', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: ORG_A });

    await service.findAll('tenant-1', ORG_A, {}, TENANT_WIDE);

    const select = listArgs().select;
    expect(select.national_id).toBeUndefined();
    expect(select.employer).toBeUndefined();
    expect(select.work_phone).toBeUndefined();
    expect(select.occupation).toBe(true);
  });
});
