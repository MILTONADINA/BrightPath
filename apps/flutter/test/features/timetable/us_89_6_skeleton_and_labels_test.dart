// US-89.6: the timetable loads behind a static skeleton (no blocking
// spinner), and each slot card shows the subject and room NAMES from
// GET /timetables/current, falling back to a neutral "Subject"/"Room" label
// (never the raw id). Each card is one 48dp+ target announced as
// "<subject>, <room>, <start> to <end>" in school-local time.

import 'dart:async';

import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_loader.dart';
import 'package:brightpath/features/timetable/screens/timetable_loading_skeleton.dart';
import 'package:brightpath/features/timetable/screens/timetable_slot_card.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';
import 'screens/timetable_screen_test_helpers.dart';

Map<String, dynamic> _row({String? subjectName, String? roomName}) =>
    timetableSlotRow(
      currentSlot(1, subjectName: subjectName, roomName: roomName),
      'version-7',
    );

/// The same slot on every weekday, so whichever tab opens shows it.
List<Map<String, dynamic>> _everyDay({
  String? subjectName,
  String? roomName,
}) => [
  for (var day = 1; day <= 7; day++)
    timetableSlotRow(
      currentSlot(day, day: day, subjectName: subjectName, roomName: roomName),
      'version-7',
    ),
];

Widget _card(Map<String, dynamic> slot) => MaterialApp(
  home: Scaffold(body: TimetableSlotCard(slot: slot)),
);

void main() {
  group('US-89.6 loading skeleton', () {
    testWidgets('loading shows the skeleton, not a spinner', (tester) async {
      final handle = tester.ensureSemantics();
      final pending = Completer<TimetableFeed>();
      await tester.pumpWidget(buildScreen(pending.future));
      await tester.pump();

      expect(find.byType(TimetableLoadingSkeleton), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsNothing);
      expect(find.bySemanticsLabel('Loading timetable'), findsOneWidget);

      pending.complete(TimetableFeed.live(_everyDay(subjectName: 'Maths')));
      await tester.pumpAndSettle();
      expect(find.byType(TimetableLoadingSkeleton), findsNothing);
      handle.dispose();
    });

    testWidgets('the skeleton has no running animation', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(home: Scaffold(body: TimetableLoadingSkeleton())),
      );
      // pumpAndSettle times out if any ticker keeps scheduling frames.
      await tester.pumpAndSettle();
      expect(tester.binding.hasScheduledFrame, isFalse);
    });
  });

  group('US-89.6 slot names', () {
    test('parses nullable subject_name and room_name', () {
      final named = TimetableSlotNames.fromRow(
        _row(subjectName: 'Mathematics', roomName: 'Room 4'),
      );
      expect(named.subjectName, 'Mathematics');
      expect(named.roomName, 'Room 4');

      final unnamed = TimetableSlotNames.fromRow(_row());
      expect(unnamed.subjectName, isNull);
      expect(unnamed.roomName, isNull);

      final blank = TimetableSlotNames.fromRow(
        _row(subjectName: '  ', roomName: ''),
      );
      expect(blank.subjectName, isNull);
      expect(blank.roomName, isNull);
    });

    testWidgets('shows names and announces subject, room and times', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _card(_row(subjectName: 'Mathematics', roomName: 'Room 4')),
      );
      expect(find.text('Mathematics'), findsOneWidget);
      expect(find.textContaining('Room 4'), findsOneWidget);
      expect(
        find.bySemanticsLabel('Mathematics, Room 4, 08:00 to 08:40'),
        findsOneWidget,
      );
      handle.dispose();
    });

    testWidgets('missing names fall back to neutral labels, never ids', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      final row = _row();
      await tester.pumpWidget(_card(row));

      expect(find.text('Subject'), findsOneWidget);
      expect(find.text('Room'), findsOneWidget);
      expect(
        find.bySemanticsLabel('Subject, Room, 08:00 to 08:40'),
        findsOneWidget,
      );
      expect(find.textContaining(row['subject_id'] as String), findsNothing);
      expect(
        find.textContaining(row['class_section_id'] as String),
        findsNothing,
      );
      handle.dispose();
    });

    testWidgets('each slot card is a 48dp or larger target', (tester) async {
      await tester.pumpWidget(_card(_row(subjectName: 'Mathematics')));
      final size = tester.getSize(find.byType(TimetableSlotCard));
      expect(size.height, greaterThanOrEqualTo(48));
    });

    testWidgets('the screen shows view names on its slot cards', (
      tester,
    ) async {
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed.live(
              _everyDay(subjectName: 'Chemistry', roomName: 'Lab 2'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Chemistry'), findsWidgets);
      expect(find.textContaining('Lab 2'), findsWidgets);
    });
  });
}
