import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { OrganizationTransferWriteService } from './organization-transfer-write.service';

describe('OrganizationTransferWriteService', () => {
  let service: OrganizationTransferWriteService;
  const prisma = {
    principal_transfer_requests: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user_roles: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationTransferWriteService(prisma as any);
  });

  it('rejects when tenant context missing', async () => {
    await expect(
      service.cancelTransferRequest('r1', ''),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('404s when the request is not in the caller tenant', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue(null);
    await expect(
      service.cancelTransferRequest('r1', 't1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.principal_transfer_requests.findFirst).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 't1' },
    });
  });

  it('cancels a pending request (compare-and-set)', async () => {
    prisma.principal_transfer_requests.findFirst
      .mockResolvedValueOnce({ id: 'r1', status: 'pending' }) // loadOwnRequest
      .mockResolvedValueOnce({ id: 'r1', status: 'cancelled' }); // re-read
    prisma.principal_transfer_requests.updateMany.mockResolvedValue({
      count: 1,
    });
    const res = await service.cancelTransferRequest('r1', 't1');
    expect(res.status).toBe('cancelled');
    expect(prisma.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 't1', status: 'pending' },
      data: expect.objectContaining({ status: 'cancelled' }),
    });
  });

  it('throws 409 when the request was decided concurrently mid-cancel', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
    });
    prisma.principal_transfer_requests.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      service.cancelTransferRequest('r1', 't1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects cancelling a non-pending request', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'approved',
    });
    await expect(
      service.cancelTransferRequest('r1', 't1'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a transfer (no role swap) via the compare-and-set claim', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'f',
      to_principal_id: 't',
    });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    const res = await service.decideTransferRequest('r1', 't1', 'rev', false);
    expect(res).toEqual({ success: true, status: 'rejected' });
    // The status guard is keyed on the source state INSIDE the tx.
    expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 't1', status: 'pending' },
      data: expect.objectContaining({ status: 'rejected' }),
    });
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('approves a transfer and swaps the principal role (winning claim)', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'target-staff' }]),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    const res = await service.decideTransferRequest('r1', 't1', 'rev', true);
    expect(res.status).toBe('approved');
    expect(tx.user_roles.deleteMany).toHaveBeenCalled();
    expect(tx.user_roles.create).toHaveBeenCalledWith({
      data: { user_id: 'to', role: 'principal', tenant_id: 't1' },
    });
  });

  it('rejects approval when the target is not active staff in the caller tenant', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'foreign-target',
    });
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));

    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('409s when a concurrent decision claimed it first (count===0, no role swap)', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    const tx = {
      principal_transfer_requests: {
        // Lost the race: another approve/reject flipped pending between read
        // and this claim.
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_roles: { deleteMany: jest.fn(), create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.user_roles.create).not.toHaveBeenCalled();
  });

  it('translates a unique-constraint collision (P2002) to 409', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role1' });
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects approval when source is not a principal', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    prisma.user_roles.findFirst.mockResolvedValue(null);
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects deciding a request that has already been decided', async () => {
    prisma.principal_transfer_requests.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'approved',
      from_principal_id: 'from',
      to_principal_id: 'to',
    });
    await expect(
      service.decideTransferRequest('r1', 't1', 'rev', true),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
