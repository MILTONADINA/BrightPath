import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  addAuthorizedEventAttendees,
  createAuthorizedEventReminder,
  deleteAuthorizedEventReminder,
  listAuthorizedEventAttendees,
  updateAuthorizedEventAttendee,
} from './misc-event-subresource-authz.helper';
import { listEventAttendeesWithProfiles } from './misc-event-attendee-list.helper';

jest.mock('./misc-event-attendee-list.helper', () => ({
  listEventAttendeesWithProfiles: jest.fn(),
}));
jest.mock('./misc-event-attendees.guard', () => ({
  assertAttendeeUsersInTenant: jest.fn().mockResolvedValue(undefined),
}));

const event = {
  id: 'event-1',
  organization_id: 'school-1',
  created_by: 'principal-1',
  target_audience: 'all',
  target_class_id: null,
  target_grade_id: null,
};

function mk() {
  const prisma: Record<string, any> = {
    calendar_events: { findFirst: jest.fn().mockResolvedValue(event) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: 'school-1' }]),
    },
    event_attendees: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
    },
    event_reminders: { create: jest.fn(), updateMany: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([event]),
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

beforeEach(() =>
  (listEventAttendeesWithProfiles as jest.Mock)
    .mockReset()
    .mockResolvedValue({ data: [], total: 0 }),
);

describe('event attendee reads and writes', () => {
  it('404s listing attendees of a missing event and forbids a non-manager', async () => {
    const missing = mk();
    missing.calendar_events.findFirst.mockResolvedValue(null);
    await expect(
      listAuthorizedEventAttendees(
        missing as never,
        'tenant-1',
        'admin-1',
        'event-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const outsider = mk();
    outsider.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: 'school-1' },
    ]);
    await expect(
      listAuthorizedEventAttendees(
        outsider as never,
        'tenant-1',
        'stu-1',
        'event-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(listEventAttendeesWithProfiles).not.toHaveBeenCalled();
  });

  it('lists attendees for a manager with the page query', async () => {
    const prisma = mk();
    await expect(
      listAuthorizedEventAttendees(
        prisma as never,
        'tenant-1',
        'admin-1',
        'event-1',
        { page: 2, limit: 10 },
      ),
    ).resolves.toEqual({ data: [], total: 0 });
    expect(listEventAttendeesWithProfiles).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'event-1',
      { page: 2, limit: 10 },
    );
  });

  it('adds only attendees not already present and keeps user-less attendees', async () => {
    const prisma = mk();
    prisma.event_attendees.findMany.mockResolvedValue([{ user_id: 'u-1' }]);
    prisma.event_attendees.create.mockImplementation(async ({ data }: any) => ({
      id: `new-${data.user_id ?? 'guest'}`,
      ...data,
    }));
    const dto = {
      attendees: [
        { user_id: 'u-1', attendee_type: 'staff' },
        {
          user_id: 'u-2',
          attendee_type: 'staff',
          response_status: 'going',
          attended: true,
        },
        { attendee_type: 'external' },
      ],
    };
    const out = await addAuthorizedEventAttendees(
      prisma as never,
      'tenant-1',
      'admin-1',
      'event-1',
      dto as never,
    );
    expect(out.map((r: any) => r.id)).toEqual(['new-u-2', 'new-guest']);
    expect(
      prisma.event_attendees.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tenant-1',
      event_id: 'event-1',
      user_id: { in: ['u-1', 'u-2'] },
    });
    expect(prisma.event_attendees.create.mock.calls[0][0].data).toMatchObject({
      user_id: 'u-2',
      response_status: 'going',
      attended: true,
    });
    expect(prisma.event_attendees.create.mock.calls[1][0].data).toMatchObject({
      user_id: null,
      response_status: null,
      attended: false,
    });
  });

  it('skips the presence lookup when no attendee names a user', async () => {
    const prisma = mk();
    prisma.event_attendees.create.mockResolvedValue({ id: 'guest' });
    await addAuthorizedEventAttendees(
      prisma as never,
      'tenant-1',
      'admin-1',
      'event-1',
      { attendees: [{ attendee_type: 'external' }] } as never,
    );
    expect(prisma.event_attendees.findMany).not.toHaveBeenCalled();
  });
});

