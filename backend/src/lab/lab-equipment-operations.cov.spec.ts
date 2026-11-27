import {
  completeScopedLabMaintenance,
  resolveLabCreateOrganization,
  updateScopedLabEquipment,
} from './lab-equipment-operations.helper';

const ORG = '11111111-1111-4111-8111-111111111111';
const scope = { tenantWide: false, organizationIds: [ORG] };

describe('resolveLabCreateOrganization', () => {
  it('refuses to invent a school for an actor with several schools', async () => {
    const prisma: any = { organizations: { findFirst: jest.fn() } };
    await expect(
      resolveLabCreateOrganization(prisma, 'tn', null, {
        tenantWide: false,
        organizationIds: ['a', 'b'],
      }),
    ).rejects.toThrow('A single authorized school is required');
    await expect(
      resolveLabCreateOrganization(prisma, 'tn', null, {
        tenantWide: false,
        organizationIds: [],
      }),
    ).rejects.toThrow('A single authorized school is required');
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('defaults a single-school actor to that school, scoped by tenant', async () => {
    const prisma: any = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    };
    await expect(
      resolveLabCreateOrganization(prisma, 'tn', undefined, scope),
    ).resolves.toBe(ORG);
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: ORG,
      tenant_id: 'tn',
    });
  });
});

describe('updateScopedLabEquipment', () => {
  it('404s when no in-scope row was updated', async () => {
    const prisma: any = {
      lab_equipment: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn(),
      },
    };
    await expect(
      updateScopedLabEquipment(prisma, 'e1', 'tn', {}, scope),
    ).rejects.toThrow('Equipment not found');
    expect(prisma.lab_equipment.findFirst).not.toHaveBeenCalled();
    expect(
      prisma.lab_equipment.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ id: 'e1' });
  });

  it('404s when the updated row cannot be re-read in scope', async () => {
    const prisma: any = {
      lab_equipment: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      updateScopedLabEquipment(prisma, 'e1', 'tn', {}, scope),
    ).rejects.toThrow('Equipment not found');
  });
});

describe('completeScopedLabMaintenance', () => {
  const build = (o: {
    completed?: number;
    equipment?: number;
    reread?: unknown;
  }) => {
    const tx: any = {
      lab_maintenance: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'm1', equipment_id: 'e1' })
          .mockResolvedValue('reread' in o ? o.reread : { id: 'm1' }),
        updateMany: jest.fn().mockResolvedValue({ count: o.completed ?? 1 }),
      },
      lab_equipment: {
        updateMany: jest.fn().mockResolvedValue({ count: o.equipment ?? 1 }),
      },
    };
    return { tx, prisma: { $transaction: (fn: any) => fn(tx) } as any };
  };

  it('rolls back with 404 when either scoped update misses', async () => {
    await expect(
      completeScopedLabMaintenance(
        build({ completed: 0 }).prisma,
        'm1',
        'tn',
        scope,
      ),
    ).rejects.toThrow('Maintenance record not found');
    await expect(
      completeScopedLabMaintenance(
        build({ equipment: 0 }).prisma,
        'm1',
        'tn',
        scope,
      ),
    ).rejects.toThrow('Maintenance record not found');
  });

  it('404s when the completed record cannot be re-read in scope', async () => {
    await expect(
      completeScopedLabMaintenance(
        build({ reread: null }).prisma,
        'm1',
        'tn',
        scope,
      ),
    ).rejects.toThrow('Maintenance record not found');
  });
});
