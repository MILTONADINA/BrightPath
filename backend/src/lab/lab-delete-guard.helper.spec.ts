import { ConflictException } from '@nestjs/common';
import { assertEquipmentSafeToDelete } from './lab-delete-guard.helper';
import { PrismaService } from '../prisma/prisma.service';

describe('assertEquipmentSafeToDelete', () => {
  const makePrisma = (count: number) =>
    ({
      lab_maintenance: { count: jest.fn().mockResolvedValue(count) },
    }) as unknown as PrismaService;

  it('is a no-op when the equipment has no maintenance history', async () => {
    const prisma = makePrisma(0);

    await expect(
      assertEquipmentSafeToDelete(prisma, 'eq-1'),
    ).resolves.toBeUndefined();
  });

  it('throws ConflictException when maintenance history exists', async () => {
    const prisma = makePrisma(2);

    await expect(assertEquipmentSafeToDelete(prisma, 'eq-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('reports the number of records that would be destroyed', async () => {
    const prisma = makePrisma(7);

    await expect(assertEquipmentSafeToDelete(prisma, 'eq-1')).rejects.toThrow(
      /7 maintenance record\(s\)/,
    );
  });

  it('points the caller at the supported retire path instead of a delete', async () => {
    const prisma = makePrisma(1);

    await expect(assertEquipmentSafeToDelete(prisma, 'eq-1')).rejects.toThrow(
      /PATCH \/lab\/equipment\/\{id\}\/status/,
    );
  });

  it('counts by equipment_id only, because the FK cascade ignores tenant_id', async () => {
    const prisma = makePrisma(0);

    await assertEquipmentSafeToDelete(prisma, 'eq-42');

    expect(prisma.lab_maintenance.count).toHaveBeenCalledWith({
      where: { equipment_id: 'eq-42' },
    });
  });
});
