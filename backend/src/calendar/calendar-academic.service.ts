import { Injectable, Logger } from '@nestjs/common';
import { CalendarEvent } from './calendar.service';
import { CalendarEventsService } from './calendar-events.service';

@Injectable()
export class CalendarAcademicService {
  private readonly logger = new Logger(CalendarAcademicService.name);

  constructor(private readonly eventsService: CalendarEventsService) {}

  async createAcademicYearCalendar(
    tenantId: string,
    academicYear: {
      name: string;
      startDate: Date;
      endDate: Date;
      terms: Array<{ name: string; startDate: Date; endDate: Date }>;
      holidays: Array<{ name: string; startDate: Date; endDate: Date }>;
    },
  ): Promise<CalendarEvent[]> {
    const events: CalendarEvent[] = [];

    for (const term of academicYear.terms) {
      events.push(
        await this.eventsService.createEvent({
          tenantId,
          title: term.name,
          description: `Academic term: ${term.name}`,
          startDate: term.startDate,
          endDate: term.endDate,
          type: 'academic',
          metadata: { created_by: '00000000-0000-0000-0000-000000000000' },
        }),
      );
    }

    for (const holiday of academicYear.holidays) {
      events.push(
        await this.eventsService.createEvent({
          tenantId,
          title: holiday.name,
          description: `School holiday`,
          startDate: holiday.startDate,
          endDate: holiday.endDate,
          type: 'holiday',
          metadata: { created_by: '00000000-0000-0000-0000-000000000000' },
        }),
      );
    }

    this.logger.log(
      `Academic year calendar created with ${events.length} events`,
    );
    return events;
  }

  exportToICal(events: CalendarEvent[]): Promise<string> {
    const icalEvents = events.map((event) => {
      return [
        'BEGIN:VEVENT',
        `UID:${event.id}`,
        `DTSTART:${this.formatICalDate(event.startDate)}`,
        `DTEND:${this.formatICalDate(event.endDate)}`,
        `SUMMARY:${event.title}`,
        event.description ? `DESCRIPTION:${event.description}` : '',
        event.location ? `LOCATION:${event.location}` : '',
        'END:VEVENT',
      ]
        .filter(Boolean)
        .join('\r\n');
    });

    return Promise.resolve(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//BrightPath//SchoolHub//EN',
        ...icalEvents,
        'END:VCALENDAR',
      ].join('\r\n'),
    );
  }

  private formatICalDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  }

  async checkConflicts(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    attendees: string[],
  ): Promise<CalendarEvent[]> {
    const events = await this.eventsService.getEvents(
      tenantId,
      startDate,
      endDate,
    );
    return events.filter((event) => {
      return event.attendees?.some((attendee) => attendees.includes(attendee));
    });
  }
}
