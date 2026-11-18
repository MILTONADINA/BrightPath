import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmploymentPolicyService } from './employment-policy.service';

const dto = {
  organization_id: 'org1',
  jurisdiction: 'KE',
  policy_kind: 'leave',
  rules: { annual: { days: 10 } },
  effective_from: '2026-02-01',
} as never;
const school = { tenantWide: false, organizationIds: ['org1'] };

function setup() {
  const tx = {
    employment_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn((a: { data: unknown }) => Promise.resolve(a.data)),
    },
  };
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org1' }) },
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { tx, prisma, svc: new EmploymentPolicyService(prisma as never) };
}

describe('EmploymentPolicyService.publish', () => {
  it('refuses an actor whose roles do not cover the school, before any query', async () => {
    const { prisma, svc } = setup();
    await expect(
      svc.publish(
        't1',
        { tenantWide: false, organizationIds: ['other'] },
        dto,
        'u1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('predicates the school lookup on the tenant and rejects an unknown school', async () => {
    const { prisma, svc } = setup();
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(svc.publish('t1', school, dto, 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org1', tenant_id: 't1' },
      select: { id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('publishes version 1 serializably with the policy rows scoped to tenant and school', async () => {
    const { tx, prisma, svc } = setup();
    const out = await svc.publish('t1', school, dto, 'u1');
    expect(
      tx.employment_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      jurisdiction: 'KE',
      policy_kind: 'leave',
    });
    expect(out).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      version_no: 1,
      created_by: 'u1',
      effective_from: new Date('2026-02-01T00:00:00.000Z'),
    });
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('appends the next version after the latest', async () => {
    const { tx, svc } = setup();
    tx.employment_policy_versions.findFirst.mockResolvedValue({
      version_no: 4,
    });
    await expect(svc.publish('t1', school, dto, 'u1')).resolves.toMatchObject({
      version_no: 5,
    });
  });

  it('maps a version-number race to a conflict and rethrows other failures', async () => {
    const { prisma, svc } = setup();
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      }),
    );
    await expect(svc.publish('t1', school, dto, 'u1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    const boom = new Error('db');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(svc.publish('t1', school, dto, 'u1')).rejects.toBe(boom);
  });
});
