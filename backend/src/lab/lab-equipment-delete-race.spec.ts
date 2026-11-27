import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LabService } from './lab.service';

/**
 * lab_maintenance.equipment_id is onDelete: Cascade, so deleting equipment
 * destroys its whole maintenance and cost history. Counting that history and
 * then deleting in two statements left a window: a maintenance record committed
 * in between was not counted and was then cascade-erased, with both requests
 * reporting success.
 *
 * The guard deliberately counts WITHOUT a tenant filter — the cascade itself is
 * tenant-blind, so a row mis-stamped with a foreign tenant_id would still be
 * destroyed, and a tenant-scoped count would not see the very row it must
 * protect. That behaviour is asserted here so a later "tidy-up" cannot
 * reintroduce the hole.
 */
describe('LabService.deleteEquipment — cascade race', () => {
  const TENANT = 'tenant-1';
  const EQUIP = 'equip-1';
  const SCOPE = { tenantWide: true, organizationIds: [] };

  const makePrisma = (maintenanceCount: number, locked = [{ id: EQUIP }]) => {
    const prisma: Record<string, unknown> = {
      $queryRaw: jest.fn().mockResolvedValue(locked),
      lab_equipment: {
        findFirst: jest.fn().mockResolvedValue({ id: EQUIP }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      lab_maintenance: {
        count: jest.fn().mockResolvedValue(maintenanceCount),
      },
    };
    prisma.$transaction = jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
    return prisma as unknown as PrismaService;
  };

  const service = (prisma: PrismaService) =>
    new LabService(prisma) as unknown as {
      deleteEquipment: (
        id: string,
        tenantId: string,
        scope: typeof SCOPE,
      ) => Promise<unknown>;
    };

  it('REGRESSION: takes a row lock BEFORE counting maintenance history', async () => {
    const prisma = makePrisma(0);

    await service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE);

    // FOR UPDATE forces a concurrent maintenance insert to finish before the
    // guard reads, or to wait until after the delete.
    expect(prisma.$queryRaw).toHaveBeenCalled();
    const sql = JSON.stringify(
      (prisma.$queryRaw as jest.Mock).mock.calls[0][0],
    );
    expect(sql).toMatch(/FOR UPDATE/);
  });

  it('REGRESSION: the guard and the delete run inside ONE transaction', async () => {
    const prisma = makePrisma(0);

    await service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(typeof (prisma.$transaction as jest.Mock).mock.calls[0][0]).toBe(
      'function',
    );
  });

  it('404s when the row vanished or belongs to another tenant', async () => {
    const prisma = makePrisma(0, []);

    await expect(
      service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lab_equipment.deleteMany).not.toHaveBeenCalled();
  });

  it('PRESERVATION: still refuses to delete equipment that HAS history', async () => {
    const prisma = makePrisma(3);

    await expect(
      service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.lab_equipment.deleteMany).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a genuinely history-free asset still deletes', async () => {
    const prisma = makePrisma(0);

    await expect(
      service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE),
    ).resolves.toEqual({ count: 1 });
    expect(prisma.lab_equipment.deleteMany).toHaveBeenCalledWith({
      where: { id: EQUIP, tenant_id: TENANT },
    });
  });

  it('PRESERVATION: the history count stays tenant-BLIND on purpose', async () => {
    const prisma = makePrisma(0);

    await service(prisma).deleteEquipment(EQUIP, TENANT, SCOPE);

    expect(prisma.lab_maintenance.count).toHaveBeenCalledWith({
      where: { equipment_id: EQUIP },
    });
    // A tenant filter here would miss a mis-stamped row that the cascade would
    // still destroy.
    const where = (prisma.lab_maintenance.count as jest.Mock).mock.calls[0][0]
      .where;
    expect(where).not.toHaveProperty('tenant_id');
  });
});
