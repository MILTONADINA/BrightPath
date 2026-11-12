// US-89.7: once a publication is withdrawn or superseded, cached and offline
// views say so explicitly ("There is no current timetable", "This timetable
// was replaced"), a scheduled withdrawal shows its notice, and no draft or
// withdrawn copy is ever presented as the current timetable.

import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_slot_card.dart';
import 'package:brightpath/features/timetable/timetable_freshness.dart';
import 'package:brightpath/features/timetable/timetable_withdrawn_view.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';
import 'screens/timetable_screen_test_helpers.dart';

List<Map<String, dynamic>> _everyDay() => [
  for (var day = 1; day <= 7; day++)
    {
      'id': 'version-8:$day',
      'day_of_week': day,
      'start_time': '08:00',
      'end_time': '08:40',
      'subject_name': 'Chemistry',
    },
];

void main() {
  final effective = DateTime.utc(2026, 2, 3, 6);

  group('US-89.7 withdrawn and superseded views', () {
    testWidgets('a withdrawn view says there is no current timetable', (
      tester,
    ) async {
      final view = cachedViewAfterWithdrawal(
        now: effective.add(const Duration(days: 1)),
        effectiveAt: effective,
        notice: 'Timetable under review.',
      );
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed.blocked(
              TimetableFeedStatus.withdrawn,
              withdrawnView: view,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('There is no current timetable'), findsOneWidget);
      expect(
        find.textContaining('This timetable was withdrawn on'),
        findsOneWidget,
      );
      expect(find.textContaining('Timetable under review.'), findsOneWidget);
      expect(find.byType(TimetableSlotCard), findsNothing);
    });

    testWidgets('rows on a non-current feed are never rendered', (
      tester,
    ) async {
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed(
              rows: _everyDay(),
              status: TimetableFeedStatus.withdrawn,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byType(TimetableSlotCard), findsNothing);
      expect(find.text('Chemistry'), findsNothing);
    });

    testWidgets('a superseding version is shown with the replacement notice', (
      tester,
    ) async {
      final freshness = TimetableFreshness.fromView(
        currentViewBody(versionId: 'version-8', versionNo: 8)['data']
            as Map<String, dynamic>,
      );
      await tester.pumpWidget(
        buildScreen(
          Future.value(
            TimetableFeed(
              rows: _everyDay(),
              freshness: freshness,
              replacedVersionNo: 7,
              replacedOn: effective,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.textContaining('This timetable was replaced on'),
        findsOneWidget,
      );
      expect(find.text('Version 8 · Africa/Nairobi'), findsOneWidget);
      expect(find.byType(TimetableSlotCard), findsWidgets);
    });

    testWidgets('a scheduled withdrawal keeps the schedule with its notice', (
      tester,
    ) async {
      final soon = DateTime.now().toUtc().add(const Duration(days: 2));
      final freshness = TimetableFreshness.fromView(
        currentViewBody(
              withdrawalEffectiveAt: soon.toIso8601String(),
              withdrawalNotice: 'Use the new timetable from Monday.',
            )['data']
            as Map<String, dynamic>,
      );
      await tester.pumpWidget(
        buildScreen(
          Future.value(TimetableFeed(rows: _everyDay(), freshness: freshness)),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.textContaining('This timetable will be withdrawn on'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Use the new timetable from Monday.'),
        findsOneWidget,
      );
      expect(find.byType(TimetableSlotCard), findsWidgets);
    });
  });
}
