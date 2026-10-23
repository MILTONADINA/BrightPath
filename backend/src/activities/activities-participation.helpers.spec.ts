import { Prisma } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertActivityHasCapacity,
  reenrollParticipation,
  writeParticipationUpdate,
} from './activities-participation.helpers';

describe('reenrollParticipation', () => {
  it('reactivates the row with the tenant + activity predicate and clears left_date', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'p1' });
    const tx = {
      activity_participation: { update },
    } as unknown as Prisma.TransactionClient;
    const joinedDate = new Date('2026-10-23T00:00:00Z');
    await reenrollParticipation(tx, 'p1', {
      tenantId: 't1',
      activityId: 'a1',
      joinedDate,
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: 't1', activity_id: 'a1' },
      data: {
        status: 'active',
        role: 'member',
        joined_date: joinedDate,
        left_date: null,
      },
    });
  });
});

describe('writeParticipationUpdate', () => {
  const make = () => {
    const update = jest.fn().mockResolvedValue({ id: 'p1' });
    const db = {
      $queryRaw: jest.fn().mockResolvedValue([{ tz: 'UTC' }]),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      activity_participation: { update },
    } as unknown as PrismaService;
    return { db, update };
  };
  const row = (status: string) => ({ activity_id: 'a1', status });

  it('closes the roster window when an active row goes inactive', async () => {
    const { db, update } = make();
    await writeParticipationUpdate(db, 'p1', 't1', row('active'), {
      status: 'inactive',
    });
    const arg = update.mock.calls[0][0];
    expect(arg.where).toEqual({
      id: 'p1',
      tenant_id: 't1',
      activity_id: 'a1',
    });
    expect(arg.data.left_date).toBeInstanceOf(Date);
    expect(arg.data.status).toBe('inactive');
  });

  it('does not touch left_date for a role-only change or an already inactive row', async () => {
    const { db, update } = make();
    await writeParticipationUpdate(db, 'p1', 't1', row('active'), {
      role: 'captain',
    });
    await writeParticipationUpdate(db, 'p1', 't1', row('inactive'), {
      status: 'inactive',
    });
    expect(update.mock.calls[0][0].data.left_date).toBeUndefined();
    expect(update.mock.calls[1][0].data.left_date).toBeUndefined();
  });
});

describe('assertActivityHasCapacity', () => {
  const tx = (active: number) =>
    ({
      activity_participation: { count: jest.fn().mockResolvedValue(active) },
    }) as unknown as Prisma.TransactionClient;

  it('is a no-op without a max_members cap', async () => {
    await expect(
      assertActivityHasCapacity(tx(99), 'a1', 't1', null),
    ).resolves.toBeUndefined();
  });

  it('refuses a full activity', async () => {
    await expect(
      assertActivityHasCapacity(tx(2), 'a1', 't1', 2),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
