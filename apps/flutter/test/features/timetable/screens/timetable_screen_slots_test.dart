// test/features/timetable/screens/timetable_screen_slots_test.dart
//
// Widget tests for TimetableScreen slot rendering and tab switching.
//
// Fixtures match the REAL backend shape returned by GET /timetables/entries
// (raw `timetable_entries` rows): `day_of_week` is a lowercase day NAME
// string ('monday'..'sunday'), and the subject/teacher are NESTED
// (subjects.name, staff.profiles.full_name) — there are no flat
// subject_name/teacher_name columns. `room` is a real scalar column.

import 'package:flutter_test/flutter_test.dart';

import 'timetable_screen_test_helpers.dart';

void main() {
  group('TimetableScreen — slots', () {
    testWidgets('shows timetable slots for Monday (day_of_week "monday")', (tester) async {
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '08:00',
          'subjects': {'name': 'Mathematics'},
          'staff': {
            'profiles': {'full_name': 'Mr. Kamau'},
          },
          'room': 'Room 3A',
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      // Navigate to Monday tab (index 0) explicitly
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      expect(find.text('Mathematics'), findsOneWidget);
    });

    testWidgets('renders nested subject, teacher and room with no crash', (tester) async {
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '09:00',
          'subjects': {'name': 'Chemistry'},
          'staff': {
            'profiles': {'full_name': 'Dr. Otieno'},
          },
          'room': 'Lab 1',
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      // Navigate to Monday tab explicitly
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      // No _TypeError thrown; subject + teacher + room render from the nested shape.
      expect(tester.takeException(), isNull);
      expect(find.text('Chemistry'), findsOneWidget);
      expect(find.textContaining('Dr. Otieno'), findsOneWidget);
      expect(find.textContaining('Lab 1'), findsOneWidget);
    });

    testWidgets('start time is truncated to 5 chars (HH:mm)', (tester) async {
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '08:45:00',
          'subjects': {'name': 'History'},
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      // The card should show "08:45" (first 5 chars of "08:45:00")
      expect(find.text('08:45'), findsOneWidget);
    });

    testWidgets('can switch to Tuesday tab to view Tuesday slots', (tester) async {
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '08:00',
          'subjects': {'name': 'MondaySubject'},
        },
        {
          'day_of_week': 'tuesday',
          'start_time': '09:00',
          'subjects': {'name': 'TuesdaySubject'},
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      // Navigate to Monday first to confirm Monday content
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();
      expect(find.text('MondaySubject'), findsOneWidget);

      // Then switch to Tuesday
      await tester.tap(find.text('Tue'));
      await tester.pumpAndSettle();
      expect(find.text('TuesdaySubject'), findsOneWidget);
    });

    testWidgets('shows no classes message for empty day tab', (tester) async {
      // Only Monday has a slot; Tuesday should show empty
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '08:00',
          'subjects': {'name': 'Math'},
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Tue'));
      await tester.pumpAndSettle();

      expect(find.text('No classes scheduled'), findsAtLeastNWidgets(1));
    });

    testWidgets('falls back to "Class" when subject/teacher are absent', (tester) async {
      // Teacher is optional (staff is null when teacher_id is null) and the
      // nested subjects object may be missing — neither should crash.
      final slots = [
        {
          'day_of_week': 'monday',
          'start_time': '10:00',
          'staff': null,
          'room': 'Hall B',
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('Class'), findsOneWidget);
      expect(find.textContaining('Hall B'), findsOneWidget);
    });
  });
}
