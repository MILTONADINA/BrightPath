import { NotFoundException } from '@nestjs/common';
import { TvetEquipmentService } from './tvet-equipment.service';

describe('TvetEquipmentService', () => {
  let service: TvetEquipmentService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tvet_equipment: { findFirst: jest.fn(), update: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TvetEquipmentService(prisma as never);
  });

  const dto = { status: 'maintenance' };

  it('throws NotFound when the caller has no tenant (never fabricates)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.updateStatus('u1', 'eq1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.tvet_equipment.update).not.toHaveBeenCalled();
  });

  it('throws NotFound when the equipment is not in the caller tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tvet_equipment.findFirst.mockResolvedValue(null);
    await expect(service.updateStatus('u1', 'eq1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.tvet_equipment.findFirst).toHaveBeenCalledWith({
      where: { id: 'eq1', tenant_id: 't1' },
      select: { id: true },
    });
    expect(prisma.tvet_equipment.update).not.toHaveBeenCalled();
  });

  it('updates status scoped to the tenant-owned row', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tvet_equipment.findFirst.mockResolvedValue({ id: 'eq1' });
    const updated = { id: 'eq1', status: 'maintenance' };
    prisma.tvet_equipment.update.mockResolvedValue(updated);
    await expect(service.updateStatus('u1', 'eq1', dto)).resolves.toEqual(
      updated,
    );
    expect(prisma.tvet_equipment.update).toHaveBeenCalledWith({
      where: { id: 'eq1', tenant_id: 't1' },
      data: expect.objectContaining({ status: 'maintenance' }),
    });
  });
});