describe('updateAuthorizedEventAttendee', () => {
  const row = { id: 'att-1', attended: true };
  const parent = { ...event, resource_id: 'att-1' };

  it('404s when the attendee row cannot be locked', async () => {
    const prisma = mk();
    prisma.$queryRaw.mockResolvedValue([]);
    await expect(
      updateAuthorizedEventAttendee(
        prisma as never,
        'tenant-1',
        'admin-1',
        'att-1',
        {} as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s when the update matched nothing or the row vanished before the re-read', async () => {
    const prisma = mk();
    prisma.$queryRaw.mockResolvedValue([parent]);
    prisma.event_attendees.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      updateAuthorizedEventAttendee(
        prisma as never,
        'tenant-1',
        'admin-1',
        'att-1',
        { attended: true } as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.event_attendees.updateMany.mockResolvedValue({ count: 1 });
    prisma.event_attendees.findFirst.mockResolvedValue(null);
    await expect(
      updateAuthorizedEventAttendee(
        prisma as never,
        'tenant-1',
        'admin-1',
        'att-1',
        { attended: true } as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('writes only the supplied fields and returns the stored row', async () => {
    const prisma = mk();
    prisma.$queryRaw.mockResolvedValue([parent]);
    prisma.event_attendees.updateMany.mockResolvedValue({ count: 1 });
    prisma.event_attendees.findFirst.mockResolvedValue(row);
    await expect(
      updateAuthorizedEventAttendee(
        prisma as never,
        'tenant-1',
        'admin-1',
        'att-1',
        { response_status: 'declined' } as never,
      ),
    ).resolves.toBe(row);
    const data = prisma.event_attendees.updateMany.mock.calls[0][0].data;
    expect(data.response_status).toBe('declined');
    expect(data).not.toHaveProperty('attended');
    expect(
      prisma.event_attendees.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'att-1',
      event_id: 'event-1',
      tenant_id: 'tenant-1',
    });
  });
});

describe('event reminders', () => {
  it('creates a reminder for a managed event', async () => {
    const prisma = mk();
    prisma.event_reminders.create.mockResolvedValue({ id: 'rem-1' });
    await expect(
      createAuthorizedEventReminder(
        prisma as never,
        'tenant-1',
        'admin-1',
        'event-1',
        { remindAt: '2026-12-01T08:00:00.000Z', channel: 'email' } as never,
      ),
    ).resolves.toEqual({ id: 'rem-1' });
    expect(prisma.event_reminders.create.mock.calls[0][0].data).toEqual({
      tenant_id: 'tenant-1',
      event_id: 'event-1',
      remind_at: new Date('2026-12-01T08:00:00.000Z'),
      channel: 'email',
    });
  });

  it('refuses reminder creation by a non-manager', async () => {
    const prisma = mk();
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(
      createAuthorizedEventReminder(
        prisma as never,
        'tenant-1',
        'x',
        'event-1',
        {} as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.event_reminders.create).not.toHaveBeenCalled();
  });

  it('404s deleting a reminder that cannot be locked or no longer matches', async () => {
    const prisma = mk();
    prisma.$queryRaw.mockResolvedValue([]);
    await expect(
      deleteAuthorizedEventReminder(
        prisma as never,
        'tenant-1',
        'admin-1',
        'rem-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.$queryRaw.mockResolvedValue([{ ...event, resource_id: 'rem-1' }]);
    prisma.event_reminders.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      deleteAuthorizedEventReminder(
        prisma as never,
        'tenant-1',
        'admin-1',
        'rem-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('soft-deletes the reminder scoped to its event', async () => {
    const prisma = mk();
    prisma.$queryRaw.mockResolvedValue([{ ...event, resource_id: 'rem-1' }]);
    prisma.event_reminders.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      deleteAuthorizedEventReminder(
        prisma as never,
        'tenant-1',
        'admin-1',
        'rem-1',
      ),
    ).resolves.toEqual({ success: true });
    const arg = prisma.event_reminders.updateMany.mock.calls[0][0];
    expect(arg.where).toMatchObject({
      id: 'rem-1',
      event_id: 'event-1',
      tenant_id: 'tenant-1',
      deleted_at: null,
    });
    expect(arg.data.deleted_at).toBeInstanceOf(Date);
  });
});
