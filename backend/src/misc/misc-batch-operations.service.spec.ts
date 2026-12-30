import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MiscBatchOperationsService } from './misc-batch-operations.service';

const TENANT = 'tenant-1';

const SCOPE = { tenantWide: true, organizationIds: [] as string[] };

function makeService() {
  const prisma = {
    batch_operations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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

    const result = await service.list(TENANT, SCOPE, {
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
    prisma.batch_operations.findFirst
      .mockResolvedValueOnce({ id: 'op-1', status: 'pending' })
      .mockResolvedValueOnce({ id: 'op-1', status: 'cancelled' });

    await expect(service.cancel(TENANT, SCOPE, 'op-1')).resolves.toMatchObject({
      status: 'cancelled',
    });
    expect(prisma.batch_operations.updateMany).toHaveBeenCalledTimes(1);
    // FR-014: cancellation preserves the stored required leaf, never rewrites it.
    expect(prisma.batch_operations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: 'cancelled',
          completed_at: expect.any(Date),
          updated_at: expect.any(Date),
        },
      }),
    );
  });

  it('404s an operation outside the caller tenant', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findFirst.mockResolvedValue(null);

    await expect(service.cancel(TENANT, SCOPE, 'op-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects cancelling an already-completed operation', async () => {
    const { service, prisma } = makeService();
    prisma.batch_operations.findFirst.mockResolvedValue({
      id: 'op-1',
      status: 'completed',
    });

    await expect(service.cancel(TENANT, SCOPE, 'op-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
