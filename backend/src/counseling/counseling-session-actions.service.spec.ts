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
  };

  beforeEach(async () => {
    prisma = {
      counseling_sessions: {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        update: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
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
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect(data.reason).toBe('S');
    expect(data.recommendations).toBe('R');
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('complete omits reason/recommendations when not provided', async () => {
    await service.complete(TENANT, 's-1', {});
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.status).toBe('completed');
    expect('reason' in data).toBe(false);
    expect('recommendations' in data).toBe(false);
  });

  it('cancel sets status cancelled', async () => {
    await service.cancel(TENANT, 's-1');
    expect(prisma.counseling_sessions.update.mock.calls[0][0].data.status).toBe(
      'cancelled',
    );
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
    prisma.counseling_sessions.findFirst
      .mockResolvedValueOnce({ id: 's-1' }) // assertSessionExists
      .mockResolvedValueOnce({ status: 'cancelled' }); // conflict status read
    const err = await service.complete(TENANT, 's-1', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.message).toMatch(/already cancelled/);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });

  it('rejects cancelling an already-completed session (terminal-state guard)', async () => {
    prisma.counseling_sessions.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.counseling_sessions.findFirst
      .mockResolvedValueOnce({ id: 's-1' })
      .mockResolvedValueOnce({ status: 'completed' });
    await expect(service.cancel(TENANT, 's-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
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

  it('addNote appends to an existing notes column and returns a note handle', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce({
      notes: 'prior',
    });
    const result = await service.addNote(TENANT, 's-1', {
      note_type: 'observation',
      content: 'Improved',
    });
    expect(prisma.counseling_sessions.findFirst).toHaveBeenCalledWith({
      where: { id: 's-1', tenant_id: TENANT },
      select: { notes: true },
    });
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.notes).toMatch(/^prior\n\[.*\] observation: Improved$/);
    expect(data.updated_at).toBeInstanceOf(Date);
    expect(result).toMatchObject({
      session_id: 's-1',
      note_type: 'observation',
      content: 'Improved',
    });
    expect(typeof result.id).toBe('string');
    expect(result.id.length).toBeGreaterThan(0);
    expect(typeof result.created_at).toBe('string');
  });

  it('addNote seeds the notes column when there is no prior note', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce({ notes: null });
    await service.addNote(TENANT, 's-1', {
      note_type: 'progress',
      content: 'On track',
    });
    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.notes).toMatch(/^\[.*\] progress: On track$/);
  });

  it('addNote throws NotFound for a foreign/missing session', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.addNote(TENANT, 's-x', {
        note_type: 'intervention',
        content: 'x',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
  });
});
