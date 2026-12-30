jest.mock('./client-idempotency.helper', () => ({
  createOrReturnByClientId: jest.fn(
    async (create: () => Promise<unknown>, read: () => Promise<unknown>) => {
      await create();
      return read();
    },
  ),
}));

import { NotFoundException } from '@nestjs/common';
import {
  assertPrefectInTenant,
  assignPrefectDutyIdempotent,
} from './prefect-tenant.helper';

describe('prefect tenant helper', () => {
  it('404s when the prefect is outside the tenant and passes when it is not', async () => {
    const prisma = {
      prefect_board: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertPrefectInTenant(prisma as never, 'tenant-1', 'pref-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_board.findFirst).toHaveBeenCalledWith({
      where: { id: 'pref-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    prisma.prefect_board.findFirst.mockResolvedValue({ id: 'pref-1' });
    await expect(
      assertPrefectInTenant(prisma as never, 'tenant-1', 'pref-1'),
    ).resolves.toBeUndefined();
  });

  it('creates a duty scoped to the tenant and reads it back by client id', async () => {
    const created = { id: 'duty-1' };
    const prisma = {
      prefect_duty_roster: {
        create: jest.fn().mockResolvedValue(created),
        findFirst: jest.fn().mockResolvedValue(created),
      },
    };
    const row = await assignPrefectDutyIdempotent(prisma as never, 'tenant-1', {
      id: 'duty-1',
      prefect_id: 'pref-1',
      duty_date: '2026-11-01',
      duty: 'gate',
      shift: 'morning',
      notes: 'front',
    } as never);
    expect(row).toBe(created);
    expect(prisma.prefect_duty_roster.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: 'duty-1',
        tenant_id: 'tenant-1',
        prefect_id: 'pref-1',
        duty_type: 'gate',
        time_slot: 'morning',
        notes: 'front',
      }),
    });
    expect(prisma.prefect_duty_roster.findFirst).toHaveBeenCalledWith({
      where: { id: 'duty-1', tenant_id: 'tenant-1' },
    });
  });
});
