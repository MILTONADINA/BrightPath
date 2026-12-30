import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  findPolicyVersion,
  listPolicyVersions,
} from './assessment-policy-read.helper';
import * as structure from './academic-structure.helper';

jest.mock('./academic-structure.helper', () => {
  const actual = jest.requireActual('./academic-structure.helper');
  return {
    ...actual,
    assertSchoolInScope: jest.fn(),
    toPolicyVersionDto: jest.fn((row: { id: string }) => ({ dto: row.id })),
  };
});

describe('assessment-policy-read.helper', () => {
  let prisma: {
    assessment_policy_versions: { findMany: jest.Mock; findFirst: jest.Mock };
    organizations: { findFirst: jest.Mock };
  };
  beforeEach(() => {
    jest.clearAllMocks();
    (structure.assertSchoolInScope as jest.Mock).mockReset();
    prisma = {
      assessment_policy_versions: { findMany: jest.fn(), findFirst: jest.fn() },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      },
    };
  });

  it('lists versions with tenant+school predicates, cursor and keyset paging', async () => {
    prisma.assessment_policy_versions.findMany.mockResolvedValue([
      { id: 'a', version: 5 },
      { id: 'b', version: 4 },
    ]);
    const out = await listPolicyVersions(
      prisma as never,
      { organization_id: 'org-1', limit: 1, cursor: '6' } as never,
      undefined,
      't1',
    );
    const arg = prisma.assessment_policy_versions.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 't1',
      organization_id: 'org-1',
      version: { lt: 6 },
    });
    expect(arg.take).toBe(2);
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: 't1' },
      select: { id: true },
    });
    expect(out).toMatchObject({
      has_more: true,
      next_cursor: '5',
      items: [{ dto: 'a' }],
    });
  });

  it('defaults the limit and omits the cursor predicate', async () => {
    prisma.assessment_policy_versions.findMany.mockResolvedValue([]);
    await listPolicyVersions(
      prisma as never,
      { organization_id: 'org-1' } as never,
      undefined,
      't1',
    );
    const arg = prisma.assessment_policy_versions.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: 't1', organization_id: 'org-1' });
    expect(arg.take).toBe(26);
  });

  it('hides a school that is not in the tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      listPolicyVersions(
        prisma as never,
        { organization_id: 'org-x' } as never,
        undefined,
        't1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.assessment_policy_versions.findMany).not.toHaveBeenCalled();
  });

  it('propagates an out-of-scope school denial', async () => {
    (structure.assertSchoolInScope as jest.Mock).mockImplementation(() => {
      throw new ForbiddenException();
    });
    await expect(
      listPolicyVersions(
        prisma as never,
        { organization_id: 'org-1' } as never,
        { organizationIds: [] } as never,
        't1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('finds a version by id scoped to the tenant and checks school scope', async () => {
    prisma.assessment_policy_versions.findFirst.mockResolvedValue({
      id: 'v1',
      organization_id: 'org-1',
    });
    const scope = { organizationIds: ['org-1'] } as never;
    await expect(
      findPolicyVersion(prisma as never, 'v1', scope, 't1'),
    ).resolves.toEqual({ dto: 'v1' });
    expect(
      prisma.assessment_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'v1', tenant_id: 't1' });
    expect(structure.assertSchoolInScope).toHaveBeenCalledWith(scope, 'org-1');
  });

  it('throws not-found when the version is missing', async () => {
    prisma.assessment_policy_versions.findFirst.mockResolvedValue(null);
    await expect(
      findPolicyVersion(prisma as never, 'v1', undefined, 't1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
