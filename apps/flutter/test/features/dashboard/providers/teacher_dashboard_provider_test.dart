import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/dashboard/providers/teacher_dashboard_provider.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';

// ---------------------------------------------------------------------------
// teacherScheduleProvider regression tests.
//
// These feed the REAL GET /timetables/entries row shape (raw
// `timetable_entries` rows): `day_of_week` is a lowercase day-NAME STRING
// ('monday'..'sunday') and the subject/class are NESTED under
// `subjects.name` / `class_sections.name`. The previous provider cast
// `day_of_week` to `int` (always null → empty strip) and read a flat
// `subject_name` (always missing → 'Class'); fabricated flat fixtures hid it.
// ---------------------------------------------------------------------------

/// The lowercase day name (`'monday'`..`'sunday'`) for a 1..7 weekday number.
const _dayNames = <int, String>{
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
  7: 'sunday',
};

Map<String, dynamic> _row({
  required String dayOfWeek,
  required String start,
  String? subjectName,
  String? sectionName,
}) {
  return {
    'day_of_week': dayOfWeek,
    'start_time': start,
    'subjects': subjectName == null ? null : {'name': subjectName},
    'class_sections': sectionName == null ? null : {'name': sectionName},
    'staff': {
      'profiles': {'full_name': 'Grace Otieno'},
    },
  };
}

// The school day comes from the TENANT calendar, never the device clock:
// this instant is 2026-08-21 (Friday) in UTC but already 2026-08-22
// (Saturday) in Africa/Nairobi, so a provider that still read
// `DateTime.now().weekday` would filter to the wrong day here.
final _tenantClock = TenantClock(
  'Africa/Nairobi',
  instant: () => DateTime.parse('2026-08-21T21:30:00Z'),
);

ProviderContainer _containerWith(List<Map<String, dynamic>> entries) {
  final container = ProviderContainer(
    overrides: [
      timetableProvider.overrideWith((ref) async => entries),
      // tenantClockProvider watches authProvider, which reads
      // Supabase.instance — unavailable in a unit test. Pin the tenant clock.
      tenantClockProvider.overrideWithValue(_tenantClock),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  group('teacherScheduleProvider — real backend row shape', () {
    final tenantWeekday = _tenantClock.weekday;
    final todayName = _dayNames[tenantWeekday]!;
    final otherDay = _dayNames[tenantWeekday == 7 ? 1 : 7]!;

    test('maps the day-NAME string + nested subject/class (no crash)',
        () async {
      final container = _containerWith([
        _row(
          dayOfWeek: todayName,
          start: '08:00:00',
          subjectName: 'Mathematics',
          sectionName: 'Form 1 West',
        ),
      ]);

      final slots = await container.read(teacherScheduleProvider.future);

      expect(slots, hasLength(1));
      expect(slots.first.time, '08:00');
      // class label resolves from nested class_sections.name…
      expect(slots.first.label, 'Form 1 West');
      // …and subject from nested subjects.name (NOT the 'Class' fallback).
      expect(slots.first.subject, 'Mathematics');
    });

    test('filters out lessons on other days', () async {
      final container = _containerWith([
        _row(
          dayOfWeek: otherDay,
          start: '09:00:00',
          subjectName: 'History',
          sectionName: 'Form 2 East',
        ),
      ]);

      final slots = await container.read(teacherScheduleProvider.future);
      expect(slots, isEmpty);
    });

    test('sorts today\'s lessons by start_time', () async {
      final container = _containerWith([
        _row(
          dayOfWeek: todayName,
          start: '10:00:00',
          subjectName: 'English',
          sectionName: 'Form 1 West',
        ),
        _row(
          dayOfWeek: todayName,
          start: '08:00:00',
          subjectName: 'Mathematics',
          sectionName: 'Form 1 West',
        ),
      ]);

      final slots = await container.read(teacherScheduleProvider.future);
      expect(slots.map((s) => s.time).toList(), ['08:00', '10:00']);
      expect(slots.first.subject, 'Mathematics');
    });

    test('falls back gracefully when nested subject/class are absent',
        () async {
      final container = _containerWith([
        {
          'day_of_week': todayName,
          'start_time': '11:00:00',
          // no subjects / class_sections — defensive fallbacks must hold.
        },
      ]);

      final slots = await container.read(teacherScheduleProvider.future);
      expect(slots, hasLength(1));
      expect(slots.first.subject, 'Class');
      // empty class label → label falls back to the subject default.
      expect(slots.first.label, 'Class');
      expect(slots.first.time, '11:00');
    });

    test('renders the real ISO datetime start_time as UTC HH:mm, not "1970-"',
        () async {
      // Postgres time(6) serializes as a 1970-anchored ISO UTC datetime;
      // substring(0, 5) previously rendered "1970-" on the schedule strip.
      final container = _containerWith([
        _row(
          dayOfWeek: todayName,
          start: '1970-01-01T08:00:00.000Z',
          subjectName: 'Mathematics',
          sectionName: 'Form 1 West',
        ),
      ]);

      final slots = await container.read(teacherScheduleProvider.future);
      expect(slots, hasLength(1));
      expect(slots.first.time, '08:00');
    });

    test('tolerates a numeric-string day_of_week via the shared helper',
        () async {
      final container = _containerWith([
        _row(
          dayOfWeek: '$tenantWeekday',
          start: '07:30:00',
          subjectName: 'Science',
          sectionName: 'Form 3 North',
        ),
      ]);

      final slots = await container.read(teacherScheduleProvider.future);
      expect(slots, hasLength(1));
      expect(slots.first.subject, 'Science');
    });
  });
}
