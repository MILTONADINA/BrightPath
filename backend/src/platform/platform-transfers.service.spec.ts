import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PlatformTransfersService } from './platform-transfers.service';

/**
 * reviewTransferRequest TOCTOU: the pending check is advisory; the status flip
 * is a compare-and-set INSIDE the tx (updateMany where status:'pending').
 * count===0 -> 409 BEFORE the principal role swap, so a double-review can never
 * race the role assignment.
 */
describe('PlatformTransfersService.reviewTransferRequest (TOCTOU CAS)', () => {
  let service: PlatformTransfersService;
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
      service.reviewTransferRequest('r1', 'approve', 'rev'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects reviewing an already-reviewed request (advisory pre-check)', async () => {
    prisma.principal_transfer_requests.findUnique.mockResolvedValue({
      id: 'r1',
      status: 'approved',
    });
    await expect(
      service.reviewTransferRequest('r1', 'approve', 'rev'),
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
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    const res = await service.reviewTransferRequest('r1', 'approve', 'rev');
    expect(res.status).toBe('approved');
    // CAS guard keyed on the pending source state.
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', status: 'pending' },
      data: expect.objectContaining({ status: 'approved' }),
    });
    expect(tx.user_roles.create).toHaveBeenCalledWith({
      data: { user_id: 'to', role: 'principal', tenant_id: 't1' },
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
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.reviewTransferRequest('r1', 'approve', 'rev'),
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
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.reviewTransferRequest('r1', 'approve', 'rev'),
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
