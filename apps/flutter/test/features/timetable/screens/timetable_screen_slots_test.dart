// test/features/timetable/screens/timetable_screen_slots_test.dart
//
// Widget tests for TimetableScreen slot rendering and tab switching.

import 'package:flutter_test/flutter_test.dart';

import 'timetable_screen_test_helpers.dart';

void main() {
  group('TimetableScreen — slots', () {
    testWidgets('shows timetable slots for Monday (day 1)', (tester) async {
      final slots = [
        {
          'day_of_week': 1, // Monday
          'start_time': '08:00',
          'subject_name': 'Mathematics',
          'teacher_name': 'Mr. Kamau',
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

    testWidgets('shows subject and teacher info in card', (tester) async {
      final slots = [
        {
          'day_of_week': 1,
          'start_time': '09:00',
          'subject_name': 'Chemistry',
          'teacher_name': 'Dr. Otieno',
          'room': 'Lab 1',
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      // Navigate to Monday tab explicitly
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      expect(find.text('Chemistry'), findsOneWidget);
      expect(find.textContaining('Dr. Otieno'), findsOneWidget);
    });

    testWidgets('start time is truncated to 5 chars (HH:mm)', (tester) async {
      final slots = [
        {
          'day_of_week': 1,
          'start_time': '08:45:00',
          'subject_name': 'History',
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
          'day_of_week': 1,
          'start_time': '08:00',
          'subject_name': 'MondaySubject',
        },
        {
          'day_of_week': 2,
          'start_time': '09:00',
          'subject_name': 'TuesdaySubject',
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
          'day_of_week': 1,
          'start_time': '08:00',
          'subject_name': 'Math',
        },
      ];

      await tester.pumpWidget(buildScreenData(slots));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Tue'));
      await tester.pumpAndSettle();

      expect(find.text('No classes scheduled'), findsAtLeastNWidgets(1));
    });
  });
}
