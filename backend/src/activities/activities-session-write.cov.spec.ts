import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesEventsService } from './activities-events.service';
import {
  mergedSessionTiming,
  persistSessionAttendance,
  sessionUpdateData,
} from './activities-session-write.helper';

jest.mock('../common/pending-schema.helper', () => ({
  ...jest.requireActual('../common/pending-schema.helper'),
  requireAppliedSchema: (_l: string, _m: unknown, fn: () => unknown) => fn(),
}));
jest.mock('./activities-leaf.helper', () => ({
  ...jest.requireActual('./activities-leaf.helper'),
  findActivityInScope: jest.fn().mockResolvedValue({ id: 'a1' }),
}));

const at = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00.000Z`);

describe('mergedSessionTiming', () => {
  it('returns nothing when no clock field was sent', () => {
    expect(
      mergedSessionTiming(
        { session_time: null, duration_minutes: null } as never,
        {} as never,
      ),
    ).toEqual({});
  });

  it('derives the end from the stored interval when only a start is sent', () => {
    const out = mergedSessionTiming(
      { session_time: at('09:00'), duration_minutes: 60 } as never,
      { start_time: '09:30' } as never,
    );
    expect(out.duration_minutes).toBe(30);
    expect(out.session_time).toBeInstanceOf(Date);
  });

  it('keeps the stored start when only an end is sent', () => {
    const out = mergedSessionTiming(
      { session_time: at('09:00'), duration_minutes: 60 } as never,
      { end_time: '11:00' } as never,
    );
    expect(out.duration_minutes).toBe(120);
    expect(out).not.toHaveProperty('session_time');
  });

  it('requires both ends and refuses an end before the start', () => {
    expect(() =>
      mergedSessionTiming(
        { session_time: null, duration_minutes: null } as never,
        { start_time: '09:00' } as never,
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      mergedSessionTiming(
        { session_time: at('09:00'), duration_minutes: null } as never,
        { end_time: '08:00' } as never,
      ),
    ).toThrow('Session end time must be after start time');
  });
});

describe('sessionUpdateData', () => {
  it('maps only the sent fields and nulls cleared ones', () => {
    const data = sessionUpdateData(
      { session_time: null, duration_minutes: null } as never,
      {
        session_date: '2026-11-20',
        location: null,
        notes: null,
        status: null,
      } as never,
    );
    expect(data).toMatchObject({
      location: null,
      description: null,
      status: 'scheduled',
    });
    expect(data.session_date).toBeInstanceOf(Date);
    const kept = sessionUpdateData(
      {} as never,
      { location: 'Hall', notes: 'n', status: 'cancelled' } as never,
    );
    expect(kept).toMatchObject({
      location: 'Hall',
      description: 'n',
      status: 'cancelled',
    });
    expect(kept).not.toHaveProperty('session_date');
  });
});

describe('persistSessionAttendance', () => {
  const where = { organization_id: { in: ['o1'] } } as never;
  function prismaWith(tx: Record<string, unknown>) {
    return {
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    } as never;
  }

  it('rejects duplicate students before opening a transaction', async () => {
    const prisma = { $transaction: jest.fn() } as never;
    await expect(
      persistSessionAttendance(
        prisma,
        's1',
        't1',
        [
          { studentId: 'a', present: true },
          { studentId: 'a', present: false },
        ],
        where,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      (prisma as { $transaction: jest.Mock }).$transaction,
    ).not.toHaveBeenCalled();
  });

  it('treats a session without a leaf as not found and a cancelled one as a conflict', async () => {
    const noLeaf = prismaWith({
      activity_sessions: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
      },
    });
    await expect(
      persistSessionAttendance(noLeaf, 's1', 't1', [], where),
    ).rejects.toBeInstanceOf(NotFoundException);
    const cancelled = prismaWith({
      activity_sessions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: 'o1', status: 'cancelled' }),
      },
    });
    await expect(
      persistSessionAttendance(cancelled, 's1', 't1', [], where),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses students that are not on the roster and tenant-scopes the roster query', async () => {
    const tx = {
      activity_sessions: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: 'o1',
          status: 'scheduled',
          activity_id: 'a1',
          session_date: new Date(),
        }),
        updateMany: jest.fn(),
      },
      activity_participation: {
        findMany: jest.fn().mockResolvedValue([{ student_id: 'a' }]),
      },
    };
    await expect(
      persistSessionAttendance(
        prismaWith(tx),
        's1',
        't1',
        [
          { studentId: 'a', present: true },
          { studentId: 'b', present: true },
        ],
        where,
      ),
    ).rejects.toThrow('Students are not on the activity roster: b');
    expect(
      tx.activity_participation.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      activity_id: 'a1',
    });
    expect(tx.activity_sessions.updateMany).not.toHaveBeenCalled();
  });

  it('conflicts when the cancelled-guard claim moves no row', async () => {
    const tx = {
      activity_sessions: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: 'o1',
          status: 'scheduled',
          activity_id: 'a1',
          session_date: new Date(),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      activity_participation: { findMany: jest.fn().mockResolvedValue([]) },
      activity_session_attendance: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
    };
    await expect(
      persistSessionAttendance(prismaWith(tx), 's1', 't1', [], where),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.activity_session_attendance.deleteMany).not.toHaveBeenCalled();
  });
});

describe('ActivitiesEventsService.scheduleEvent race', () => {
  const scope = { tenantId: 't1', organizationId: 'o1' } as never;
  const input = {
    starts_at: '2026-11-20T08:00:00Z',
    ends_at: '2026-11-20T09:00:00Z',
    location: 'Hall',
    intent_id: 'i1',
  } as never;
  const dup = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });

  function build(raced: unknown, error: unknown) {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(raced),
    };
    const prisma = {
      activity_event_versions: versions,
      $transaction: jest.fn().mockRejectedValue(error),
    };
    return new ActivitiesEventsService(prisma as never);
  }

  it('returns the raced version for the same intent', async () => {
    const row = {
      event_id: 'e1',
      version: 1,
      starts_at: new Date('2026-11-20T08:00:00Z'),
      ends_at: new Date('2026-11-20T09:00:00Z'),
      location: 'Hall',
      created_by: 'u1',
    };
    await expect(
      build(row, dup()).scheduleEvent(scope, 'u1', 'a1', input),
    ).resolves.toMatchObject({ event_id: 'e1', version: 1 });
  });

  it('rethrows the unique violation when no raced row exists, and other errors', async () => {
    const err = dup();
    await expect(
      build(null, err).scheduleEvent(scope, 'u1', 'a1', input),
    ).rejects.toBe(err);
    const other = new Error('db');
    await expect(
      build(null, other).scheduleEvent(scope, 'u1', 'a1', input),
    ).rejects.toBe(other);
  });
});
