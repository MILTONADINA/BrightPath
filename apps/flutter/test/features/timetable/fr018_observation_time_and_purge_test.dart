// test/features/timetable/fr018_observation_time_and_purge_test.dart
//
// FR-018 (BP-OFFLINE-PULL-001), feature 57: a cached timetable (or any cached
// projection) MUST display its observation time and stay inside its
// independently accepted custody/expiry boundary; authenticated observation of
// assignment revocation or expiry MUST trigger the approved lock/purge, and an
// offline client is not claimed to learn remote revocation instantly.
//
// Asserted against the real timetable cache, the production
// timetableFeedProvider and the TimetableOfflineBanner. Written, not run
// (owner order 2026-11-10).

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:brightpath/features/timetable/screens/timetable_offline_banner.dart';
import 'package:brightpath/l10n/app_localizations.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/map_api_client.dart';

const _tenant = 'tenant-1';
const _scope = 'u1:no-organization:teacher';
final _en = lookupAppLocalizations(const Locale('en'));

class _TeacherAuth extends AuthNotifier {
  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: _tenant,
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

/// Answers the teacher schedule with [statusCode], or with no answer at all
/// (a connectivity failure) when it is null.
class _ScheduleApi extends MapApiClient {
  _ScheduleApi(this.statusCode, {this.code}) : super(const {});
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

AppDatabase _db() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

Future<TimetableFeed> _readFeed(MapApiClient api, AppDatabase db) {
  final container = ProviderContainer(
    retry: (_, __) => null,
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(_TeacherAuth.new),
      appDatabaseProvider.overrideWithValue(db),
    ],
  );
  addTearDown(container.dispose);
  final sub = container.listen(
    timetableFeedProvider,
    (_, __) {},
    fireImmediately: true,
  );
  addTearDown(sub.close);
  return container.read(timetableFeedProvider.future);
}

Future<void> _seed(AppDatabase db) => cacheTimetableRows(
      db.timetableDao,
      _tenant,
      [
        {'id': 'slot-1', 'subject': 'Biology'},
      ],
      feedScope: _scope,
    );

Widget _host(Widget child) => MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(body: child),
    );

DioException _answer(int? status) => DioException(
      requestOptions: RequestOptions(path: '/timetables'),
      type: status == null
          ? DioExceptionType.connectionError
          : DioExceptionType.badResponse,
      response: status == null
          ? null
          : Response<dynamic>(
              requestOptions: RequestOptions(path: '/timetables'),
              statusCode: status,
            ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('FR-018 a cached timetable displays its observation time', () {
    test(
        'FR-018 the observation time is the instant the server answer was committed locally',
        () async {
      final db = _db();
      final before = DateTime.now().toUtc();
      await _seed(db);
      final after = DateTime.now().toUtc();

      final feed = await readCachedTimetable(
        db.timetableDao,
        _tenant,
        feedScope: _scope,
      );
      expect(feed.isFromCache, isTrue);
      // Drift may store the instant at whole-second precision.
      expect(
        feed.cachedAt!.isBefore(before.subtract(const Duration(seconds: 1))),
        isFalse,
      );
      expect(feed.cachedAt!.isAfter(after), isFalse);
    });

    test(
        'FR-018 an authoritative empty answer still carries its observation time',
        () async {
      final db = _db();
      await cacheTimetableRows(db.timetableDao, _tenant, const [],
          feedScope: _scope);

      final feed = await readCachedTimetable(
        db.timetableDao,
        _tenant,
        feedScope: _scope,
      );
      expect(feed.rows, isEmpty);
      expect(feed.cachedAt, isNotNull,
          reason: '"synced and empty" is not "never synced"');
    });

    testWidgets('FR-018 a cached feed renders "Offline — last synced <age>"',
        (tester) async {
      final cachedAt =
          DateTime.now().toUtc().subtract(const Duration(hours: 3, minutes: 5));
      await tester.pumpWidget(_host(buildTimetableOfflineStatus(
        TimetableFeed.cached(const [], cachedAt),
      )));

      expect(find.byType(TimetableOfflineBanner), findsOneWidget);
      expect(find.text(_en.offlineLastSynced(_en.hoursAgo(3))), findsOneWidget);
    });

    testWidgets('FR-018 a live feed shows no cache label', (tester) async {
      await tester.pumpWidget(
        _host(buildTimetableOfflineStatus(const TimetableFeed.live([]))),
      );
      expect(find.byType(TimetableOfflineBanner), findsNothing);
    });

    test('FR-018 the age label never hides a days-old observation', () {
      final now = DateTime.utc(2026, 11, 12, 12);
      expect(formatTimetableCacheAge(now, now: now), 'just now');
      expect(
        formatTimetableCacheAge(now.subtract(const Duration(minutes: 9)),
            now: now),
        '9m ago',
      );
      expect(
        formatTimetableCacheAge(now.subtract(const Duration(hours: 5)),
            now: now),
        '5h ago',
      );
      expect(
        formatTimetableCacheAge(now.subtract(const Duration(days: 4)),
            now: now),
        '4d ago',
      );
    });
  });

  group('FR-018 authenticated revocation or expiry locks and purges', () {
    // The revocation classification (which authenticated answers purge) is
    // owned by the timetable feature: timetable_current_denial.dart
    // (timetableFeedAfterFailure / isAuthenticatedRevocationObservation).

    test('FR-018 the purge removes the scope rows and its observation marker',
        () async {
      final db = _db();
      await _seed(db);

      await purgeTimetableFeedScope(db.timetableDao, _tenant, _scope);

      final after = await readCachedTimetable(
        db.timetableDao,
        _tenant,
        feedScope: _scope,
      );
      expect(after.rows, isEmpty);
      expect(after.cachedAt, isNull);
    });

    test(
        'FR-018 after a 403 purge the next offline load is locked: nothing is served from cache',
        () async {
      final db = _db();
      await _seed(db);

      final answered = await _readFeed(
        _ScheduleApi(403, code: 'TIMETABLE.CAPABILITY_DENIED'),
        db,
      );
      expect(answered.status, TimetableFeedStatus.locked);
      await expectLater(
        _readFeed(_ScheduleApi(null), db),
        throwsA(isA<DioException>()),
        reason: 'a revoked schedule is never shown again offline',
      );
    });

    test(
        'FR-014 an uncoded 401 is not an observation of revocation: it surfaces '
        'as an error and the cache is still served offline, labelled as cached',
        () async {
      final db = _db();
      await _seed(db);

      await expectLater(
        _readFeed(_ScheduleApi(401), db),
        throwsA(isA<DioException>()),
      );
      final offline = await _readFeed(_ScheduleApi(null), db);
      expect(offline.isFromCache, isTrue);
      expect(offline.rows.single['id'], 'slot-1');
    });
  });

  group('FR-018 an offline client is not claimed to learn revocation instantly',
      () {
    test(
        'FR-018 offline, the cached schedule is served labelled as cached, never as live',
        () async {
      final db = _db();
      await _seed(db);

      final feed = await _readFeed(_ScheduleApi(null), db);

      expect(feed.rows.single['id'], 'slot-1');
      expect(feed.isFromCache, isTrue);
      expect(feed.cachedAt, isNotNull);
    });
  });
}
