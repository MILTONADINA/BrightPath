import { deleteRoleContextWithContinuity } from './role-context-delete.helper';
import { endTenantAssuranceInTransaction } from '../security/factor-removal-revocation.helper';
import {
  assertOwnerRemainsAfterRoleRemoval,
  isCanonicalOwnerRole,
} from './tenant-owner-continuity.guard';
import {
  bumpPrincipalAuthority,
  principalOfRoleRow,
} from '../tenancy-lifecycle/authority-generation-bump.helper';

jest.mock('../security/factor-removal-revocation.helper', () => ({
  endTenantAssuranceInTransaction: jest.fn(),
}));
jest.mock('./tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterRoleRemoval: jest.fn(),
  isCanonicalOwnerRole: jest.fn(),
}));
jest.mock('../tenancy-lifecycle/authority-generation-bump.helper', () => ({
  bumpPrincipalAuthority: jest.fn(),
  principalOfRoleRow: jest.fn(),
}));

describe('deleteRoleContextWithContinuity success path', () => {
  const tx = {
    user_roles: { findFirst: jest.fn(), deleteMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const where = {
    id: 'rc1',
    tenant_id: 't1',
    role: 'owner',
    organization_id: null,
  };

  beforeEach(() => jest.clearAllMocks());

  it('checks owner continuity, deletes the scoped row, ends assurance and bumps authority', async () => {
    (isCanonicalOwnerRole as jest.Mock).mockReturnValue(true);
    tx.user_roles.findFirst.mockResolvedValue({ user_id: 'u9' });
    tx.user_roles.deleteMany.mockResolvedValue({ count: 1 });
    (principalOfRoleRow as jest.Mock).mockResolvedValue('p9');

    await expect(
      deleteRoleContextWithContinuity(prisma as never, 't1', 'rc1', {
        role: 'owner',
        organizationId: null,
      }),
    ).resolves.toEqual({ success: true });

    expect(assertOwnerRemainsAfterRoleRemoval).toHaveBeenCalledWith(
      tx,
      't1',
      'rc1',
    );
    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({ where });
    expect(endTenantAssuranceInTransaction).toHaveBeenCalledWith(tx, {
      userId: 'u9',
      tenantId: 't1',
    });
    expect(bumpPrincipalAuthority).toHaveBeenCalledWith(tx, {
      tenantId: 't1',
      principalId: 'p9',
      reason: 'ROLE',
      actorUserId: null,
    });
  });

  it('skips continuity, assurance end and bump when the role is not an owner and has no holder', async () => {
    (isCanonicalOwnerRole as jest.Mock).mockReturnValue(false);
    tx.user_roles.findFirst.mockResolvedValue(null);
    tx.user_roles.deleteMany.mockResolvedValue({ count: 1 });
    (principalOfRoleRow as jest.Mock).mockResolvedValue(null);

    await deleteRoleContextWithContinuity(prisma as never, 't1', 'rc1', {
      role: 'teacher',
      organizationId: null,
    });

    expect(assertOwnerRemainsAfterRoleRemoval).not.toHaveBeenCalled();
    expect(endTenantAssuranceInTransaction).not.toHaveBeenCalled();
    expect(bumpPrincipalAuthority).not.toHaveBeenCalled();
  });
});
