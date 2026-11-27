import { NotFoundException } from '@nestjs/common';
import { decommissionTenant } from './platform-tenant-decommission.helper';

describe('decommissionTenant', () => {
  it('flips status and is_active on the exact tenant and keeps the record', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ id: 'tn1' }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    await expect(decommissionTenant(prisma as never, 'tn1')).resolves.toEqual({
      success: true,
      id: 'tn1',
      decommissioned: true,
    });
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: 'tn1' },
      select: { id: true },
    });
    const arg = prisma.tenants.update.mock.calls[0][0];
    expect(arg.where).toEqual({ id: 'tn1' });
    expect(arg.data).toMatchObject({
      status: 'decommissioned',
      is_active: false,
    });
    expect(arg.data.updated_at).toBeInstanceOf(Date);
  });

  it('is not found for an unknown tenant and writes nothing', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
    };
    await expect(
      decommissionTenant(prisma as never, 'nope'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.tenants.update).not.toHaveBeenCalled();
  });
});
