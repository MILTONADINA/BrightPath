import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PlatformTransfersService } from './platform-transfers.service';

/**
 * Feature 42 FR-016: a principal role removal ends the source principal's
 * tenant assurance (session elevations + sessions) inside the same
 * transaction, so every tx that swaps a role must carry those models.
 */
function assuranceTx() {
  return {
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
}

/**
 * FR-003 authority-generation bump and the BFF-storage probe run raw SQL in
 * the same transaction; every other raw read is answered by `inner`.
 */
function assuranceRaw(inner: jest.Mock): jest.Mock {
  return jest.fn(
    (query: { strings?: readonly string[] }, ...rest: unknown[]) => {
      const text = (query?.strings ?? []).join('?');
      if (text.includes('authority_generations'))
        return Promise.resolve([{ generation: 1n }]);
      if (text.includes('to_regclass') || text.includes('to_regprocedure')) {
        return Promise.resolve([{ installed: false }]);
      }
      return inner(query, ...rest);
    },
  );
}

/**
 * reviewTransferRequest TOCTOU: the pending check is advisory; the status flip
 * is a compare-and-set INSIDE the tx (updateMany where status:'pending').
 * count===0 -> 409 BEFORE the principal role swap, so a double-review can never
 * race the role assignment.
 */
describe('PlatformTransfersService.reviewTransferRequest (TOCTOU CAS)', () => {
  let service: PlatformTransfersService;
  const principalAssignment = {
    id: 'principal-role-not-deputy',
    role: 'principal',
    organization_id: 'org-1',
  };
  const prisma = {
    principal_transfer_requests: { findUnique: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PlatformTransfersService(prisma as any);
  });

  it('404s when the request does not exist', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue(null);
    await expect(
      service.reviewTransferRequest('r1', 't1', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s and opens no transaction when the request belongs to another tenant', async () => {
    // Same id, different tenant: the lookup is predicated on { id, tenant_id },
    // so the foreign row is never returned and existence is not revealed.
    prisma.principal_transfer_requests.findUnique.mockImplementation(
      async ({ where }: { where: { id: string; tenant_id: string } }) =>
        where.id === 'r1' && where.tenant_id === 'tenant-a'
          ? {
              id: 'r1',
              status: 'pending',
              tenant_id: 'tenant-a',
              from_principal_id: 'from',
              to_principal_id: 'to',
              reason: 'promotion',
            }
          : null,
    );

    await expect(
      service.reviewTransferRequest('r1', 'tenant-b', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.principal_transfer_requests.findUnique).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 'tenant-b' },
      omit: { school_id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
  });

  it('rejects reviewing an already-reviewed request (advisory pre-check)', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'approved',
    });
    await expect(
      service.reviewTransferRequest('r1', 't1', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('approves and swaps the principal role on a winning claim', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'from',
      to_principal_id: 'to',
      reason: 'promotion',
    });
    prisma.user_roles.findFirst.mockResolvedValue(principalAssignment);
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'target-principal-role' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const res = await service.reviewTransferRequest(
      'r1',
      't1',
      'approve',
      'rev',
    );
    expect(res).toEqual({
      success: true,
      status: 'approved',
      message: 'Transfer approved - principal role has been transferred',
    });
    // Feature 42 FR-016: the source principal's tenant assurance ends in the same tx.
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          user_id: 'from',
          revoked_at: null,
        }),
      }),
    );
    // CAS guard keyed on the pending source state.
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'r1',
        tenant_id: 't1',
        from_principal_id: 'from',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'activating' }),
    });
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 't1', status: 'activating' },
      data: expect.objectContaining({ status: 'approved' }),
    });
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'principal-role-not-deputy',
        user_id: 'from',
        tenant_id: 't1',
        role: 'principal',
        organization_id: 'org-1',
      },
    });
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create).toHaveBeenCalledWith({
      data: {
        user_id: 'to',
        role: 'principal',
        tenant_id: 't1',
        organization_id: 'org-1',
      },
    });
    expect(prisma.principal_transfer_requests.findUnique).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 't1' },
      omit: { school_id: true },
    });
  });

  it('rejects a deputy-principal-only source without opening a transaction', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'deputy-request',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'deputy-only',
      to_principal_id: 'to',
      reason: 'invalid promotion',
    });
    prisma.user_roles.findFirst.mockResolvedValue({
      id: 'deputy-role-row',
      role: 'deputy_principal',
      organization_id: 'org-1',
    });
    const illicitTx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'illicit-principal-grant' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(illicitTx));

    await expect(
      service.reviewTransferRequest('deputy-request', 't1', 'approve', 'rev'),
    ).rejects.toThrow('Source user is not currently a principal');

    expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(0);
  });

  it('preserves a TVET principal role and organization scope', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'tvet-request',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'tvet-from',
      to_principal_id: 'tvet-to',
      reason: 'handover',
    });
    prisma.user_roles.findFirst.mockResolvedValue({
      id: 'tvet-role-row',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'new-tvet-role' }),
      },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const out = await service.reviewTransferRequest(
      'tvet-request',
      't1',
      'approve',
      'reviewer',
    );

    expect(out).toEqual({
      success: true,
      status: 'approved',
      message: 'Transfer approved - principal role has been transferred',
    });
    expect(tx.user_roles.deleteMany).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.deleteMany.mock.calls[0][0].where).toEqual({
      id: 'tvet-role-row',
      user_id: 'tvet-from',
      tenant_id: 't1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
    expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
    expect(tx.user_roles.create.mock.calls[0][0].data).toEqual({
      user_id: 'tvet-to',
      tenant_id: 't1',
      role: 'tvet_principal',
      organization_id: 'tvet-org',
    });
  });

  it('409s when a concurrent review claimed it first (count===0, no role swap)', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'from',
      to_principal_id: 'to',
      reason: 'promotion',
    });
    prisma.user_roles.findFirst.mockResolvedValue(principalAssignment);
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: assuranceRaw(
        jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      ),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.reviewTransferRequest('r1', 't1', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(ConflictException);
    // The role swap must never run after a lost claim.
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('rejects an approval when the target is not active staff in the request tenant', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'from',
      to_principal_id: 'foreign-target',
      reason: 'promotion',
    });
    prisma.user_roles.findFirst.mockResolvedValue(principalAssignment);
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      $queryRaw: assuranceRaw(
        jest
          .fn()
          .mockResolvedValueOnce([{ is_future: false }])
          .mockResolvedValueOnce([{ id: 'school-claimed' }])
          .mockResolvedValueOnce([]),
      ),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.reviewTransferRequest('r1', 't1', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('rejects (no role swap) via the compare-and-set claim', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      tenant_id: 't1',
      from_principal_id: 'from',
      to_principal_id: 'to',
      reason: 'x',
    });
    const tx = {
      ...assuranceTx(),
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const res = await service.reviewTransferRequest('r1', 'reject', 'rev');
    expect(res.status).toBe('rejected');
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });
});
