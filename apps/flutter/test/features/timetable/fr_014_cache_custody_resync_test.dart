// FR-014 (BP-TIMETABLE-VIEW-001, BP-BLUEPRINT-0322-R01-AC-001): the cached
// projection carries its observation time, custody minutes and pointer
// version; it is served offline only inside its custody boundary; an
// authenticated revocation observation locks and purges it; an offline client
// never claims to have learned a remote revocation; a cursor gap purges the
// scope and performs one scoped full resync with no partial merge.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';

const _scope = 'user-1:org-1:teacher';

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

  Future<TimetableFeed> cached() =>
      readCachedTimetable(db.timetableDao, 'tenant-1', feedScope: _scope);

  group('FR-014 cache custody and resync', () {
    test(
      'stores custody minutes, pointer version and the view labels',
      () async {
        await sync(CurrentViewApi([currentViewBody(pointerVersion: 9)]));
        final copy = await cached();
        expect(copy.custodyBoundary, const Duration(minutes: 1440));
        expect(copy.pointerVersion, 9);
        expect(copy.freshness!.versionId, 'version-7');
        expect(copy.rows, hasLength(1));
      },
    );

    test('sends the cached pointer version as the pull cursor', () async {
      await sync(CurrentViewApi([currentViewBody(pointerVersion: 4)]));
      final api = CurrentViewApi([currentViewBody(pointerVersion: 5)]);
      await sync(api);
      expect(api.queries.first['since_pointer_version'], 4);
      expect(api.queries.first['cache_observed_at'], isA<String>());
    });

    test(
      'offline inside the boundary serves the copy with its observation',
      () async {
        await sync(CurrentViewApi([currentViewBody()]));
        final feed = await sync(CurrentViewApi([currentViewOffline()]));
        expect(feed.status, TimetableFeedStatus.current);
        expect(feed.isFromCache, isTrue);
        expect(feed.observedAt, isNotNull);
        expect(feed.rows, hasLength(1));
      },
    );

    test(
      'offline past the boundary is expired: no schedule, scope purged',
      () async {
        await sync(CurrentViewApi([currentViewBody(custodyMinutes: 60)]));
        final feed = await sync(
          CurrentViewApi([currentViewOffline()]),
          now: DateTime.now().toUtc().add(const Duration(hours: 2)),
        );
        expect(feed.status, TimetableFeedStatus.expired);
        expect(feed.rows, isEmpty);
        expect(feed.mayShowSchedule, isFalse);
        expect((await cached()).rows, isEmpty);
      },
    );

    test(
      'an offline read never reports a lock (no instant revocation claim)',
      () async {
        await sync(CurrentViewApi([currentViewBody()]));
        final feed = await sync(CurrentViewApi([currentViewOffline()]));
        expect(feed.status, isNot(TimetableFeedStatus.locked));
      },
    );

    test(
      'an authenticated revocation locks and purges a cached scope',
      () async {
        await sync(CurrentViewApi([currentViewBody()]));
        final feed = await sync(
          CurrentViewApi([
            currentViewError(403, 'TIMETABLE.CAPABILITY_DENIED'),
          ]),
        );
        expect(feed.status, TimetableFeedStatus.locked);
        expect(feed.rows, isEmpty);
        expect((await cached()).rows, isEmpty);
      },
    );

    test('a non-timetable 403 neither purges nor shows the schedule', () async {
      await sync(CurrentViewApi([currentViewBody()]));
      final feed = await sync(
        CurrentViewApi([currentViewError(403, 'AUTH.FORBIDDEN')]),
      );
      expect(feed.status, TimetableFeedStatus.unavailable);
      expect(feed.rows, isEmpty);
      expect((await cached()).rows, hasLength(1));
    });

    test('a cursor gap purges the scope and does one full resync', () async {
      await sync(
        CurrentViewApi([
          currentViewBody(
            pointerVersion: 2,
            slots: [currentSlot(1), currentSlot(2)],
          ),
        ]),
      );
      final api = CurrentViewApi([
        currentViewBody(pointerVersion: 9, resyncRequired: true),
        currentViewBody(pointerVersion: 9, slots: [currentSlot(3)]),
      ]);
      final feed = await sync(api);
      expect(api.queries, hasLength(2));
      expect(api.queries.first['since_pointer_version'], 2);
      expect(api.queries.last.containsKey('since_pointer_version'), isFalse);
      expect(feed.rows.map((r) => r['slot_no']), [3]);
      final copy = await cached();
      expect(copy.rows.map((r) => r['slot_no']), [3]);
      expect(copy.pointerVersion, 9);
    });

    test('a pointer jump of more than one is a gap even unflagged', () async {
      await sync(CurrentViewApi([currentViewBody(pointerVersion: 2)]));
      final api = CurrentViewApi([
        currentViewBody(pointerVersion: 5),
        currentViewBody(pointerVersion: 5),
      ]);
      await sync(api);
      expect(api.queries, hasLength(2));
    });

    test('a write is skipped once the signed-in account changed', () async {
      final feed = await syncCurrentTimetable(
        api: CurrentViewApi([currentViewBody()]),
        dao: db.timetableDao,
        tenantId: 'tenant-1',
        feedScope: _scope,
        scope: 'mine',
        now: DateTime.now().toUtc(),
        isCurrent: () => false,
      );
      expect(feed.rows, isEmpty);
      expect((await cached()).cachedAt, isNull);
    });
  });
}
