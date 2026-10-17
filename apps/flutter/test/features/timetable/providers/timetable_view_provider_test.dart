// Exercises the PRODUCTION timetableProvider role-branching over a fake
// backend, proving teachers get only their own schedule, administrative staff
// keep the entries feed, students read their own class section's schedule, and
// parents get a calm empty schedule instead of a 403.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../../helpers/map_api_client.dart';

class _FakeAuth extends AuthNotifier {
  _FakeAuth({this.roles = const [], this.userId, this.organizationId});
  final List<String> roles;
  final String? userId;
  final String? organizationId;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: roles,
        tenantId: 'tenant-1',
        organizationId: organizationId,
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: userId == null
            ? null
            : User(
                id: userId!,
                appMetadata: const {},
                userMetadata: const {},
                aud: 'authenticated',
                createdAt: '2026-01-01T00:00:00Z',
              ),
      );

  void replaceUser(String replacementUserId) {
    state = AuthState(
      status: AuthStatus.authenticated,
      roles: roles,
      tenantId: 'tenant-1',
      organizationId: state.organizationId,
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
      user: User(
        id: replacementUserId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );
  }

  void replaceOrganization(String replacementOrganizationId) {
    state = AuthState(
      status: AuthStatus.authenticated,
      roles: roles,
      tenantId: 'tenant-1',
      tenantTimezone: 'Africa/Nairobi',
      organizationId: replacementOrganizationId,
      user: state.user,
    );
  }
}

class _OfflineApi extends MapApiClient {
  _OfflineApi() : super(const {});

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
    );
  }
}

class _DelayedScheduleApi extends MapApiClient {
  _DelayedScheduleApi()
      : super({
          '/timetables/teacher/user-b/schedule': {
            'data': [
              {'id': 'b-slot', 'subject': 'Biology'},
            ],
          },
        });

  final aStarted = Completer<void>();
  final releaseA = Completer<void>();

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (path != '/timetables/teacher/user-a/schedule') {
      return super.get<T>(path, queryParameters: queryParameters);
    }
    requestedPaths.add(path);
    aStarted.complete();
    await releaseA.future;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        'data': [
          {'id': 'a-slot', 'subject': 'Algebra'},
        ],
      } as T,
    );
  }
}

Map<String, dynamic> _entriesPage(List<Map<String, dynamic>> rows) => {
      'success': true,
      'data': {
        'data': rows,
        'meta': {
          'total': rows.length,
          'limit': 100,
          'hasMore': false,
          'nextCursor': null,
        },
      },
      'meta': {'timestamp': '2026-08-21T00:00:00Z'},
    };

class _CursorEntriesApi extends MapApiClient {
  _CursorEntriesApi({
    required this.total,
    this.repeatCursor = false,
    this.changeTotal = false,
    this.forceHasMore = false,
  }) : super(const {});

  final int total;
  final bool repeatCursor;
  final bool changeTotal;
  final bool forceHasMore;

  final List<Map<String, dynamic>?> queries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    queries.add(queryParameters);
    final after = queryParameters?['after'] as String?;
    final offset = after == null ? 0 : int.parse(after.split('-').last);
    final end = (offset + 100).clamp(0, total);
    final rows = [
      for (var index = offset; index < end; index++)
        {'id': 'slot-$index', 'day_of_week': 'monday'},
    ];
    final hasMore = forceHasMore || end < total;
    final nextCursor = hasMore
        ? repeatCursor
            ? 'cursor-100'
            : 'cursor-$end'
        : null;
    final reportedTotal = changeTotal && after != null ? total - 1 : total;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        // Exact production wire shape: the global interceptor wraps the
        // controller's own paginated {data, meta} object.
        'success': true,
        'data': {
          'data': rows,
          'meta': {
            'total': reportedTotal,
            'limit': 100,
            'hasMore': hasMore,
            'nextCursor': nextCursor,
          },
        },
        'meta': {'timestamp': '2026-08-21T00:00:00Z'},
      } as T,
    );
  }
}

