import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { MiscEventsRsvpService } from './misc-events-rsvp.service';

describe('MiscEventsRsvpService', () => {
  let service: MiscEventsRsvpService;
  const createdAt = new Date('2026-01-02T03:04:05.000Z');
  const respondedAt = new Date('2026-01-03T00:00:00.000Z');
  const event = {
    id: 'event-1',
    organization_id: 'school-1',
    created_by: 'teacher-1',
    target_audience: 'all',
    target_class_id: null,
    target_grade_id: null,
  };
  const saved = {
    id: 'attendee-1',
    event_id: 'event-1',
    user_id: 'user-1',
    response_status: 'going',
    attended: false,
    responded_at: respondedAt,
    created_at: createdAt,
  };
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    event_attendees: { findFirst: jest.fn() },
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  const sqlText = (statement: any): string => statement.strings.join(' ');

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEventsRsvpService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEventsRsvpService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-1' },
    ]);
    prisma.event_attendees.findFirst.mockResolvedValue(null);
    prisma.students.findMany.mockResolvedValue([]);
    prisma.student_guardians.findMany.mockResolvedValue([]);
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation((callback: (tx: any) => unknown) =>
      callback(prisma),
    );
    prisma.$queryRaw.mockImplementation((statement: any) =>
      sqlText(statement).includes('INSERT INTO event_attendees')
        ? [saved]
        : [event],
    );
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(
      service.rsvp('user-1', 'event-1', { status: 'going' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('404s when the parent event is not in the caller tenant', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.rsvp('user-1', 'event-1', { status: 'going' }),
    ).rejects.toThrow(NotFoundException);
    const lock = prisma.$queryRaw.mock.calls[0][0];
    expect(sqlText(lock)).toContain('tenant_id');
    expect(lock.values).toEqual(
      expect.arrayContaining(['tenant-1', 'event-1']),
    );
  });

  it('maps an audience-authorized atomic RSVP upsert to the portal contract', async () => {
    const result = await service.rsvp('user-1', 'event-1', {
      status: 'going',
    });
    expect(result).toEqual({
      id: 'attendee-1',
      event_id: 'event-1',
      user_id: 'user-1',
      rsvp_status: 'going',
      attended: false,
      rsvp_at: respondedAt.toISOString(),
      created_at: createdAt.toISOString(),
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(sqlText(prisma.$queryRaw.mock.calls[1][0])).toContain(
      'ON CONFLICT (tenant_id, event_id, user_id)',
    );
  });

  it('rejects an uninvited caller whose role is effective only in another school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-2' },
    ]);
    await expect(
      service.rsvp('user-1', 'event-1', { status: 'going' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('allows an exact typed invitation even when no role is effective in the event school', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({
      attendee_type: 'parent',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-2' },
    ]);
    await expect(
      service.rsvp('user-1', 'event-1', { status: 'maybe' }),
    ).resolves.toEqual(expect.objectContaining({ id: 'attendee-1' }));
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('does not preserve authorization from a legacy unauthorized self-RSVP row', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({
      attendee_type: 'user',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent', organization_id: 'school-2' },
    ]);
    await expect(
      service.rsvp('user-1', 'event-1', { status: 'going' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('maps a null responded_at to null rsvp_at', async () => {
    prisma.$queryRaw.mockImplementation((statement: any) =>
      sqlText(statement).includes('INSERT INTO event_attendees')
        ? [{ ...saved, responded_at: null }]
        : [event],
    );
    const result = await service.rsvp('user-1', 'event-1', {
      status: 'pending',
    });
    expect(result.rsvp_at).toBeNull();
  });
});
