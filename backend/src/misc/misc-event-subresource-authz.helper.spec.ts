import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  addAuthorizedEventAttendees,
  assertCanManageEventParent,
  createAuthorizedEventReminder,
  deleteAuthorizedEventReminder,
  listAuthorizedEventAttendees,
  updateAuthorizedEventAttendee,
  upsertAuthorizedEventRsvp,
  type EventAttendeeWriteRow,
  type EventParentRow,
} from './misc-event-subresource-authz.helper';

describe('event subresource parent authorization', () => {
  const eventA: EventParentRow = {
    id: 'event-a',
    organization_id: 'school-a',
    created_by: 'principal-a',
    target_audience: 'all',
    target_class_id: null,
    target_grade_id: null,
  };
  const eventB: EventParentRow = {
    ...eventA,
    id: 'event-b',
    organization_id: 'school-b',
    created_by: 'teacher-b',
  };
  const attendeeParent = { ...eventB, resource_id: 'attendee-b' };
  const reminderParent = { ...eventB, resource_id: 'reminder-b' };
  const savedRsvp: EventAttendeeWriteRow = {
    id: 'rsvp-b',
    event_id: 'event-b',
    user_id: 'actor',
    response_status: 'going',
    attended: false,
    responded_at: new Date('2026-08-25T10:00:00.000Z'),
    created_at: new Date('2026-08-24T10:00:00.000Z'),
  };

  const prisma: any = {
    calendar_events: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    profiles: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
    event_attendees: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    event_reminders: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  const sqlText = (statement: any): string => statement.strings.join(' ');

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.calendar_events.findFirst.mockResolvedValue(eventB);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-b' },
    ]);
    prisma.profiles.findMany.mockImplementation(({ where }: any) =>
      (where.id.in as string[]).map((id) => ({ id })),
    );
    prisma.students.findMany.mockResolvedValue([]);
    prisma.student_guardians.findMany.mockResolvedValue([]);
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    prisma.event_attendees.findMany.mockResolvedValue([]);
    prisma.event_attendees.count.mockResolvedValue(0);
    prisma.event_attendees.create.mockResolvedValue({ id: 'created-attendee' });
    prisma.event_attendees.findFirst.mockResolvedValue(null);
    prisma.event_attendees.updateMany.mockResolvedValue({ count: 1 });
    prisma.event_reminders.create.mockResolvedValue({ id: 'created-reminder' });
    prisma.event_reminders.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((callback: (tx: any) => unknown) =>
      callback(prisma),
    );
    prisma.$queryRaw.mockImplementation((statement: any) => {
      const text = sqlText(statement);
      if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
      if (text.includes('attendee.id AS resource_id')) return [attendeeParent];
      if (text.includes('reminder.id AS resource_id')) return [reminderParent];
      return [eventB];
    });
  });

  describe('capability-paired management scope', () => {
    it('allows organization leadership only in the organization on that role row', () => {
      expect(() =>
        assertCanManageEventParent(eventA, 'actor', [
          { role: 'admin', organization_id: 'school-a' },
        ]),
      ).not.toThrow();
      expect(() =>
        assertCanManageEventParent(eventB, 'actor', [
          { role: 'admin', organization_id: 'school-a' },
        ]),
      ).toThrow(ForbiddenException);
    });

    it.each(['principal', 'deputy_principal'])(
      'allows %s leadership in the event organization',
      (role) => {
        expect(() =>
          assertCanManageEventParent(eventB, 'actor', [
            { role, organization_id: 'school-b' },
          ]),
        ).not.toThrow();
      },
    );

    it('allows teachers/HODs only for their own event in their own organization', () => {
      expect(() =>
        assertCanManageEventParent(eventB, 'teacher-b', [
          { role: 'teacher', organization_id: 'school-b' },
        ]),
      ).not.toThrow();
      expect(() =>
        assertCanManageEventParent(eventB, 'other-teacher', [
          { role: 'hod', organization_id: 'school-b' },
        ]),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanManageEventParent(eventB, 'teacher-b', [
          { role: 'teacher', organization_id: 'school-a' },
        ]),
      ).toThrow(ForbiddenException);
    });

    it('preserves the class-teacher implication for own-event management', () => {
      expect(() =>
        assertCanManageEventParent(eventB, 'teacher-b', [
          { role: 'class_teacher', organization_id: 'school-b' },
        ]),
      ).not.toThrow();
    });

    it('does not let an unrelated school-B row donate scope to an admin row in school A', () => {
      expect(() =>
        assertCanManageEventParent(eventB, 'actor', [
          { role: 'admin', organization_id: 'school-a' },
          { role: 'student', organization_id: 'school-b' },
        ]),
      ).toThrow(ForbiddenException);
    });

    it('preserves legacy tenant-wide leadership, including null-organization events', () => {
      expect(() =>
        assertCanManageEventParent(eventB, 'actor', [
          { role: 'school_admin', organization_id: null },
        ]),
      ).not.toThrow();
      expect(() =>
        assertCanManageEventParent(
          { ...eventB, organization_id: null },
          'actor',
          [{ role: 'admin', organization_id: null }],
        ),
      ).not.toThrow();
    });
  });

  describe('management operations inherit the locked parent event', () => {
    it('rejects cross-school attendee-list access before reading the roster', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      await expect(
        listAuthorizedEventAttendees(prisma, 'tenant', 'actor', 'event-b'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.event_attendees.findMany).not.toHaveBeenCalled();
    });

    it('locks, authorizes, validates, deduplicates and creates an attendee in one transaction', async () => {
      await addAuthorizedEventAttendees(prisma, 'tenant', 'actor', 'event-b', {
        attendees: [
          {
            user_id: 'invitee',
            attendee_type: 'parent',
            response_status: 'pending',
          },
        ],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const lock = prisma.$queryRaw.mock.calls[0][0];
      expect(sqlText(lock)).toContain('FROM calendar_events');
      expect(sqlText(lock)).toContain('FOR UPDATE');
      expect(lock.values).toEqual(
        expect.arrayContaining(['event-b', 'tenant']),
      );
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'actor', tenant_id: 'tenant' },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      expect(prisma.event_attendees.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant',
          event_id: 'event-b',
          user_id: 'invitee',
          attendee_type: 'parent',
          response_status: 'pending',
          attended: false,
        },
      });
    });

    it('rejects an attendee identity outside the tenant inside the parent transaction', async () => {
      prisma.profiles.findMany.mockResolvedValue([]);
      await expect(
        addAuthorizedEventAttendees(prisma, 'tenant', 'actor', 'event-b', {
          attendees: [{ user_id: 'foreign-user', attendee_type: 'parent' }],
        }),
      ).rejects.toThrow('Event attendee user not found');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.event_attendees.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-school manager before creating attendees or reminders', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      await expect(
        addAuthorizedEventAttendees(prisma, 'tenant', 'actor', 'event-b', {
          attendees: [{ attendee_type: 'staff' }],
        }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        createAuthorizedEventReminder(prisma, 'tenant', 'actor', 'event-b', {
          remindAt: '2026-08-26T10:00:00.000Z',
          channel: 'email',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.event_attendees.create).not.toHaveBeenCalled();
      expect(prisma.event_reminders.create).not.toHaveBeenCalled();
    });

    it('binds attendee-id authorization and the final write to the captured parent', async () => {
      prisma.event_attendees.findFirst.mockResolvedValue({
        id: 'attendee-b',
        event_id: 'event-b',
      });
      await updateAuthorizedEventAttendee(
        prisma,
        'tenant',
        'actor',
        'attendee-b',
        { attended: true },
      );

      const lock = prisma.$queryRaw.mock.calls[0][0];
      expect(sqlText(lock)).toContain('JOIN calendar_events event_parent');
      expect(sqlText(lock)).toContain('attendee.tenant_id');
      expect(sqlText(lock)).toContain('FOR UPDATE OF attendee, event_parent');
      expect(prisma.event_attendees.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'attendee-b',
          tenant_id: 'tenant',
          event_id: 'event-b',
          deleted_at: null,
        },
        data: expect.objectContaining({
          attended: true,
          responded_at: expect.any(Date),
          updated_at: expect.any(Date),
        }),
      });
      expect(prisma.event_attendees.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'attendee-b',
          tenant_id: 'tenant',
          event_id: 'event-b',
          deleted_at: null,
        },
      });
    });

    it('fails closed when the attendee parent disappears before the lock', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(
        updateAuthorizedEventAttendee(prisma, 'tenant', 'actor', 'attendee-b', {
          attended: true,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.event_attendees.updateMany).not.toHaveBeenCalled();
    });

    it('binds reminder-id authorization and deletion to the captured parent', async () => {
      await deleteAuthorizedEventReminder(
        prisma,
        'tenant',
        'actor',
        'reminder-b',
      );
      const lock = prisma.$queryRaw.mock.calls[0][0];
      expect(sqlText(lock)).toContain('JOIN calendar_events event_parent');
      expect(sqlText(lock)).toContain('reminder.tenant_id');
      expect(sqlText(lock)).toContain('FOR UPDATE OF reminder, event_parent');
      expect(prisma.event_reminders.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'reminder-b',
          tenant_id: 'tenant',
          event_id: 'event-b',
          deleted_at: null,
        },
        data: {
          deleted_at: expect.any(Date),
          updated_at: expect.any(Date),
        },
      });
    });
  });

  describe('RSVP audience and invitation authorization', () => {
    it('rejects an uninvited caller whose role is scoped to another school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-a' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('allows an organization member in an all audience and uses one atomic partial-index upsert', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-b' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).resolves.toEqual(savedRsvp);

      const parentLock = prisma.$queryRaw.mock.calls[0][0];
      const upsert = prisma.$queryRaw.mock.calls[1][0];
      expect(sqlText(parentLock)).toContain('FOR SHARE');
      expect(sqlText(upsert)).toContain('INSERT INTO event_attendees');
      expect(sqlText(upsert)).toContain(
        'ON CONFLICT (tenant_id, event_id, user_id)',
      );
      expect(sqlText(upsert)).toContain('WHERE deleted_at IS NULL');
      expect(upsert.values).toEqual(
        expect.arrayContaining(['tenant', 'event-b', 'actor', 'going']),
      );
    });

    it('allows a management-created typed invitation independently of organization membership', async () => {
      prisma.event_attendees.findFirst.mockResolvedValue({
        attendee_type: 'parent',
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: 'school-a' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'maybe',
        ),
      ).resolves.toEqual(savedRsvp);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('does not treat a legacy self-RSVP user row as its own invitation grant', async () => {
      prisma.event_attendees.findFirst.mockResolvedValue({
        attendee_type: 'user',
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-a' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['parent', 'parents'],
      ['student', 'students'],
      ['teacher', 'teachers'],
      ['principal', 'staff'],
    ])('allows a school-B %s in the %s audience', async (role, audience) => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role, organization_id: 'school-b' },
      ]);
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
        return [{ ...eventB, target_audience: audience }];
      });
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).resolves.toEqual(savedRsvp);
    });

    it('denies a student from a teachers audience in the same school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.$queryRaw.mockResolvedValue([
        { ...eventB, target_audience: 'teachers' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a parent whose active child enrolment matches a specifically targeted class', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: 'school-b' },
      ]);
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'child' },
      ]);
      prisma.student_enrollments.findMany.mockResolvedValue([
        {
          grade_level_id: 'grade-7',
          class_sections: { class_id: 'class-7' },
        },
      ]);
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
        return [
          {
            ...eventB,
            target_audience: 'specific_class',
            target_class_id: 'class-7',
          },
        ];
      });
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).resolves.toEqual(savedRsvp);
    });

    it('fails closed for an unknown audience label', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.$queryRaw.mockResolvedValue([
        { ...eventB, target_audience: 'secret_group' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('preserves a tenant-wide audience role but does not over-apply a school role to a null-organization event', async () => {
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
        return [{ ...eventB, organization_id: null }];
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: null },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).resolves.toEqual(savedRsvp);

      jest.clearAllMocks();
      prisma.$transaction.mockImplementation((callback: (tx: any) => unknown) =>
        callback(prisma),
      );
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
        return [{ ...eventB, organization_id: null }];
      });
      prisma.event_attendees.findFirst.mockResolvedValue(null);
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: 'school-b' },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a parent whose child is in the targeted grade and denies a class with no id', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: 'school-b' },
      ]);
      prisma.student_guardians.findMany.mockResolvedValue([
        { student_id: 'child' },
      ]);
      prisma.student_enrollments.findMany.mockResolvedValue([
        { grade_level_id: 'grade-7', class_sections: { class_id: 'class-7' } },
      ]);
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [savedRsvp];
        return [
          {
            ...eventB,
            target_audience: 'specific_grade',
            target_grade_id: 'grade-7',
          },
        ];
      });
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).resolves.toEqual(savedRsvp);

      prisma.$queryRaw.mockResolvedValue([
        { ...eventB, target_audience: 'specific_class', target_class_id: null },
      ]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('denies an RSVP when the actor has no role in the school and when the insert returns nothing', async () => {
      prisma.user_roles.findMany.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([eventB]);
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: 'school-b' },
      ]);
      prisma.$queryRaw.mockImplementation((statement: any) => {
        const text = sqlText(statement);
        if (text.includes('INSERT INTO event_attendees')) return [];
        return [{ ...eventB, target_audience: 'all' }];
      });
      await expect(
        upsertAuthorizedEventRsvp(
          prisma,
          'tenant',
          'actor',
          'event-b',
          'going',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
