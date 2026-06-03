import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for CalendarApi
void main() {
  final instance = BrightpathApi().getCalendarApi();

  group(CalendarApi, () {
    // Check for scheduling conflicts for given attendees and time range
    //
    //Future calendarControllerCheckConflicts(CheckConflictsDto checkConflictsDto) async
    test('test calendarControllerCheckConflicts', () async {
      // TODO
    });

    // Create academic year calendar with terms
    //
    //Future calendarControllerCreateAcademicYearCalendar(CreateAcademicYearCalendarDto createAcademicYearCalendarDto) async
    test('test calendarControllerCreateAcademicYearCalendar', () async {
      // TODO
    });

    // Create a calendar event
    //
    //Future calendarControllerCreateEvent(CreateCalendarEventDto createCalendarEventDto) async
    test('test calendarControllerCreateEvent', () async {
      // TODO
    });

    // Delete a calendar event
    //
    //Future calendarControllerDeleteEvent(String id) async
    test('test calendarControllerDeleteEvent', () async {
      // TODO
    });

    // Export calendar events as iCal (.ics) file
    //
    //Future calendarControllerExportToICal(String startDate, String endDate) async
    test('test calendarControllerExportToICal', () async {
      // TODO
    });

    // List calendar events with optional date range and type filter
    //
    //Future calendarControllerGetEvents({ String startDate, String endDate, String type }) async
    test('test calendarControllerGetEvents', () async {
      // TODO
    });

    // Get upcoming events
    //
    //Future calendarControllerGetUpcomingEvents({ num limit }) async
    test('test calendarControllerGetUpcomingEvents', () async {
      // TODO
    });

    // Update a calendar event
    //
    //Future calendarControllerUpdateEvent(String id, UpdateCalendarEventDto updateCalendarEventDto) async
    test('test calendarControllerUpdateEvent', () async {
      // TODO
    });

  });
}