ProviderContainer _container(
  MapApiClient api, {
  List<String> roles = const [],
  String? userId,
  String? organizationId,
  AppDatabase? database,
}) {
  // The provider now caches to / falls back on the offline timetable DAO
  // (R46), so give it an in-memory database.
  final db = database ?? AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    // Riverpod retries FormatException by default, leaving these contract
    // failures loading until teardown masks them. This suite needs the actual
    // INV-TRUTH-004 failure to reach INV-VERIFY-014's full-run result.
    retry: _noRetry,
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(
        () => _FakeAuth(
          roles: roles,
          userId: userId,
          organizationId: organizationId,
        ),
      ),
      appDatabaseProvider.overrideWithValue(db),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

Duration? _noRetry(int retryCount, Object error) => null;

Future<void> _expectTimetableFormatFailure(ProviderContainer container) async {
  // A bare read retains neither auto-dispose provider. Keep the screen-shaped
  // subscription alive until the pager's terminal failure has been observed.
  final subscription = container.listen(
    timetableProvider,
    (_, __) {},
    fireImmediately: true,
  );
  try {
    await expectLater(
      container.read(timetableProvider.future),
      throwsFormatException,
    );
  } finally {
    subscription.close();
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('timetableProvider', () {
    test('teacher role reads only its server-derived schedule', () async {
      final api = MapApiClient({
        '/timetables/teacher/u1/schedule': {
          'data': [
            {'day_of_week': 'monday', 'start_time': '08:00'},
          ],
        },
      });
      final container = _container(api, roles: ['teacher'], userId: 'u1');

      final rows = await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/teacher/u1/schedule']);
      expect(rows.single['day_of_week'], 'monday');
    });

    test('class_teacher implication reads the teacher schedule', () async {
      final api = MapApiClient({
        '/timetables/teacher/u1/schedule': {
          'data': [
            {'day_of_week': 'monday', 'start_time': '08:00'},
          ],
        },
      });
      final container = _container(api, roles: ['class_teacher'], userId: 'u1');

      final rows = await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/teacher/u1/schedule']);
      expect(rows, hasLength(1));
    });

    test('administrator keeps the tenant entries feed', () async {
      final api = MapApiClient({
        '/timetables/entries': _entriesPage([
          {
            'id': 'entry-1',
            'day_of_week': 'monday',
            'start_time': '08:00',
          },
        ]),
      });
      final container = _container(api, roles: ['admin'], userId: 'admin-1');

      final rows = await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/entries']);
      expect(rows, hasLength(1));
    });

    test('[INV-TRUTH-004] administrator drains every timetable entry page',
        () async {
      final api = _CursorEntriesApi(total: 101);
      final container = _container(api, roles: ['admin'], userId: 'admin-1');

      final rows = await container.read(timetableProvider.future);

      expect(rows, hasLength(101));
      expect(api.queries.map((query) => query?['after']), [null, 'cursor-100']);
      expect(api.queries.every((query) => query?['limit'] == 100), isTrue);
    });

    test('[INV-TRUTH-004] exact-multiple total stops on authoritative hasMore',
        () async {
      final api = _CursorEntriesApi(total: 200);
      final container = _container(api, roles: ['admin'], userId: 'admin-1');

      final rows = await container.read(timetableProvider.future);

      expect(rows, hasLength(200));
      expect(api.queries, hasLength(2));
    });

    test('[INV-TRUTH-004] repeated continuation fails instead of looping',
        () async {
      final api = _CursorEntriesApi(total: 300, repeatCursor: true);
      final container = _container(
        api,
        roles: ['admin'],
        userId: 'admin-1',
      );

      await _expectTimetableFormatFailure(container);
      expect(api.queries, hasLength(2));
    });

    test('[INV-TRUTH-004] changing total fails instead of following forever',
        () async {
      final api = _CursorEntriesApi(total: 201, changeTotal: true);
      final container = _container(
        api,
        roles: ['admin'],
        userId: 'admin-1',
      );

      await _expectTimetableFormatFailure(container);
      expect(api.queries, hasLength(2));
    });

    test('[INV-TRUTH-006] oversized complete snapshot fails at page one',
        () async {
      final api = _CursorEntriesApi(total: 5001);
      final container = _container(api, roles: ['admin'], userId: 'admin-1');

      await _expectTimetableFormatFailure(container);
      expect(api.queries, hasLength(1));
    });

    test('[INV-TRUTH-004] continuation beyond total fails after one page',
        () async {
      final api = _CursorEntriesApi(total: 100, forceHasMore: true);
      final container = _container(
        api,
        roles: ['admin'],
        userId: 'admin-1',
      );

      await _expectTimetableFormatFailure(container);
      expect(api.queries, hasLength(1));
    });

    test('[INV-TRUTH-004] refuses an unpaged schedule at its server cap',
        () async {
      final api = MapApiClient({
        '/timetables/teacher/u1/schedule': {
          'data': [
            for (var index = 0; index < 100; index++)
              {'id': 'slot-$index', 'day_of_week': 'monday'},
          ],
        },
      });
      final container = _container(api, roles: ['teacher'], userId: 'u1');

      await expectLater(
        container.read(timetableProvider.future),
        throwsStateError,
      );
    });

    test('school_admin alias keeps the tenant entries feed', () async {
      final api = MapApiClient({
        '/timetables/entries': _entriesPage([
          {
            'id': 'entry-1',
            'day_of_week': 'monday',
            'start_time': '08:00',
          },
        ]),
      });
      final container = _container(
        api,
        roles: ['school_admin'],
        userId: 'admin-1',
      );

      await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/entries']);
    });

    test('teacher with an administrative role keeps the tenant entries feed',
        () async {
      final api = MapApiClient({
        '/timetables/entries': _entriesPage([
          {
            'id': 'entry-1',
            'day_of_week': 'monday',
            'start_time': '08:00',
          },
        ]),
      });
      final container = _container(
        api,
        roles: ['teacher', 'principal'],
        userId: 'principal-1',
      );

      await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/entries']);
    });

    test('student resolves class section then reads its schedule', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {
          'data': {'id': 'student-1'},
        },
        '/students/student-1/class-section': {
          'data': {'class_section_id': 'cs-1'},
        },
        '/timetables/class/cs-1/schedule': {
          'data': [
            {'day_of_week': 'tuesday', 'start_time': '09:00'},
          ],
        },
      });
      final container = _container(api, roles: ['student'], userId: 'stu-user');

      final rows = await container.read(timetableProvider.future);

      expect(api.requestedPaths, [
        '/students/by-profile/stu-user/id',
        '/students/student-1/class-section',
        '/timetables/class/cs-1/schedule',
      ]);
      expect(rows.single['day_of_week'], 'tuesday');
    });

    test('student with no enrollment yields empty', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {
          'data': {'id': 'student-1'},
        },
        '/students/student-1/class-section': {
          'data': {'class_section_id': null},
        },
      });
      final container = _container(api, roles: ['student'], userId: 'stu-user');

      expect(await container.read(timetableProvider.future), isEmpty);
    });

    test('parent gets a calm empty schedule (no staff feed, no 403)', () async {
      final api = MapApiClient(const {});
      final container = _container(api, roles: ['parent'], userId: 'par-user');

      expect(await container.read(timetableProvider.future), isEmpty);
      expect(api.requestedPaths, isEmpty);
    });

    test('offline fallback carries cache timestamp beside the rows', () async {
      final db = AppDatabase(NativeDatabase.memory());
      // Cache rows are keyed '<feedScope>::<serverId>' and read back through a
      // prefix filter, so the seed MUST use the same scope the provider will
      // derive — 'u1:no-organization:teacher' for a teacher. Seeding unscoped writes id
      // 'cached-1', which the scoped read skips, leaving the offline fallback
      // with nothing to serve and rethrowing the connectivity error instead.
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'cached-1', 'day_of_week': 'wednesday'},
        ],
        feedScope: 'u1:no-organization:teacher',
      );
      final api = _OfflineApi();
      final container = _container(
        api,
        roles: ['teacher'],
        userId: 'u1',
        database: db,
      );

      final feed = await container.read(timetableFeedProvider.future);

      expect(api.requestedPaths, ['/timetables/teacher/u1/schedule']);
      expect(feed.rows.single['id'], 'cached-1');
      expect(feed.cachedAt, isNotNull);
      expect(feed.isFromCache, isTrue);
    });

    test('an authoritative empty feed remains available offline', () async {
      final db = AppDatabase(NativeDatabase.memory());
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        const [],
        feedScope: 'u1:no-organization:teacher',
      );
      final container = _container(
        _OfflineApi(),
        roles: ['teacher'],
        userId: 'u1',
        database: db,
      );

      final feed = await container.read(timetableFeedProvider.future);

      expect(feed.rows, isEmpty);
      expect(feed.cachedAt, isNotNull);
      expect(feed.isFromCache, isTrue);
    });

    test('a student with no section clears only their prior cached feed',
        () async {
      final db = AppDatabase(NativeDatabase.memory());
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'stale-slot', 'subject': 'Old class'},
        ],
        feedScope: 'stu-user:no-organization:student',
      );
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'sibling-slot', 'subject': 'Sibling class'},
        ],
        feedScope: 'sibling:no-organization:student',
      );
      final before = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'stu-user:no-organization:student',
      );
      expect(before.rows, isNotEmpty);

      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {
          'data': {'id': 'student-1'},
        },
        '/students/student-1/class-section': {
          'data': {'class_section_id': null},
        },
      });
      final container = _container(
        api,
        roles: ['student'],
        userId: 'stu-user',
        database: db,
      );

      expect(await container.read(timetableProvider.future), isEmpty);
      final cleared = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'stu-user:no-organization:student',
      );
      final sibling = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'sibling:no-organization:student',
      );
      expect(cleared.rows, isEmpty);
      expect(cleared.cachedAt, isNotNull);
      expect(sibling.rows, isNotEmpty);
      expect(sibling.rows.single['id'], 'sibling-slot');
    });

    test('a superseded user request cannot write after account replacement',
        () async {
      final db = AppDatabase(NativeDatabase.memory());
      final api = _DelayedScheduleApi();
      final container = _container(
        api,
        roles: ['teacher'],
        userId: 'user-a',
        database: db,
      );
      final subscription = container.listen(
        timetableFeedProvider,
        (_, __) {},
        fireImmediately: true,
      );
      addTearDown(subscription.close);

      final staleRequest = container.read(timetableFeedProvider.future);
      await api.aStarted.future;
      (container.read(authProvider.notifier) as _FakeAuth)
          .replaceUser('user-b');

      final currentFeed = await container.read(timetableFeedProvider.future);
      expect(currentFeed.rows, isNotEmpty);
      expect(currentFeed.rows.single['id'], 'b-slot');

      api.releaseA.complete();
      final resolvedFeed = await staleRequest;
      expect(resolvedFeed.rows, isNotEmpty);
      expect(resolvedFeed.rows.single['id'], 'b-slot');

      final bCache = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'user-b:no-organization:teacher',
      );
      expect(bCache.rows, isNotEmpty);
      expect(bCache.rows.single['id'], 'b-slot');
      final aCache = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'user-a:no-organization:teacher',
      );
      expect(aCache.rows, isEmpty);
    });

    test('an observed same-tenant school transfer cannot reuse the old feed',
        () async {
      final db = AppDatabase(NativeDatabase.memory());
      await cacheTimetableRows(
        db.timetableDao,
        'tenant-1',
        [
          {'id': 'school-a-slot', 'subject': 'School A only'},
        ],
        feedScope: 'u1:school-a:teacher',
      );
      final api = _OfflineApi();
      final container = _container(
        api,
        roles: ['teacher'],
        userId: 'u1',
        database: db,
        organizationId: 'school-a',
      );

      expect(
        (await container.read(timetableFeedProvider.future)).rows.single['id'],
        'school-a-slot',
      );
      (container.read(authProvider.notifier) as _FakeAuth)
          .replaceOrganization('school-b');

      await expectLater(
        container.read(timetableFeedProvider.future),
        throwsA(isA<DioException>()),
      );
      final schoolB = await readCachedTimetable(
        db.timetableDao,
        'tenant-1',
        feedScope: 'u1:school-b:teacher',
      );
      expect(schoolB.rows, isEmpty);
    });
  });
}
