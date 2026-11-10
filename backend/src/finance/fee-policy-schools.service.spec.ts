import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  FEE_POLICY_SCHOOL_LIMIT,
  FeePolicySchoolsService,
} from './fee-policy-schools.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ORG_B = '66666666-6666-4666-8666-666666666666';

describe('FeePolicySchoolsService (ADR-006 school choices for fee policy drafts)', () => {
  let service: FeePolicySchoolsService;
  const prisma = { schools: { findMany: jest.fn() } };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.schools.findMany.mockResolvedValue([
      { organization_id: ORG_A, name: 'Alpha School' },
    ]);
    const moduleRef = await Test.createTestingModule({
      providers: [
        FeePolicySchoolsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(FeePolicySchoolsService);
  });

  it('lists only the caller own schools for a school-scoped admin, inside the tenant', async () => {
    const result = await service.list(
      { tenantWide: false, organizationIds: [ORG_A] },
      TENANT,
    );

    expect(result).toEqual({
      data: [{ organization_id: ORG_A, name: 'Alpha School' }],
    });
    expect(prisma.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: { in: [ORG_A] },
        }),
        take: FEE_POLICY_SCHOOL_LIMIT,
      }),
    );
  });

  it('does not expose schools outside the caller scope (school-scoped caller with two schools)', async () => {
    await service.list(
      { tenantWide: false, organizationIds: [ORG_A, ORG_B] },
      TENANT,
    );
    const call = prisma.schools.findMany.mock.calls[0][0];
    expect(call.where.organization_id).toEqual({ in: [ORG_A, ORG_B] });
  });

  it('lists every active school in the tenant for a tenant-wide caller', async () => {
    await service.list({ tenantWide: true, organizationIds: [] }, TENANT);
    const call = prisma.schools.findMany.mock.calls[0][0];
    expect(call.where).not.toHaveProperty('organization_id');
    expect(call.where.tenant_id).toBe(TENANT);
  });

  it('excludes archived and inactive schools', async () => {
    await service.list(undefined, TENANT);
    const call = prisma.schools.findMany.mock.calls[0][0];
    expect(call.where.archived_at).toBeNull();
    expect(call.where.OR).toEqual([{ is_active: true }, { is_active: null }]);
  });

  it('returns an empty list without querying when a school-scoped caller holds no school', async () => {
    const result = await service.list(
      { tenantWide: false, organizationIds: [] },
      TENANT,
    );
    expect(result).toEqual({ data: [] });
    expect(prisma.schools.findMany).not.toHaveBeenCalled();
  });
});
