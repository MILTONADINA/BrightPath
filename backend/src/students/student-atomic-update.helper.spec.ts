import { PrismaService } from '../prisma/prisma.service';
import { updateActiveStudentAtomically } from './student-atomic-update.helper';

// students.organization_id is REQUIRED: a NULL branch makes Prisma reject the
// query (HTTP 500). An empty scope must match nothing, never the tenant.
function prismaWith(updated: unknown[]) {
  const updateManyAndReturn = jest.fn().mockResolvedValue(updated);
  const client: Record<string, unknown> = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    students: { updateManyAndReturn },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  // The interactive transaction runs its callback on the same client.
  client.$transaction = (fn: (tx: unknown) => unknown) => fn(client);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    client,
  );
  return { prisma, updateManyAndReturn };
}

describe('updateActiveStudentAtomically school scope', () => {
  it('predicates tenant and the school set without a NULL branch', async () => {
    const { prisma, updateManyAndReturn } = prismaWith([{ id: 's-1' }]);
    await updateActiveStudentAtomically(prisma, 's-1', {}, 'user-1', {
      tenantWide: false,
      organizationIds: ['school-a'],
    });
    expect(updateManyAndReturn.mock.calls[0][0].where).toEqual({
      id: 's-1',
      tenant_id: 'tenant-1',
      deleted_at: null,
      organization_id: { in: ['school-a'] },
    });
  });

  it('matches nothing for an empty scope and adds no filter for tenant-wide', async () => {
    const empty = prismaWith([{ id: 's-1' }]);
    await updateActiveStudentAtomically(empty.prisma, 's-1', {}, 'user-1', {
      tenantWide: false,
      organizationIds: [],
    });
    expect(empty.updateManyAndReturn.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: { in: [] },
    });
    const wide = prismaWith([{ id: 's-1' }]);
    await updateActiveStudentAtomically(wide.prisma, 's-1', {}, 'user-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(wide.updateManyAndReturn.mock.calls[0][0].where).toEqual({
      id: 's-1',
      tenant_id: 'tenant-1',
      deleted_at: null,
    });
  });
});
