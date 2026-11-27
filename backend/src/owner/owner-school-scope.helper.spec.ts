import { NotFoundException } from '@nestjs/common';
import { ownerSchoolScopeWhere } from './owner-school-scope.helper';

function prismaWith(org: { id: string; type: string } | null) {
  const findFirst = jest.fn().mockResolvedValue(org);
  return { prisma: { organizations: { findFirst } } as never, findFirst };
}

describe('ownerSchoolScopeWhere', () => {
  it('looks the organization up by id AND tenant (service role bypasses RLS)', async () => {
    const { prisma, findFirst } = prismaWith({ id: 'o1', type: 'school' });
    await ownerSchoolScopeWhere(prisma, 'o1', 't1');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't1' },
      select: { id: true, type: true },
    });
  });

  it('throws NotFound for an organization outside the tenant', async () => {
    const { prisma } = prismaWith(null);
    await expect(ownerSchoolScopeWhere(prisma, 'o1', 't2')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('scopes a group root to the profiles of its direct school leaves, tenant-pinned on both sides', async () => {
    const { prisma } = prismaWith({ id: 'g1', type: 'group' });
    await expect(ownerSchoolScopeWhere(prisma, 'g1', 't1')).resolves.toEqual({
      tenant_id: 't1',
      organizations: {
        is: { tenant_id: 't1', parent_organization_id: 'g1', type: 'school' },
      },
    });
  });

  it('scopes a standalone/leaf organization to its own paired profile', async () => {
    const { prisma } = prismaWith({ id: 'o1', type: 'school' });
    await expect(ownerSchoolScopeWhere(prisma, 'o1', 't1')).resolves.toEqual({
      tenant_id: 't1',
      organization_id: 'o1',
    });
  });
});
