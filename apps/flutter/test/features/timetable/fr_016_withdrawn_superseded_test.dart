// FR-016 (BP-TIMETABLE-WITHDRAW-001): withdraw or supersede takes effect at an
// explicit effective time with notice; cached or offline views become
// explicitly stale or unavailable by policy and never present a draft as
// current.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_loader.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:brightpath/features/timetable/timetable_withdrawn_view.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';

const _scope = 'user-1:org-1:student';

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  Future<TimetableFeed> sync(CurrentViewApi api, {DateTime? now}) =>
      syncCurrentTimetable(
        api: api,
        dao: db.timetableDao,
        tenantId: 'tenant-1',
        feedScope: _scope,
        scope: 'mine',
        now: now ?? DateTime.now().toUtc(),
        isCurrent: () => true,
      );

  final soon = DateTime.now().toUtc().add(const Duration(hours: 1));

  group('FR-016 withdrawn and superseded views', () {
    test('a superseding version replaces the copy and says so', () async {
      await sync(CurrentViewApi([currentViewBody()]));
      final feed = await sync(
        CurrentViewApi([
          currentViewBody(
            versionId: 'version-8',
            versionNo: 8,
            pointerVersion: 5,
            publishedAt: '2026-11-10T06:00:00.000Z',
            slots: [currentSlot(9)],
          ),
        ]),
      );
      expect(feed.status, TimetableFeedStatus.current);
      expect(feed.freshness!.versionId, 'version-8');
      expect(feed.replacedVersionNo, 7);
      expect(feed.replacedOn, DateTime.parse('2026-11-10T06:00:00.000Z'));
      expect(feed.rows.single['id'], 'version-8:9');
    });

    test('a scheduled withdrawal keeps the schedule with its notice', () async {
      final feed = await sync(
        CurrentViewApi([
          currentViewBody(
            withdrawalEffectiveAt: soon.toIso8601String(),
            withdrawalNotice: 'Term ends early.',
          ),
        ]),
      );
      expect(feed.mayShowSchedule, isTrue);
      expect(feed.withdrawnView!.state, TimetableWithdrawnState.noticeGiven);
      expect(feed.withdrawnView!.notice, 'Term ends early.');
    });

    test(
      'offline after the effective time the copy is unavailable and purged',
      () async {
        await sync(
          CurrentViewApi([
            currentViewBody(withdrawalEffectiveAt: soon.toIso8601String()),
          ]),
        );
        final feed = await sync(
          CurrentViewApi([currentViewOffline()]),
          now: soon.add(const Duration(minutes: 1)),
        );
        expect(feed.status, TimetableFeedStatus.withdrawn);
        expect(feed.rows, isEmpty);
        expect(feed.withdrawnView!.mayShowSchedule, isFalse);
        final copy = await readCachedTimetable(
          db.timetableDao,
          'tenant-1',
          feedScope: _scope,
        );
        expect(copy.rows, isEmpty);
      },
    );

    test(
      'online after a known withdrawal the view is "no current timetable"',
      () async {
        await sync(
          CurrentViewApi([
            currentViewBody(withdrawalEffectiveAt: soon.toIso8601String()),
          ]),
        );
        final feed = await sync(
          CurrentViewApi([
            currentViewError(404, 'TIMETABLE.NO_PUBLISHED_VERSION'),
          ]),
          now: soon.add(const Duration(minutes: 1)),
        );
        expect(feed.status, TimetableFeedStatus.withdrawn);
        expect(feed.rows, isEmpty);
      },
    );

    test('a draft, validated or withdrawn version is never accepted', () {
      for (final state in ['draft', 'validated', 'withdrawn', 'superseded']) {
        expect(
          () => unwrapTimetableView(currentViewBody(state: state)),
          throwsA(isA<FormatException>()),
          reason: state,
        );
      }
    });

    test('a draft answer fails the load and caches nothing', () async {
      await expectLater(
        sync(CurrentViewApi([currentViewBody(state: 'draft')])),
        throwsA(isA<FormatException>()),
      );
      final copy = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: _scope,
      );
      expect(copy.cachedAt, isNull);
    });
  });
}
