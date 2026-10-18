import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';

const row = (over: Record<string, unknown> = {}) => ({
  id: 's-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  counselor_id: 'c-1',
  session_type: 'academic',
  session_date: new Date('2026-06-04T00:00:00.000Z'),
  session_time: null,
  duration_minutes: null,
  reason: 'Reason',
  notes: null,
  recommendations: null,
  follow_up_required: false,
  follow_up_date: null,
  status: 'scheduled',
  parent_notified: false,
  confidential: true,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('CounselingSessionActionsService', () => {
  let service: CounselingSessionActionsService;
  let prisma: {
    counseling_sessions: {
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    students: { findMany: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      counseling_sessions: {
        findFirst: jest.fn().mockResolvedValue(row()),
        update: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      // addNote appends atomically via $executeRaw; returns the affected count.
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CounselingSessionActionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CounselingSessionActionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('complete sets status + optional summary/recommendations', async () => {
    await service.complete(TENANT, 's-1', {
      summary: 'S',
      recommendations: 'R',
    });
    const data = prisma.counseling_sessions.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect(data.reason).toBe('S');
    expect(data.recommendations).toBe('R');
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('complete omits reason/recommendations when not provided', async () => {
    await service.complete(TENANT, 's-1', {});
    const data = prisma.counseling_sessions.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect('reason' in data).toBe(false);
    expect('recommendations' in data).toBe(false);
  });

  it('cancel sets status cancelled', async () => {
    await service.cancel(TENANT, 's-1');
    expect(
      prisma.counseling_sessions.updateMany.mock.calls[0][0].data.status,
    ).toBe('cancelled');
  });

  it('complete only fires from a non-terminal prior status (compare-and-set)', async () => {
    await service.complete(TENANT, 's-1', {});
    expect(prisma.counseling_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ['scheduled', 'in_progress'] },
        }),
      }),
    );
  });

  it('rejects completing an already-cancelled session (terminal-state guard)', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'cancelled' }),
    );
    const err = await service.complete(TENANT, 's-1', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.message).toMatch(/already cancelled/);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('rejects cancelling an already-completed session (terminal-state guard)', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'completed' }),
    );
    await expect(service.cancel(TENANT, 's-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('same-intent retry returns the committed terminal result', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(
      row({ status: 'completed', reason: 'already committed' }),
    );

    await expect(service.complete(TENANT, 's-1', {})).resolves.toMatchObject({
      id: 's-1',
      status: 'completed',
      summary: 'already committed',
    });
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('keeps the CAS and fallible result enrichment in one transaction with no second write', async () => {
    prisma.students.findMany.mockRejectedValueOnce(new Error('transient read'));

    await expect(service.cancel(TENANT, 's-1')).rejects.toThrow(
      'transient read',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('scheduleFollowUp sets the follow-up flag + date', async () => {
    await service.scheduleFollowUp(TENANT, 's-1', '2026-07-01');
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.follow_up_required).toBe(true);
    expect(data.follow_up_date.toISOString()).toBe('2026-07-01T00:00:00.000Z');
  });

  it('throws NotFound when the session is absent', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(null);
    await expect(service.cancel(TENANT, 's-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('addNote appends atomically via a single tenant-scoped UPDATE (no read-modify-write)', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(1);
    const result = await service.addNote(TENANT, 's-1', {
      note_type: 'observation',
      content: 'Improved',
    });
    // Atomic append: one $executeRaw, NO read-then-write pair that could
    // lost-update a concurrent note. The session existence + tenant scope are
    // folded into the UPDATE's WHERE (affected-count), so no findFirst read.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
    const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
    // The interpolated params carry the note entry (twice — seed + append arms),
    // the id, and the tenant — proving the WHERE is tenant-scoped.
    expect(sql.values).toEqual(expect.arrayContaining(['s-1', TENANT]));
    expect(
      sql.values.some(
        (v) => typeof v === 'string' && /observation: Improved/.test(v),
      ),
    ).toBe(true);
    expect(result).toMatchObject({
      session_id: 's-1',
      note_type: 'observation',
      content: 'Improved',
    });
    expect(typeof result.id).toBe('string');
    expect(result.id.length).toBeGreaterThan(0);
    expect(typeof result.created_at).toBe('string');
  });

  it('addNote throws NotFound when the tenant-scoped UPDATE affects 0 rows', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(0);
    await expect(
      service.addNote(TENANT, 's-x', {
        note_type: 'intervention',
        content: 'x',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
