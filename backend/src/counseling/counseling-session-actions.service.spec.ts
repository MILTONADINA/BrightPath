import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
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
    };
    students: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      counseling_sessions: {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        update: jest.fn().mockResolvedValue(row()),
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
});
