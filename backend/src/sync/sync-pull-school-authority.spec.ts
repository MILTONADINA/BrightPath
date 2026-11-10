import { ForbiddenException } from '@nestjs/common';
import { SyncHelperService } from './sync-helper.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

// FR-028 / ADR-006 / CTO 09:35: a pull names exactly ONE school; the server
// checks the actor's CURRENT authority for it; a multi-school actor pulls one
// pack per school.

const TENANT = 'tenant-1';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SCHOOL_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function service(
  roleRows: Array<{ role: string; organization_id: string | null }>,
  schoolsInTenant: string[] = [SCHOOL_A, SCHOOL_B],
) {
  const prisma = withOperationDefaults(
    {
      organizations: {
        findFirst: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(
            schoolsInTenant.includes(where.id) ? { id: where.id } : null,
          ),
        ),
      },
    },
    roleRows,
  );
  return { helper: new SyncHelperService(prisma), prisma };
}

describe('FR-028 resolvePullScope names exactly one school', () => {
  it('FR-028: an actor with a role in the school gets a scope of exactly that one school', async () => {
    const { helper } = service([
      { role: 'teacher', organization_id: SCHOOL_A },
    ]);

    await expect(
      helper.resolvePullScope(TENANT, 'user-1', SCHOOL_A),
    ).resolves.toEqual({ tenantWide: false, organizationIds: [SCHOOL_A] });
  });

  it('FR-028: a multi-school actor pulls one pack per school, never a sorted set of both', async () => {
    const { helper } = service([
      { role: 'teacher', organization_id: SCHOOL_A },
      { role: 'teacher', organization_id: SCHOOL_B },
    ]);

    const a = await helper.resolvePullScope(TENANT, 'user-1', SCHOOL_A);
    const b = await helper.resolvePullScope(TENANT, 'user-1', SCHOOL_B);

    expect(a.organizationIds).toEqual([SCHOOL_A]);
    expect(b.organizationIds).toEqual([SCHOOL_B]);
  });

  it('FR-028: a school the actor holds no role in is refused 403', async () => {
    const { helper } = service([
      { role: 'teacher', organization_id: SCHOOL_A },
    ]);

    await expect(
      helper.resolvePullScope(TENANT, 'user-1', SCHOOL_B),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('FR-028: a tenant-wide actor is still narrowed to the one named school', async () => {
    const { helper } = service([{ role: 'admin', organization_id: null }]);

    await expect(
      helper.resolvePullScope(TENANT, 'admin-1', SCHOOL_B),
    ).resolves.toEqual({ tenantWide: false, organizationIds: [SCHOOL_B] });
  });

  it('FR-028: a school outside the tenant is the same 403 as an unauthorized school (no existence oracle)', async () => {
    const { helper, prisma } = service([
      { role: 'admin', organization_id: null },
    ]);

    const outside = await helper
      .resolvePullScope(TENANT, 'admin-1', SCHOOL_C)
      .catch((e: unknown) => e);

    expect(outside).toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: SCHOOL_C, tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('FR-028: an actor with no role rows at all (fail closed) is refused', async () => {
    const { helper } = service([]);

    await expect(
      helper.resolvePullScope(TENANT, 'nobody', SCHOOL_A),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
