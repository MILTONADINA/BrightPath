import { NotFoundException } from '@nestjs/common';
import { deleteRoleContextWithContinuity } from './role-context-delete.helper';

describe('deleteRoleContextWithContinuity', () => {
  it('fails closed when a tenant-scoped delete changes no role row', async () => {
    const transactionClient = {
      user_roles: {
        // The holder lookups (feature 42 FR-016 / feature 36 FR-003) find no row.
        findFirst: jest.fn().mockResolvedValue(null),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma = {
      $transaction: jest.fn(
        async (callback: (tx: typeof transactionClient) => Promise<unknown>) =>
          callback(transactionClient),
      ),
    };

    await expect(
      deleteRoleContextWithContinuity(
        prisma as never,
        'tenant-scoped-delete',
        'role-context-missing',
        { role: 'teacher', organizationId: 'school-a' },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(transactionClient.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'role-context-missing',
        tenant_id: 'tenant-scoped-delete',
        role: 'teacher',
        organization_id: 'school-a',
      },
    });
  });
});
