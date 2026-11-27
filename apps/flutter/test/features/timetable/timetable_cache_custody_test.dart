// FR-014 / BP-BLUEPRINT-0322-R01-AC-001: a cached timetable shows its
// observation time, stays inside its custody boundary, locks and purges on an
// authenticated observation of revocation, never claims offline revocation, and
// a cursor gap triggers a scoped full resync.
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/data/timetable_cache_enforcement.dart';
import 'package:brightpath/features/timetable/timetable_cache_custody.dart';

void main() {
  final observed = DateTime.utc(2026, 11, 10, 8);
  const boundary = Duration(hours: 24);

  group('timetable cache custody BP-BLUEPRINT-0322-R01-AC-001', () {
    test(
      'FR-014 inside the boundary the schedule shows with its observation time',
      () {
        final decision = decideTimetableCustody(
          now: observed.add(const Duration(hours: 5)),
          observedAt: observed,
          boundary: boundary,
        );
        expect(decision.mayShowSchedule, isTrue);
        expect(decision.mustPurge, isFalse);
        expect(decision.observedAt, observed);
        expect(decision.expiresAt, observed.add(boundary));
        expect(decision.errorCode, isNull);
      },
    );

    test('FR-014 past the boundary no schedule is shown and the code is TIMETABLE.CACHE_EXPIRED', () {
      final decision = decideTimetableCustody(
        now: observed.add(const Duration(hours: 25)),
        observedAt: observed,
        boundary: boundary,
      );
      expect(decision.state, TimetableCacheState.expired);
      expect(decision.mayShowSchedule, isFalse);
      expect(decision.mustPurge, isTrue);
      expect(decision.errorCode, 'TIMETABLE.CACHE_EXPIRED');
    });

    test('FR-014 a cache stored without a boundary makes no expiry claim', () {
      final decision = decideTimetableCustody(
        now: observed.add(const Duration(days: 90)),
        observedAt: observed,
      );
      expect(decision.mayShowSchedule, isTrue);
      expect(decision.expiresAt, isNull);
    });

    test('FR-014 an authenticated observation of revocation locks the cache even inside the boundary', () {
      final decision = decideTimetableCustody(
        now: observed.add(const Duration(hours: 1)),
        observedAt: observed,
        boundary: boundary,
        revocationObserved: true,
      );
      expect(decision.state, TimetableCacheState.locked);
      expect(decision.mayShowSchedule, isFalse);
      expect(decision.mustPurge, isTrue);
    });

    test('FR-014 only an authenticated server denial counts as observed revocation; offline never does', () {
      expect(
        isAuthenticatedRevocationObservation(
          authenticated: true,
          statusCode: 403,
          code: 'TIMETABLE.CAPABILITY_DENIED',
        ),
        isTrue,
      );
      expect(
        isAuthenticatedRevocationObservation(
          authenticated: true,
          statusCode: 404,
          code: 'TIMETABLE.NO_PUBLISHED_VERSION',
        ),
        isTrue,
      );
      // connectivity failure, timeout, unauthenticated or unrelated answers
      expect(
        isAuthenticatedRevocationObservation(authenticated: true),
        isFalse,
      );
      expect(
        isAuthenticatedRevocationObservation(
          authenticated: false,
          statusCode: 403,
          code: 'TIMETABLE.CAPABILITY_DENIED',
        ),
        isFalse,
      );
      expect(
        isAuthenticatedRevocationObservation(
          authenticated: true,
          statusCode: 500,
          code: 'TIMETABLE.CAPABILITY_DENIED',
        ),
        isFalse,
      );
      expect(
        isAuthenticatedRevocationObservation(
          authenticated: true,
          statusCode: 404,
          code: 'STUDENT.NOT_FOUND',
        ),
        isFalse,
      );
    });

    test(
      'FR-014 a cursor gap plans a scoped full resync, never a partial merge',
      () {
        expect(
          planTimetableResync(serverRequiresResync: true),
          TimetableResyncMode.scopedFullResync,
        );
        expect(
          planTimetableResync(
            serverRequiresResync: false,
            cachedPointerVersion: 2,
            serverPointerVersion: 6,
          ),
          TimetableResyncMode.scopedFullResync,
        );
        expect(
          planTimetableResync(
            serverRequiresResync: false,
            cachedPointerVersion: 5,
            serverPointerVersion: 6,
          ),
          TimetableResyncMode.none,
        );
        expect(
          planTimetableResync(serverRequiresResync: false),
          TimetableResyncMode.none,
        );
      },
    );
  });

  group('timetable cache custody enforcement on the Drift cache', () {
    late AppDatabase db;
    setUp(() => db = AppDatabase(NativeDatabase.memory()));
    tearDown(() async => db.close());

    Future<TimetableFeed> seeded({int? custodyMinutes}) async {
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 's1', 'subject': 'Math'},
        ],
        feedScope: 'user-1:org-1:teacher',
        custodyMinutes: custodyMinutes,
        pointerVersion: 4,
      );
      return readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'user-1:org-1:teacher',
      );
    }

    test(
      'FR-014 the custody boundary and pointer version survive the round trip',
      () async {
        final feed = await seeded(custodyMinutes: 1440);
        expect(feed.custodyBoundary, const Duration(minutes: 1440));
        expect(feed.pointerVersion, 4);
        expect(feed.rows, hasLength(1));
        expect(feed.custodyExpired, isFalse);
      },
    );

    test(
      'FR-014 an expired cache is purged and returns no rows, flagged expired',
      () async {
        final feed = await seeded(custodyMinutes: 60);
        final enforced = await enforceTimetableCustody(
          dao: db.timetableDao,
          tenantId: 'tenant-1',
          feedScope: 'user-1:org-1:teacher',
          feed: feed,
          now: DateTime.now().toUtc().add(const Duration(hours: 3)),
        );
        expect(enforced.custodyExpired, isTrue);
        expect(enforced.rows, isEmpty);
        final after = await readCachedTimetable(
          db.timetableDao,
          'tenant-1',
          feedScope: 'user-1:org-1:teacher',
        );
        expect(after.rows, isEmpty);
      },
    );

    test(
      'FR-014 within the boundary the cache is returned unchanged',
      () async {
        final feed = await seeded(custodyMinutes: 1440);
        final enforced = await enforceTimetableCustody(
          dao: db.timetableDao,
          tenantId: 'tenant-1',
          feedScope: 'user-1:org-1:teacher',
          feed: feed,
          now: DateTime.now().toUtc().add(const Duration(hours: 1)),
        );
        expect(enforced.rows, hasLength(1));
        expect(enforced.custodyExpired, isFalse);
      },
    );

    test(
      'FR-014 an observed revocation purges only the revoked account scope',
      () async {
        final feed = await seeded();
        await cacheTimetableRows(db.timetableDao, 'tenant-1', [
          {'id': 's2', 'subject': 'Other'},
        ], feedScope: 'user-2:org-1:teacher',);
        final enforced = await enforceTimetableCustody(
          dao: db.timetableDao,
          tenantId: 'tenant-1',
          feedScope: 'user-1:org-1:teacher',
          feed: feed,
          now: DateTime.now().toUtc(),
          revocationObserved: true,
        );
        expect(enforced.rows, isEmpty);
        expect(enforced.custodyExpired, isTrue);
        final mine = await readCachedTimetable(
          db.timetableDao,
          'tenant-1',
          feedScope: 'user-1:org-1:teacher',
        );
        final theirs = await readCachedTimetable(
          db.timetableDao,
          'tenant-1',
          feedScope: 'user-2:org-1:teacher',
        );
        expect(mine.rows, isEmpty);
        expect(theirs.rows, hasLength(1));
      },
    );

    test(
      'FR-014 a feed that was never cached is returned as is (nothing to lock)',
      () async {
        const empty = TimetableFeed(rows: <Map<String, dynamic>>[]);
        final enforced = await enforceTimetableCustody(
          dao: db.timetableDao,
          tenantId: 'tenant-1',
          feedScope: 'user-1:org-1:teacher',
          feed: empty,
          now: DateTime.now().toUtc(),
        );
        expect(identical(enforced, empty), isTrue);
      },
    );
  });
}
