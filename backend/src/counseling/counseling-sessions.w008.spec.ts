import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CounselingSessionsService } from './counseling-sessions.service';
import { CounselingUpdateSessionDto } from './dto/update-counseling-session.dto';

const tenantId = 'tenant-counseling-W008';
const tenantWide = { tenantWide: true, organizationIds: [] };

function sessionRow(id = 'session-counseling-W008') {
  return {
    id,
    tenant_id: tenantId,
    student_id: 'student-counseling-W008',
    counselor_id: null,
    session_type: 'academic',
    session_date: new Date('2026-08-16T00:00:00.000Z'),
    session_time: new Date('1970-01-01T01:30:00.000Z'),
    duration_minutes: 45,
    reason: 'Tagged counseling reason W008',
    notes: null,
    recommendations: null,
    follow_up_required: false,
    follow_up_date: null,
    status: 'scheduled',
    parent_notified: false,
    confidential: true,
    created_at: new Date('2026-08-01T00:00:00.000Z'),
    updated_at: new Date('2026-08-01T00:00:00.000Z'),
  };
}

describe('CounselingSessionsService W008 regressions', () => {
  const prisma: any = {
    counseling_sessions: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    students: { findFirst: jest.fn(), findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
  };
  const service = new CounselingSessionsService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-counseling-W008',
    });
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-counseling-W008',
        first_name: 'Timezone',
        last_name: 'Boundary-W008',
        admission_number: 'ADM-W008',
      },
    ]);
    prisma.counseling_sessions.create.mockResolvedValue(sessionRow());
    prisma.counseling_sessions.update.mockResolvedValue(sessionRow());
    prisma.counseling_sessions.findFirst.mockResolvedValue({
      id: 'session-counseling-W008',
    });
    prisma.counseling_sessions.count.mockResolvedValue(1);
    prisma.counseling_sessions.findMany.mockResolvedValue([sessionRow()]);
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  });

  it.each([
    ['Atlantic/Cape_Verde', '2026-08-16T00:30:00.000Z', '2026-08-15', '23:30'],
    ['Africa/Nairobi', '2026-08-15T22:30:00.000Z', '2026-08-16', '01:30'],
    ['Indian/Mauritius', '2026-08-15T21:30:00.000Z', '2026-08-16', '01:30'],
  ])(
    'stores %s full-ISO scheduling in the tenant wall-clock day',
    async (timezone, instant, expectedDate, expectedTime) => {
      prisma.tenants.findUnique.mockResolvedValueOnce({ timezone });

      await service.create(tenantId, tenantWide, {
        student_id: 'student-counseling-W008',
        date: instant,
      });

      const data = prisma.counseling_sessions.create.mock.calls[0][0].data;
      expect(data.session_date.toISOString().slice(0, 10)).toBe(expectedDate);
      expect(data.session_time.toISOString().slice(11, 16)).toBe(expectedTime);
    },
  );

  it('PATCHing the full datetime updates both day and wall-clock time', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      date: '2026-08-16T22:45:00.000Z',
    });

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.session_date.toISOString()).toBe('2026-08-17T00:00:00.000Z');
    expect(data.session_time.toISOString()).toBe('1970-01-01T01:45:00.000Z');
  });

  it('lets an explicit local session_time override the datetime alias', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      date: '2026-08-16T22:45:00.000Z',
      session_time: '09:05',
    });

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.session_date.toISOString()).toBe('2026-08-17T00:00:00.000Z');
    expect(data.session_time.toISOString()).toBe('1970-01-01T09:05:00.000Z');
  });

  it('does not let a generic update write lifecycle status', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      status: 'scheduled',
      notes: 'Legitimate editable field W008',
    } as unknown as CounselingUpdateSessionDto);

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('status');
    expect(data.notes).toBe('Legitimate editable field W008');
  });

  it('rejects lifecycle status in the validated generic PATCH schema', async () => {
    const dto = plainToInstance(CounselingUpdateSessionDto, {
      status: 'scheduled',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors).not.toHaveLength(0);
    expect(errors[0].property).toBe('status');
  });

  it('returns an explicit continuation after a non-empty 100-row page', async () => {
    const rows = Array.from({ length: 101 }, (_, index) =>
      sessionRow(`session-page-W008-${String(index + 1).padStart(3, '0')}`),
    );
    prisma.counseling_sessions.count.mockResolvedValueOnce(137);
    prisma.counseling_sessions.findMany.mockResolvedValueOnce(rows);

    const result = await service.findAll(tenantId, tenantWide, { limit: 100 });

    expect(result.data).not.toHaveLength(0);
    expect(result.data).toHaveLength(100);
    expect(result.meta).toEqual({
      total: 137,
      limit: 100,
      hasMore: true,
      nextCursor: 'session-page-W008-100',
    });
    expect(prisma.counseling_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [
          { session_date: 'desc' },
          { session_time: 'desc' },
          { id: 'desc' },
        ],
      }),
    );
  });

  it('uses the tenant-bound cursor and preserves the final page', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce({
      id: 'session-page-W008-100',
    });
    prisma.counseling_sessions.count.mockResolvedValueOnce(101);
    prisma.counseling_sessions.findMany.mockResolvedValueOnce([
      sessionRow('session-page-W008-101'),
    ]);

    const result = await service.findByStudent(
      tenantId,
      tenantWide,
      'student-counseling-W008',
      { limit: 100, cursor: 'session-page-W008-100' },
    );

    expect(result.data).not.toHaveLength(0);
    expect(result.data[0].id).toBe('session-page-W008-101');
    expect(result.meta.hasMore).toBe(false);
    expect(result.meta.nextCursor).toBeNull();
    expect(prisma.counseling_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: 'session-page-W008-100' },
        skip: 1,
      }),
    );
  });
});
