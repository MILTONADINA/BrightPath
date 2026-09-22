import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MiscBatchOperationsService } from './misc-batch-operations.service';

const USER = 'user-1';
const TENANT = 'tenant-1';

function makeService(
  profile: { tenant_id: string | null } | null = {
    tenant_id: TENANT,
  },
) {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
    batch_operations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({ id: 'op-1', status: 'cancelled' }),
    },
  };
  return {
    service: new MiscBatchOperationsService(prisma as unknown as PrismaService),
    prisma,
  };
}

describe('MiscBatchOperationsService — surviving read/cancel paths', () => {
  it('lists operations scoped to the caller tenant', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findMany.mockResolvedValue([{ id: 'op-1' }]);

    const result = await service.list(USER, {
      type: 'promotion',
      status: 'pending',
    });

    expect(result).toHaveLength(1);
    expect(prisma.batch_operations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          operation_type: 'promotion',
          status: 'pending',
        },
      }),
    );
  });

  it('cancels a still-pending legacy operation', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findFirst.mockResolvedValue({
      id: 'op-1',
      status: 'pending',
    });

    await expect(service.cancel(USER, 'op-1')).resolves.toMatchObject({
      status: 'cancelled',
    });
    expect(prisma.batch_operations.update).toHaveBeenCalledTimes(1);
  });

  it('404s an operation outside the caller tenant', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findFirst.mockResolvedValue(null);

    await expect(service.cancel(USER, 'op-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects cancelling an already-completed operation', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findFirst.mockResolvedValue({
      id: 'op-1',
      status: 'completed',
    });

    await expect(service.cancel(USER, 'op-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
