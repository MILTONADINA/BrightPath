// R46: the timetable feed was network-only, so a mandated offline daily-
// reference screen showed 'Failed to load timetable' when disconnected despite a
// built tenant-scoped DAO. These cover the cache write/read helpers that wire it.

import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/offline_error.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';

void main() {
  late AppDatabase db;

  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  group('timetable cache round-trip', () {
    test('cacheTimetableRows then readCachedTimetable returns the rows',
        () async {
      final rows = [
        {'id': 's1', 'dayOfWeek': 'monday', 'subject': 'Math'},
        {'id': 's2', 'dayOfWeek': 'tuesday', 'subject': 'English'},
      ];
      await cacheTimetableRows(db.timetableDao, 'tenant-1', rows);

      final cached = await readCachedTimetable(db.timetableDao, 'tenant-1');
      expect(cached.rows, hasLength(2));
      expect(
        cached.rows.map((r) => r['subject']),
        containsAll(['Math', 'English']),
      );
      expect(cached.cachedAt, isNotNull);
      expect(cached.isFromCache, isTrue);
    });

    test('skips rows without an id and is tenant-scoped', () async {
      await cacheTimetableRows(db.timetableDao, 'tenant-1', [
        {'subject': 'NoId'}, // dropped — no id
        {'id': 's9', 'subject': 'Kept'},
      ]);
      expect(
        (await readCachedTimetable(db.timetableDao, 'tenant-1')).rows,
        hasLength(1),
      );
      // Another tenant sees none of tenant-1's cached slots.
      final otherTenant =
          await readCachedTimetable(db.timetableDao, 'tenant-2');
      expect(otherTenant.rows, isEmpty);
      expect(otherTenant.cachedAt, isNull);
    });

    test('re-caching the same id upserts (no duplicate)', () async {
      await cacheTimetableRows(db.timetableDao, 't', [
        {'id': 's1', 'subject': 'Old'},
      ]);
      await cacheTimetableRows(db.timetableDao, 't', [
        {'id': 's1', 'subject': 'New'},
      ]);
      final cached = await readCachedTimetable(db.timetableDao, 't');
      expect(cached.rows, hasLength(1));
      expect(cached.rows.single['subject'], 'New');
    });

    test('refreshing one user feed preserves a sibling feed in the tenant',
        () async {
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'b-slot', 'subject': 'Biology'},
        ],
        feedScope: 'user-b:student',
      );

      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'a-slot', 'subject': 'Algebra'},
        ],
        feedScope: 'user-a:teacher',
      );

      final bFeed = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'user-b:student',
      );
      expect(bFeed.rows, isNotEmpty);
      expect(bFeed.rows.single['subject'], 'Biology');
    });

    test('scoped replacement still evicts stale rows in its own feed',
        () async {
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'keep', 'subject': 'Math'},
          {'id': 'ghost', 'subject': 'Cancelled'},
        ],
        feedScope: 'user-a:teacher',
      );
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'keep', 'subject': 'Physics'},
        ],
        feedScope: 'user-a:teacher',
      );

      final aFeed = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'user-a:teacher',
      );
      expect(aFeed.rows, hasLength(1));
      expect(aFeed.rows.single['subject'], 'Physics');
    });

    test('reports the newest syncedAt for the tenant', () async {
      final older = DateTime.utc(2026, 7, 1, 8);
      final newer = DateTime.utc(2026, 7, 2, 9);
      await db.timetableDao.upsertFromApi([
        CachedTimetableSlotsCompanion.insert(
          id: 'old',
          data: '{"id":"old"}',
          tenantId: 'tenant-1',
          syncedAt: Value(older),
        ),
        CachedTimetableSlotsCompanion.insert(
          id: 'new',
          data: '{"id":"new"}',
          tenantId: 'tenant-1',
          syncedAt: Value(newer),
        ),
        CachedTimetableSlotsCompanion.insert(
          id: 'other',
          data: '{"id":"other"}',
          tenantId: 'tenant-2',
          syncedAt: Value(DateTime.utc(2026, 7, 3)),
        ),
      ]);

      final cached = await readCachedTimetable(db.timetableDao, 'tenant-1');

      expect(cached.cachedAt?.isAtSameMomentAs(newer), isTrue);
      expect(cached.rows, hasLength(2));
    });
  });

  group('isOfflineDioError', () {
    test('true for connectivity failures, false for a server error', () {
      expect(
        isOfflineDioError(
          DioException(
            requestOptions: RequestOptions(path: '/x'),
            type: DioExceptionType.connectionError,
          ),
        ),
        isTrue,
      );
      expect(
        isOfflineDioError(
          DioException(
            requestOptions: RequestOptions(path: '/x'),
            type: DioExceptionType.badResponse,
          ),
        ),
        isFalse,
      );
      expect(isOfflineDioError(Exception('other')), isFalse);
    });
  });
}
