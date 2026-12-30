// US-89.6: a learner or teacher sees the timetable with its published version
// and freshness; empty, stale, offline, revoked, expired and daylight-saving
// cases are labelled, and nothing unauthorised is shown. Slots are 48dp
// targets announced as "Mathematics, Room 4, 08:00 to 08:40".

import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_slot_card.dart';
import 'package:brightpath/features/timetable/timetable_freshness.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';
import 'screens/timetable_screen_test_helpers.dart';

TimetableFreshness _freshness({
  List<String> dstDates = const <String>[],
  String? observedAt,
}) => TimetableFreshness.fromView(
  currentViewBody(
        dstDates: dstDates,
        observedAt: observedAt ?? DateTime.now().toUtc().toIso8601String(),
      )['data']
      as Map<String, dynamic>,
);

/// The same slot on every weekday, so the tab the screen opens on has it.
List<Map<String, dynamic>> _everyDay() => [
  for (var day = 1; day <= 7; day++)
    {
      'id': 'version-7:$day',
      'day_of_week': day,
      'start_time': '08:00',
      'end_time': '08:40',
      'subject_name': 'Mathematics',
      'room_name': 'Room 4',
    },
];

void main() {
  group('US-89.6 labelled view', () {
    testWidgets('a live view shows its version, timezone and observation', (
      tester,
    ) async {
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed(rows: _everyDay(), freshness: _freshness()),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Version 7 · Africa/Nairobi'), findsOneWidget);
      expect(find.textContaining('Last updated'), findsOneWidget);
    });

    testWidgets('a cached copy is marked offline with its age', (tester) async {
      final observed = DateTime.now().toUtc().subtract(
        const Duration(hours: 2),
      );
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed(
              rows: _everyDay(),
              cachedAt: observed,
              freshness: _freshness(observedAt: observed.toIso8601String()),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('Offline'), findsOneWidget);
      expect(find.textContaining('2h ago'), findsOneWidget);
      expect(find.text('This copy may be out of date.'), findsOneWidget);
    });

    final blocked = <TimetableFeedStatus, String>{
      TimetableFeedStatus.noPublishedVersion: 'No timetable published yet',
      TimetableFeedStatus.unavailable: 'Timetable unavailable',
      TimetableFeedStatus.locked: 'Timetable locked',
      TimetableFeedStatus.expired: 'Expired - reconnect to refresh',
    };
    blocked.forEach((status, title) {
      testWidgets('$status shows "$title" and no schedule', (tester) async {
        await tester.pumpWidget(
          buildScreen(Future.value(TimetableFeed.blocked(status))),
        );
        await tester.pumpAndSettle();
        expect(find.text(title), findsOneWidget);
        expect(find.byType(TimetableSlotCard), findsNothing);
        expect(find.text('Retry'), findsOneWidget);
      });
    });

    testWidgets('a daylight-saving date is noted on its weekday only', (
      tester,
    ) async {
      // 2026-03-29 is a Sunday.
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed(
              rows: _everyDay(),
              freshness: _freshness(dstDates: const ['2026-03-29']),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sun'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Clocks change on'), findsOneWidget);
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Clocks change on'), findsNothing);
    });

    testWidgets('each slot is a 48dp target with a full spoken label', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        buildScreen(Future.value(TimetableFeed(rows: _everyDay()))),
      );
      await tester.pumpAndSettle();
      final card = find.byType(TimetableSlotCard).first;
      expect(tester.getSize(card).height, greaterThanOrEqualTo(48));
      expect(
        find.bySemanticsLabel('Mathematics, Room 4, 08:00 to 08:40'),
        findsWidgets,
      );
      semantics.dispose();
    });

    testWidgets('a slot without a room announces the neutral Room label (US-89.6)', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: TimetableSlotCard(
              slot: {
                'subject_name': 'Biology',
                'start_time': '09:00',
                'end_time': '09:40',
              },
            ),
          ),
        ),
      );
      expect(find.bySemanticsLabel('Biology, Room, 09:00 to 09:40'), findsOneWidget);
      semantics.dispose();
    });
  });
}
