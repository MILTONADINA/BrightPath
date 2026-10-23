import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  buildSessionUpdate,
  updateScopedSession,
} from './activities-session-update.helper';

describe('buildSessionUpdate', () => {
  const stored = {
    status: 'scheduled',
    session_time: null,
    duration_minutes: null,
  };

  it('writes only the fields that were sent', () => {
    const data = buildSessionUpdate(stored, { location: 'Gym', notes: 'n' });
    expect(data).toEqual({
      updated_at: expect.any(Date),
      location: 'Gym',
      description: 'n',
    });
  });

  it('refuses a status change on a cancelled session', () => {
    expect(() =>
      buildSessionUpdate(
        { ...stored, status: 'cancelled' },
        { status: 'completed' },
      ),
    ).toThrow(ConflictException);
  });

  it('still edits other fields of a cancelled session', () => {
    expect(
      buildSessionUpdate(
        { ...stored, status: 'cancelled' },
        { location: 'Gym' },
      ),
    ).toMatchObject({ location: 'Gym' });
  });
});

describe('updateScopedSession', () => {
  const where = { id: 's1', tenant_id: 't1' };
  const p2025 = () =>
    new Prisma.PrismaClientKnownRequestError('gone', {
      code: 'P2025',
      clientVersion: 'test',
    });

  it('adds the not-cancelled predicate to the write when status changes', async () => {
    const update = jest.fn().mockResolvedValue({ id: 's1' });
    const db = { activity_sessions: { update } } as unknown as PrismaService;
    await updateScopedSession(db, where, { status: 'completed' });
    expect(update).toHaveBeenCalledWith({
      where: { ...where, status: { not: 'cancelled' } },
      data: { status: 'completed' },
    });
  });

  it('leaves the predicate off when status is not being changed', async () => {
    const update = jest.fn().mockResolvedValue({ id: 's1' });
    const db = { activity_sessions: { update } } as unknown as PrismaService;
    await updateScopedSession(db, where, { location: 'Gym' });
    expect(update).toHaveBeenCalledWith({ where, data: { location: 'Gym' } });
  });

  it('answers 409 when a cancel lands between the read and the write', async () => {
    const update = jest.fn().mockRejectedValue(p2025());
    const db = { activity_sessions: { update } } as unknown as PrismaService;
    await expect(
      updateScopedSession(db, where, { status: 'completed' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows any other write error', async () => {
    const boom = new Error('db down');
    const update = jest.fn().mockRejectedValue(boom);
    const db = { activity_sessions: { update } } as unknown as PrismaService;
    await expect(
      updateScopedSession(db, where, { status: 'completed' }),
    ).rejects.toBe(boom);
  });
});
