import { Test, TestingModule } from '@nestjs/testing';
import { CalendarAcademicService } from './calendar-academic.service';
import { CalendarEventsService } from './calendar-events.service';
import { CalendarEvent } from './calendar.service';

describe('CalendarAcademicService', () => {
  let service: CalendarAcademicService;
  let eventsService: { createEvent: jest.Mock; getEvents: jest.Mock };

  beforeEach(async () => {
    eventsService = {
      createEvent: jest.fn(),
      getEvents: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarAcademicService,
        { provide: CalendarEventsService, useValue: eventsService },
      ],
    }).compile();

    service = module.get<CalendarAcademicService>(CalendarAcademicService);
  });

  const baseEvent = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
    id: '11111111-1111-1111-1111-111111111111',
    tenantId: 'tenant-1',
    title: 'Sports Day',
    startDate: new Date('2026-01-10T09:00:00.000Z'),
    endDate: new Date('2026-01-10T11:00:00.000Z'),
    type: 'academic',
    ...overrides,
  });

  describe('createAcademicYearCalendar', () => {
    it('creates term and holiday events', async () => {
      eventsService.createEvent.mockImplementation((e) =>
        Promise.resolve({ ...e, id: 'gen' }),
      );

      const result = await service.createAcademicYearCalendar('tenant-1', {
        name: '2026',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        terms: [
          {
            name: 'Term 1',
            startDate: new Date('2026-01-01'),
            endDate: new Date('2026-04-01'),
          },
        ],
        holidays: [
          {
            name: 'Mid-term',
            startDate: new Date('2026-02-15'),
            endDate: new Date('2026-02-20'),
          },
        ],
      });

      expect(result).toHaveLength(2);
      expect(eventsService.createEvent).toHaveBeenCalledTimes(2);
      expect(eventsService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'academic', title: 'Term 1' }),
      );
      expect(eventsService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'holiday', title: 'Mid-term' }),
      );
    });
  });

  describe('exportToICal', () => {
    it('exports all-day @db.Date values as DATE with an exclusive end', async () => {
      const ical = await service.exportToICal([
        baseEvent({
          allDay: true,
          startDate: new Date('2026-08-15T00:00:00.000Z'),
          endDate: new Date('2026-08-15T00:00:00.000Z'),
        }),
      ]);
      expect(ical).toContain('DTSTART;VALUE=DATE:20260815');
      expect(ical).toContain('DTEND;VALUE=DATE:20260816');
      expect(ical).not.toContain('DTSTART:20260815T000000Z');
    });

    it('escapes special RFC 5545 characters in SUMMARY', async () => {
      const ical = await service.exportToICal([
        baseEvent({ title: 'Math; Class, Room\\A' }),
      ]);
      expect(ical).toContain('SUMMARY:Math\\; Class\\, Room\\\\A');
    });

    it('does NOT allow CRLF injection of a forged VEVENT via title', async () => {
      const ical = await service.exportToICal([
        baseEvent({
          title: 'Real\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Forged',
        }),
      ]);

      // Only one genuine VEVENT block must be present — no forged event.
      // Count standalone structural lines (escaped occurrences live INSIDE the
      // SUMMARY value as literal "\n...", so they are not their own lines).
      const lines = ical.split('\r\n');
      const beginCount = lines.filter((l) => l === 'BEGIN:VEVENT').length;
      const endCount = lines.filter((l) => l === 'END:VEVENT').length;
      expect(beginCount).toBe(1);
      expect(endCount).toBe(1);
      // The injected newlines are neutralised to literal \n inside SUMMARY.
      expect(ical).toContain(
        'SUMMARY:Real\\nEND:VEVENT\\nBEGIN:VEVENT\\nSUMMARY:Forged',
      );
    });

    it('escapes DESCRIPTION and LOCATION newlines', async () => {
      const ical = await service.exportToICal([
        baseEvent({
          description: 'Line1\nLine2',
          location: 'Hall;1',
        }),
      ]);
      expect(ical).toContain('DESCRIPTION:Line1\\nLine2');
      expect(ical).toContain('LOCATION:Hall\\;1');
    });

    it('omits DESCRIPTION/LOCATION lines when absent', async () => {
      const ical = await service.exportToICal([baseEvent({})]);
      expect(ical).not.toContain('DESCRIPTION:');
      expect(ical).not.toContain('LOCATION:');
    });

    it('strips CR/LF from UID for defense-in-depth', async () => {
      const ical = await service.exportToICal([
        baseEvent({ id: 'abc\r\ndef' as unknown as string }),
      ]);
      expect(ical).toContain('UID:abcdef');
    });

    it('wraps events in a VCALENDAR envelope', async () => {
      const ical = await service.exportToICal([baseEvent({})]);
      expect(ical.startsWith('BEGIN:VCALENDAR')).toBe(true);
      expect(ical.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
      expect(ical).toContain('VERSION:2.0');
    });
  });

  describe('checkConflicts', () => {
    it('returns every time-overlapping event when rows carry no attendee roster', async () => {
      // Real calendar_events rows have no attendee list (rowToEvent leaves
      // attendees undefined), so all overlapping events are conflicts.
      eventsService.getEvents.mockResolvedValue([
        baseEvent({ id: 'a' }),
        baseEvent({ id: 'b' }),
      ]);

      const result = await service.checkConflicts(
        'tenant-1',
        new Date('2026-01-01'),
        new Date('2026-01-31'),
        ['user-2'],
      );

      expect(result.map((e) => e.id)).toEqual(['a', 'b']);
    });

    it('narrows to events sharing an attendee when a roster is present', async () => {
      eventsService.getEvents.mockResolvedValue([
        baseEvent({ id: 'a', attendees: ['user-1', 'user-2'] }),
        baseEvent({ id: 'b', attendees: ['user-9'] }),
      ]);

      const result = await service.checkConflicts(
        'tenant-1',
        new Date('2026-01-01'),
        new Date('2026-01-31'),
        ['user-2'],
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('a');
    });

    it('returns all overlaps when no attendee IDs are supplied', async () => {
      eventsService.getEvents.mockResolvedValue([
        baseEvent({ id: 'a', attendees: ['user-1'] }),
        baseEvent({ id: 'b' }),
      ]);

      const result = await service.checkConflicts(
        'tenant-1',
        new Date('2026-01-01'),
        new Date('2026-01-31'),
        [],
      );

      expect(result.map((e) => e.id)).toEqual(['a', 'b']);
    });
  });
});
