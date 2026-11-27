import { BadRequestException } from '@nestjs/common';
import {
  resolveTransferablePrincipalAssignment,
  transferResolvedPrincipalAssignment,
} from './principal-transfer-role.helper';
import {
  authorityBumps,
  authoritySinkTx,
} from './authority-sink-tx.spec-helper';

describe('principal transfer role helpers', () => {
  it.each([
    ['principal', 'principal-row'],
    ['tvet_principal', 'tvet-row'],
  ] as const)('resolves the exact %s assignment', async (role, id) => {
    const prisma = {
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id,
          role,
          organization_id: 'org-1',
        }),
      },
    };

    const out = await resolveTransferablePrincipalAssignment(
      prisma as never,
      'tenant-1',
      'source-user',
    );

    expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'source-user',
        tenant_id: 'tenant-1',
        role: { in: ['principal', 'tvet_principal'] },
      },
      select: { id: true, role: true, organization_id: true },
      orderBy: [{ role: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
    });
    expect(out).toEqual({ id, role, organization_id: 'org-1' });
  });

  it('rejects a deputy row even if a faulty database mock returns it', async () => {
    const prisma = {
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'deputy-row',
          role: 'deputy_principal',
          organization_id: 'org-1',
        }),
      },
    };

    await expect(
      resolveTransferablePrincipalAssignment(
        prisma as never,
        'tenant-1',
        'deputy-user',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
  });

  it('moves exactly one tagged assignment and preserves its role and organization', async () => {
    const tx = {
      // Feature 42 FR-016 / feature 36 FR-003 sinks; other raw reads answer
      // the active target staff membership.
      ...authoritySinkTx([{ id: 'active-target-staff' }]),
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'new-role-row' }),
      },
    };

    await transferResolvedPrincipalAssignment(
      tx as never,
      'tenant-1',
      'source-user',
      'target-user',
      {
        id: 'tvet-role-row',
        role: 'tvet_principal',
        organization_id: 'tvet-org',
      },
    );

    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.deleteMany.mock.calls[0][0].where).toEqual({
      id: 'tvet-role-row',
      user_id: 'source-user',
      tenant_id: 'tenant-1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create.mock.calls[0][0].data).toEqual({
      user_id: 'target-user',
      tenant_id: 'tenant-1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
    // FR-016: the source principal's tenant-scope elevations end ...
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          user_id: 'source-user',
          revoked_at: null,
        },
      }),
    );
    // ... and FR-003: its authority generation is bumped in the same tx.
    expect(authorityBumps(tx)).toEqual([
      expect.objectContaining({
        tenant_id: 'tenant-1',
        resource_id: 'source-user',
      }),
    ]);
  });

  it('aborts without granting when the exact source row changed concurrently', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'active-target-staff' }]),
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
      },
    };

    await expect(
      transferResolvedPrincipalAssignment(
        tx as never,
        'tenant-1',
        'source-user',
        'target-user',
        {
          id: 'vanished-principal-role',
          role: 'principal',
          organization_id: null,
        },
      ),
    ).rejects.toThrow('Source principal role changed');
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create).toHaveBeenCalledTimes(0);
  });
});
