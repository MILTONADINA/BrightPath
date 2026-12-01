import { CalendarEventsService } from './calendar-events.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanUpdateCalendarEvent } from './calendar-event-update-authz.helper';
import { updateCalendarEventAtomically } from './calendar-event-update-write.helper';

jest.mock('./calendar-event-update-authz.helper', () => ({
  assertCanUpdateCalendarEvent: jest.fn(),
}));
jest.mock('./calendar-event-update-write.helper', () => ({
  updateCalendarEventAtomically: jest.fn().mockResolvedValue({ id: 'event-1' }),
}));
jest.mock('./calendar-event-mapping.helper', () => ({
  mapCalendarEventRow: jest.fn((row) => row),
  assertCalendarEventDateOrder: jest.fn(),
}));

describe('CalendarEventsService.updateEvent optional fields', () => {
  it('writes meeting platform, sync, and reminder fields when they are supplied', async () => {
    const service = new CalendarEventsService({} as never);
    await service.updateEvent(
      'event-1',
      'tenant-1',
      {
        meetingPlatform: 'meet',
        syncToCalendar: true,
        reminderEnabled: false,
        reminderHoursBefore: 2,
      },
      { userId: 'user-1' } as never,
    );
    expect(assertCanUpdateCalendarEvent).toHaveBeenCalled();
    const data = (updateCalendarEventAtomically as jest.Mock).mock.calls[0][3];
    expect(data).toEqual(
      expect.objectContaining({
        meeting_platform: 'meet',
        sync_to_calendar: true,
        reminder_enabled: false,
        reminder_hours_before: 2,
      }),
    );
  });

  it('writes the all-day flag when it is supplied', async () => {
    const service = new CalendarEventsService(
      Object.create(PrismaService.prototype),
    );
    await service.updateEvent(
      'event-1',
      'tenant-1',
      { allDay: true },
      {
        userId: 'user-1',
        roles: [],
        organizationScope: { tenantWide: true, organizationIds: [] },
      },
    );
    const data = (updateCalendarEventAtomically as jest.Mock).mock
      .lastCall?.[3];
    expect(data).toEqual(expect.objectContaining({ all_day: true }));
  });
});
