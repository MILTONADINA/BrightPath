import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CalendarEventsService } from './calendar-events.service';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto';

describe('calendar persisted settings contract (INV-TRUTH-003)', () => {
  it('whitelists bounded meeting and preference fields on create and update', async () => {
    const fields = {
      meetingPlatform: 'zoom',
      syncToCalendar: false,
      reminderEnabled: false,
      reminderHoursBefore: 24,
    };
    await expect(
      validate(
        plainToInstance(CreateCalendarEventDto, {
          title: 'Staff meeting',
          startDate: '2026-08-23',
          endDate: '2026-08-23',
          ...fields,
        }),
      ),
    ).resolves.toEqual([]);
    await expect(
      validate(plainToInstance(UpdateCalendarEventDto, fields)),
    ).resolves.toEqual([]);

    const invalid = await validate(
      plainToInstance(UpdateCalendarEventDto, {
        meetingPlatform: 'unimplemented-provider',
        reminderHoursBefore: 169,
      }),
    );
    expect(invalid.map((error) => error.property).sort()).toEqual([
      'meetingPlatform',
      'reminderHoursBefore',
    ]);
  });

  it('persists and reads back every declared setting', async () => {
    const row = {
      id: 'event-1',
      tenant_id: 'tenant-1',
      title: 'Staff meeting',
      description: null,
      start_date: new Date('2026-08-23T00:00:00.000Z'),
      end_date: new Date('2026-08-23T00:00:00.000Z'),
      event_type: 'meeting',
      all_day: true,
      location: null,
      recurrence_pattern: null,
      created_by: 'user-1',
      meeting_url: 'https://zoom.us/j/1',
      meeting_platform: 'zoom',
      sync_to_calendar: false,
      reminder_enabled: false,
      reminder_hours_before: 24,
    };
    const prisma: any = {
      calendar_events: { create: jest.fn().mockResolvedValue(row) },
    };
    const service = new CalendarEventsService(prisma);
    const result = await service.createEvent({
      tenantId: 'tenant-1',
      title: 'Staff meeting',
      startDate: row.start_date,
      endDate: row.end_date,
      type: 'meeting',
      allDay: true,
      meetingPlatform: 'zoom',
      syncToCalendar: false,
      reminderEnabled: false,
      reminderHoursBefore: 24,
      metadata: { created_by: 'user-1', meeting_url: row.meeting_url },
    });

    expect(prisma.calendar_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        meeting_platform: 'zoom',
        sync_to_calendar: false,
        reminder_enabled: false,
        reminder_hours_before: 24,
      }),
    });
    expect(result).toMatchObject({
      meetingPlatform: 'zoom',
      syncToCalendar: false,
      reminderEnabled: false,
      reminderHoursBefore: 24,
    });
  });
});
