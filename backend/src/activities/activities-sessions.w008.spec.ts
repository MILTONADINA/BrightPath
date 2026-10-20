import { BadRequestException, ConflictException } from '@nestjs/common';
import { ActivitiesSessionsService } from './activities-sessions.service';

/**
 * PENDING-MIGRATION-COVERAGE: activity_session_attendance @ 20260817020000_w008_activity_session_attendance.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this fixture models the desired
 * post-migration contract; green mocks are not evidence production has it.
 */
describe('ActivitiesSessionsService W008 regressions', () => {
  const scheduledSession = {
    id: 'session-W008',
    tenant_id: 'tenant-W008',
    activity_id: 'activity-W008',
    session_date: new Date('2026-08-16T00:00:00.000Z'),
    session_time: new Date('1970-01-01T09:00:00.000Z'),
    duration_minutes: 120,
    status: 'scheduled',
    cancellation_reason: null,
    attendance_taken: false,
    attendance_present_count: null,
    attendance_total_count: null,
    location: 'Room W008',
    description: 'Keep this outcome separate',
    outcome: 'Tagged learning outcome W008',
    created_at: new Date('2026-08-01T00:00:00.000Z'),
    updated_at: new Date('2026-08-01T00:00:00.000Z'),
    extra_curricular_activities: { activity_name: 'Robotics W008' },
    activity_session_attendance: [],
  };

  const prisma: any = {
    activity_sessions: {
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    activity_participation: { findMany: jest.fn() },
    activity_session_attendance: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    extra_curricular_activities: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    $transaction: jest.fn(async (work: (tx: any) => unknown) => work(prisma)),
  };
  const service = new ActivitiesSessionsService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.activity_sessions.findFirst.mockResolvedValue(scheduledSession);
    prisma.activity_sessions.update.mockResolvedValue({ id: 'session-W008' });
    prisma.activity_sessions.updateMany.mockResolvedValue({ count: 1 });
    prisma.activity_participation.findMany.mockResolvedValue([
      { student_id: 'student-present-W008' },
      { student_id: 'student-absent-W008' },
    ]);
    prisma.activity_session_attendance.deleteMany.mockResolvedValue({
      count: 0,
    });
    prisma.activity_session_attendance.createMany.mockResolvedValue({
      count: 2,
    });
    prisma.activity_sessions.findFirstOrThrow.mockResolvedValue({
      ...scheduledSession,
      attendance_taken: true,
      attendance_present_count: 1,
      attendance_total_count: 2,
      activity_session_attendance: [
        { student_id: 'student-absent-W008', present: false },
        { student_id: 'student-present-W008', present: true },
      ],
    });
  });

  it('persists every roster row without overwriting status or outcome [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance]', async () => {
    const attendees = [
      { studentId: 'student-present-W008', present: true },
      { studentId: 'student-absent-W008', present: false },
    ];

    const result = await service.recordSessionAttendance(
      'session-W008',
      'tenant-W008',
      attendees,
      'user-1',
    );

    expect(attendees).not.toHaveLength(0);
    expect(prisma.activity_session_attendance.createMany).toHaveBeenCalledWith({
      data: [
        {
          tenant_id: 'tenant-W008',
          session_id: 'session-W008',
          student_id: 'student-present-W008',
          present: true,
        },
        {
          tenant_id: 'tenant-W008',
          session_id: 'session-W008',
          student_id: 'student-absent-W008',
          present: false,
        },
      ],
    });
    const summaryWrite = prisma.activity_sessions.updateMany.mock.calls[0][0];
    expect(summaryWrite.data).toMatchObject({
      attendance_taken: true,
      attendance_present_count: 1,
      attendance_total_count: 2,
    });
    expect(summaryWrite.data).not.toHaveProperty('outcome');
    expect(summaryWrite.data).not.toHaveProperty('status');
    expect(result.status).toBe('scheduled');
    expect(result.outcome).toBe('Tagged learning outcome W008');
    expect(result.attendees).toEqual([
      { studentId: 'student-absent-W008', present: false },
      { studentId: 'student-present-W008', present: true },
    ]);
  });

  it('rejects attendance for a cancelled session before changing rows', async () => {
    prisma.activity_sessions.findFirst.mockResolvedValue({
      ...scheduledSession,
      status: 'cancelled',
      cancellation_reason: 'Storm W008',
    });

    await expect(
      service.recordSessionAttendance(
        'session-W008',
        'tenant-W008',
        [],
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.activity_sessions.updateMany).not.toHaveBeenCalled();
    expect(
      prisma.activity_session_attendance.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('rejects a student outside the dated activity roster', async () => {
    prisma.activity_participation.findMany.mockResolvedValue([
      { student_id: 'student-present-W008' },
    ]);

    await expect(
      service.recordSessionAttendance(
        'session-W008',
        'tenant-W008',
        [
          { studentId: 'student-present-W008', present: true },
          { studentId: 'foreign-student-W008', present: false },
        ],
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      prisma.activity_session_attendance.createMany,
    ).not.toHaveBeenCalled();
  });

  it('merges an end-only patch with the stored start time', async () => {
    await service.updateSession(
      'session-W008',
      'tenant-W008',
      {
        end_time: '12:00',
      },
      'user-1',
    );

    expect(prisma.activity_sessions.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ duration_minutes: 180 }),
      }),
    );
    expect(
      prisma.activity_sessions.update.mock.calls[0][0].data,
    ).not.toHaveProperty('session_time');
  });

  it('preserves the stored endpoint when changing only the start time', async () => {
    await service.updateSession(
      'session-W008',
      'tenant-W008',
      {
        start_time: '10:00',
      },
      'user-1',
    );

    const data = prisma.activity_sessions.update.mock.calls[0][0].data;
    expect(data.duration_minutes).toBe(60);
    expect(data.session_time.toISOString()).toBe('1970-01-01T10:00:00.000Z');
  });

  it('rejects a partial patch whose merged end is not after its start', async () => {
    await expect(
      service.updateSession(
        'session-W008',
        'tenant-W008',
        {
          start_time: '11:30',
        },
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.activity_sessions.update).not.toHaveBeenCalled();
  });
});
