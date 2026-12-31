import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { processDueStaffExits } from './staff-offboarding.helper';

const serializationFailure = () =>
  new Prisma.PrismaClientKnownRequestError('conflict', {
    code: 'P2034',
    clientVersion: 'test',
  });

describe('processDueStaffExits', () => {
  const NOW = new Date('2026-06-01T00:00:00Z');
  let transitions: { findMany: jest.Mock; findFirst: jest.Mock };
  let prisma: {
    hr_exit_transitions: typeof transitions;
    $transaction: jest.Mock;
    audit_logs: { create: jest.Mock };
  };
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    transitions = { findMany: jest.fn(), findFirst: jest.fn() };
    prisma = {
      hr_exit_transitions: transitions,
      $transaction: jest.fn((fn: (tx: unknown) => unknown) =>
        fn({ hr_exit_transitions: transitions }),
      ),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => errorSpy.mockRestore());

  it('reads only scheduled, due transitions in a bounded, ordered batch', async () => {
    transitions.findMany.mockResolvedValue([]);
    await expect(
      processDueStaffExits(prisma as never, {} as never, NOW, 10_000),
    ).resolves.toEqual({ fenced: 0, refused: 0 });
    expect(transitions.findMany).toHaveBeenCalledWith({
      where: { state: 'scheduled', effective_at: { lte: NOW } },
      select: { id: true, tenant_id: true },
      orderBy: [{ effective_at: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    await processDueStaffExits(prisma as never, {} as never, NOW, 0);
    expect(transitions.findMany.mock.calls[1][0].take).toBe(1);
  });

  it('counts effected transitions as fenced and refusals without leaking details', async () => {
    transitions.findMany.mockResolvedValue([
      { id: 'tr-1', tenant_id: 'tenant-1' },
      { id: 'tr-2', tenant_id: 'tenant-1' },
      { id: 'tr-3', tenant_id: 'tenant-2' },
    ]);
    transitions.findFirst
      .mockResolvedValueOnce({
        state: 'effected',
        effective_at: new Date('2026-05-01'),
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        state: 'scheduled',
        effective_at: new Date('2027-01-01'),
      });
    const out = await processDueStaffExits(prisma as never, {} as never, NOW);
    expect(out).toEqual({ fenced: 1, refused: 1 });
    expect(transitions.findFirst).toHaveBeenNthCalledWith(1, {
      where: { id: 'tr-1', tenant_id: 'tenant-1' },
    });
    expect(transitions.findFirst).toHaveBeenNthCalledWith(3, {
      where: { id: 'tr-3', tenant_id: 'tenant-2' },
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).toContain('tr-2');
  });

  it('retries serialization failures then reports a refusal after exhausting attempts', async () => {
    transitions.findMany.mockResolvedValue([{ id: 'tr-9', tenant_id: 't' }]);
    prisma.$transaction.mockRejectedValue(serializationFailure());
    const out = await processDueStaffExits(prisma as never, {} as never, NOW);
    expect(out).toEqual({ fenced: 0, refused: 1 });
    expect(prisma.$transaction.mock.calls.length).toBeGreaterThan(1);
    expect(String(errorSpy.mock.calls[0][0])).toContain('ConflictException');
  });

  it('records an opaque name for non-Error rejections', async () => {
    transitions.findMany.mockResolvedValue([{ id: 'tr-8', tenant_id: 't' }]);
    prisma.$transaction.mockRejectedValue('boom');
    await expect(
      processDueStaffExits(prisma as never, {} as never, NOW),
    ).resolves.toEqual({ fenced: 0, refused: 1 });
    expect(String(errorSpy.mock.calls[0][0])).toContain('UnknownError');
  });
});
