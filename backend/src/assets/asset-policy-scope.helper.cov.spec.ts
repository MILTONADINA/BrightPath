import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertPolicySchool,
  policyListSchoolFilter,
} from './asset-policy-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('policy school scope', () => {
  it('404s a school outside the tenant', async () => {
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertPolicySchool(
        prisma as unknown as PrismaService,
        'tenant-1',
        { tenantWide: true, organizationIds: [] },
        'sch',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('filters a list to one requested school or to the caller leaves', () => {
    expect(
      policyListSchoolFilter(
        { tenantWide: false, organizationIds: ['a'] },
        'sch',
      ),
    ).toEqual({
      organization_id: 'sch',
    });
    expect(
      policyListSchoolFilter({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
    expect(
      policyListSchoolFilter({
        tenantWide: false,
        organizationIds: ['a', 'b'],
      }),
    ).toEqual({
      organization_id: { in: ['a', 'b'] },
    });
  });

  it('403s a school inside the tenant but outside the caller scope', async () => {
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'sch' }) },
    };
    await expect(
      assertPolicySchool(
        prisma as unknown as PrismaService,
        'tenant-1',
        { tenantWide: false, organizationIds: ['other'] },
        'sch',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
