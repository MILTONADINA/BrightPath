import { NotFoundException } from '@nestjs/common';
import { assertDormitoryWardensInTenant } from './boarding-dormitory-warden.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';

function prismaHarness() {
  return {
    staff: {
      findFirst: jest.fn().mockResolvedValue({ id: 'staff-live' }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'staff-live' }]),
  };
}

describe('assertDormitoryWardensInTenant', () => {
  it('accepts absent and explicitly cleared assignments without a lookup', async () => {
    const prisma = prismaHarness();

    await expect(
      assertDormitoryWardensInTenant(prisma as never, TENANT, {
        warden_id: null,
      }),
    ).resolves.toBeUndefined();

    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('unwraps Prisma set updates and validates a successful non-locking write', async () => {
    const prisma = prismaHarness();

    await expect(
      assertDormitoryWardensInTenant(
        prisma as never,
        TENANT,
        { assistant_warden_id: { set: 'staff-live' } },
        { organizationId: SCHOOL },
      ),
    ).resolves.toBeUndefined();

    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'staff-live',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('requires a transaction-capable client when row locking is requested', async () => {
    const prisma = prismaHarness();
    const withoutRaw = { staff: prisma.staff };

    await expect(
      assertDormitoryWardensInTenant(
        withoutRaw as never,
        TENANT,
        { warden_id: 'staff-live' },
        { lockStaffRows: true },
      ),
    ).rejects.toThrow('Warden validation requires a transaction client');
  });

  it('rejects a staff row that disappears before its transaction lock', async () => {
    const prisma = prismaHarness();
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      assertDormitoryWardensInTenant(
        prisma as never,
        TENANT,
        { warden_id: 'staff-live' },
        { lockStaffRows: true, organizationId: SCHOOL },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('locks multiple assignments in stable staff-id order', async () => {
    const prisma = prismaHarness();

    await assertDormitoryWardensInTenant(
      prisma as never,
      TENANT,
      {
        warden_id: 'staff-z',
        assistant_warden_id: 'staff-a',
      },
      { lockStaffRows: true },
    );

    expect(
      prisma.staff.findFirst.mock.calls.map(([args]) => args.where.id),
    ).toEqual(['staff-a', 'staff-z']);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
