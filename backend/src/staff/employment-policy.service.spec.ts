import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmploymentPolicyService } from './employment-policy.service';

describe('EmploymentPolicyService.publish (feature-16 FR-022)', () => {
  const dto = {
    organization_id: 'org-1',
    jurisdiction: 'KE',
    policy_kind: 'notice',
    rules: { notice_days: 30 },
    effective_from: '2026-01-01',
  } as any;
  const scope = { tenantWide: false, organizationIds: ['org-1'] };

  function setup(latest: { version_no: number } | null = null) {
    const tx = {
      employment_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(latest),
        create: jest
          .fn()
          .mockImplementation(({ data }) => ({ id: 'p-1', ...data })),
      },
    };
    const prisma = {
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      },
      $transaction: jest.fn().mockImplementation((fn) => fn(tx)),
    };
    return { prisma, tx, service: new EmploymentPolicyService(prisma as any) };
  }

  it('appends version 1 for a first policy, tenant- and school-scoped, serializable', async () => {
    const { prisma, tx, service } = setup();
    const row = await service.publish('tenant-1', scope, dto, 'actor-1');
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(
      tx.employment_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      jurisdiction: 'KE',
      policy_kind: 'notice',
    });
    expect(row).toMatchObject({
      tenant_id: 'tenant-1',
      version_no: 1,
      created_by: 'actor-1',
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
    });
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('increments past the latest version', async () => {
    const { service } = setup({ version_no: 4 });
    await expect(
      service.publish('tenant-1', scope, dto, 'a'),
    ).resolves.toMatchObject({
      version_no: 5,
    });
  });

  it('refuses a school outside the actor scope before any read', async () => {
    const { prisma, service } = setup();
    await expect(
      service.publish(
        'tenant-1',
        { tenantWide: false, organizationIds: ['org-2'] },
        dto,
        'a',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a school not found in the tenant', async () => {
    const { prisma, service } = setup();
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(service.publish('tenant-1', scope, dto, 'a')).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps a concurrent unique-version collision to 409', async () => {
    const { prisma, service } = setup();
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(service.publish('tenant-1', scope, dto, 'a')).rejects.toThrow(
      ConflictException,
    );
  });

  it('rethrows other errors unchanged', async () => {
    const { prisma, service } = setup();
    const boom = new Prisma.PrismaClientKnownRequestError('x', {
      code: 'P2034',
      clientVersion: 'x',
    });
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.publish('tenant-1', scope, dto, 'a')).rejects.toBe(
      boom,
    );
  });
});
