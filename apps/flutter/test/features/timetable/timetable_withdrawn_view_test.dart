// Coverage-map anchor (PRODUCT-D4-BPB-TERTIARY-TIMETABLE, US-89.7):
// timetable withdrawn view BP-TIMETABLE-WITHDRAW-AC-001.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:brightpath/features/timetable/timetable_withdrawn_view.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  Future<TimetableFeed> sync(CurrentViewApi api, DateTime now) =>
      syncCurrentTimetable(
        api: api,
        dao: db.timetableDao,
        tenantId: 'tenant-1',
        feedScope: 'user-1:org-1:student',
        scope: 'mine',
        now: now,
        isCurrent: () => true,
      );

  group('timetable withdrawn view', () {
    test(
      'BP-TIMETABLE-WITHDRAW-AC-001 marks cached and offline views stale or '
      'unavailable and never presents a draft as current',
      () async {
        final now = DateTime.now().toUtc();
        final effective = now.add(const Duration(hours: 1));

        // Before the effective time: the schedule shows with its notice.
        final before = cachedViewAfterWithdrawal(
          now: now,
          effectiveAt: effective,
          notice: 'Replaced next week.',
        );
        expect(before.state, TimetableWithdrawnState.noticeGiven);
        expect(before.mayShowSchedule, isTrue);

        // After it, by the default policy: unavailable, nothing shown.
        final after = cachedViewAfterWithdrawal(
          now: effective.add(const Duration(minutes: 1)),
          effectiveAt: effective,
        );
        expect(after.state, TimetableWithdrawnState.unavailable);
        expect(after.mayShowSchedule, isFalse);

        // The explicit stale policy keeps the copy but labels it stale.
        final stale = cachedViewAfterWithdrawal(
          now: effective.add(const Duration(minutes: 1)),
          effectiveAt: effective,
          unavailableAfterEffective: false,
        );
        expect(stale.state, TimetableWithdrawnState.stale);

        // End to end: an offline copy past its withdrawal shows nothing.
        await sync(
          CurrentViewApi([
            currentViewBody(withdrawalEffectiveAt: effective.toIso8601String()),
          ]),
          now,
        );
        final offline = await sync(
          CurrentViewApi([currentViewOffline()]),
          effective.add(const Duration(minutes: 1)),
        );
        expect(offline.status, TimetableFeedStatus.withdrawn);
        expect(offline.rows, isEmpty);

        // No path offers a draft as current.
        for (final view in [before, after, stale]) {
          expect(view.presentsDraftAsCurrent, isFalse);
        }
        await expectLater(
          sync(CurrentViewApi([currentViewBody(state: 'draft')]), now),
          throwsA(isA<FormatException>()),
        );
      },
    );
  });
}
