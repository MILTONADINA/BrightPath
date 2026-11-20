// test/features/timetable/providers/timetable_revocation_purge_test.dart
//
// FR-018 (BP-OFFLINE-PULL-001): a cached timetable displays its observation
// time, and an authenticated observation of assignment revocation (403) or
// expiry (401) locks and purges that feed scope. A connectivity failure keeps
// the cache. Other scopes on the device are untouched.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../../helpers/map_api_client.dart';

const _teacherScope = 'u1:no-organization:teacher';
const _otherScope = 'u2:no-organization:teacher';

class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: User(
          id: 'u1',
          appMetadata: const {},
          userMetadata: const {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

/// Answers the teacher schedule with an authenticated refusal or an offline
/// connection error, as the server or the network would.
class _ScheduleApi extends MapApiClient {
  _ScheduleApi(this.statusCode, {this.code}) : super(const {});

  /// null means the connection never got an answer.
  final int? statusCode;

  /// Registered error code of the answer (backend error envelope), if any.
  final String? code;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    final status = statusCode;
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: status == null
          ? DioExceptionType.connectionError
          : DioExceptionType.badResponse,
      response: status == null
          ? null
          : Response<dynamic>(
              requestOptions: RequestOptions(path: path),
              statusCode: status,
              data: code == null
                  ? null
                  : {
                      'success': false,
                      'data': null,
                      'error': {'code': code},
                    },
            ),
    );
  }
}

const _capabilityDenied = 'TIMETABLE.CAPABILITY_DENIED';

ProviderContainer _container(MapApiClient api, AppDatabase db) {
  final container = ProviderContainer(
    // Riverpod would retry the failing server read with backoff, which masks
    // the single terminal result these FR-018 cases assert.
    retry: (_, __) => null,
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(_FakeAuth.new),
      appDatabaseProvider.overrideWithValue(db),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

Future<void> _seed(AppDatabase db) async {
  await cacheTimetableRows(
    db.timetableDao,
    'tenant-1',
    [
      {'id': 'slot-1', 'subject': 'Biology'},
    ],
    feedScope: _teacherScope,
  );
  await cacheTimetableRows(
    db.timetableDao,
    'tenant-1',
    [
      {'id': 'other-slot', 'subject': 'Chemistry'},
    ],
    feedScope: _otherScope,
  );
}

/// Keeps the autoDispose feed alive for the read, as the screen does.
Future<TimetableFeed> _readFeed(ProviderContainer container) {
  final subscription = container.listen(
    timetableFeedProvider,
    (_, __) {},
    fireImmediately: true,
  );
  addTearDown(subscription.close);
  return container.read(timetableFeedProvider.future);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('FR-018 cached timetable lock and purge', () {
    test('FR-018 a cached feed exposes its observation time', () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _seed(db);

      final feed = await _readFeed(_container(_ScheduleApi(null), db));

      expect(feed.isFromCache, isTrue);
      expect(feed.cachedAt, isNotNull);
      expect(feed.rows.single['id'], 'slot-1');
    });

    test('FR-018 a 403 revocation purges this scope and leaves the others',
        () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _seed(db);

      final answered = await _readFeed(
        _container(_ScheduleApi(403, code: _capabilityDenied), db),
      );
      expect(answered.status, TimetableFeedStatus.locked);
      expect(answered.rows, isEmpty, reason: 'a locked feed shows no schedule');

      final revoked = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: _teacherScope,
      );
      expect(revoked.rows, isEmpty);
      expect(revoked.cachedAt, isNull, reason: 'purged scope shows no age');

      final other = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: _otherScope,
      );
      expect(other.rows.single['id'], 'other-slot');
    });

    test(
        'FR-014 an uncoded 401 is not an observation of revocation: it surfaces '
        'as an error and purges nothing', () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _seed(db);

      await expectLater(
        _readFeed(_container(_ScheduleApi(401), db)),
        throwsA(isA<DioException>()),
      );

      final after = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: _teacherScope,
      );
      expect(after.rows.single['id'], 'slot-1');
    });

    test('FR-018 a connectivity failure keeps the cache for offline reading',
        () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await _seed(db);

      final feed = await _readFeed(_container(_ScheduleApi(null), db));

      expect(feed.rows.single['id'], 'slot-1');
      final still = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: _teacherScope,
      );
      expect(still.rows.single['id'], 'slot-1');
    });
  });
}
