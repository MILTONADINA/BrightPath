import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/grades/data/grades_cache.dart';
import 'package:brightpath/features/grades/providers/grades_view_provider.dart';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../../helpers/fake_secure_storage.dart';

class _StaffAuth extends AuthNotifier {
  final String userId;

  _StaffAuth([this.userId = 'user-1']);

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: userId,
          appMetadata: const {},
          userMetadata: const {},
          aud: 'authenticated',
          createdAt: '2026-07-26T00:00:00Z',
        ),
        roles: const ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _GradesApi extends ApiClient {
  _GradesApi({this.rows}) : super(storage: FakeSecureStorage());

  bool offline = false;
  final List<Map<String, dynamic>>? rows;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: {
        'data': {
          'data': rows ??
              [
                {
                  'id': 'grade-1',
                  'marks_obtained': '42.00',
                  'max_marks': 50,
                  'subjects': {'name': 'Mathematics'},
                },
              ],
        },
      } as T,
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('last successful grades feed is returned after connectivity loss',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _GradesApi();
    final container = ProviderContainer(
      retry: (_, __) => null,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        gradesDaoProvider.overrideWithValue(db.gradesDao),
        authProvider.overrideWith(_StaffAuth.new),
      ],
    );
    addTearDown(container.dispose);

    // gradesProvider is autoDispose, and a bare `read` registers no listener —
    // so after invalidate() the provider was torn down while still loading and
    // the test died with "disposed during loading state" instead of exercising
    // the cache. An open subscription keeps it alive across the invalidation.
    final sub = container.listen(gradesProvider, (_, __) {});
    addTearDown(sub.close);

    final online = await container.read(gradesProvider.future);
    expect(online.single['score'], 42);

    api.offline = true;
    container.invalidate(gradesProvider);
    final offline = await container.read(gradesProvider.future);

    // Removing either the success cache write or the offline catch makes this
    // throw rather than showing the student's last-synced results.
    expect(offline.single['id'], 'grade-1');
    expect(offline.single['subject_name'], 'Mathematics');
    expect(offline.single['score'], 42);
  });

  // Asserted at the CACHE layer, not through gradesProvider. The provider is
  // autoDispose, and driving two successive containers through it made the test
  // hang on a provider reaped mid-load — a harness artefact that told us nothing
  // about the invariant. The invariant itself is that a cached feed is readable
  // ONLY under the feedScope that wrote it, so that a second user on the same
  // device (same tenant) cannot read the first user's grades offline.
  test('a cached grade feed is unreadable under a different feedScope',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    await cacheGradeRows(db.gradesDao, 'tenant-1', 'user-a', [
      {'id': 'grade-1', 'subject_name': 'Mathematics', 'score': 42},
    ]);

    // User A gets their own feed back.
    final asUserA = await readCachedGrades(db.gradesDao, 'tenant-1', 'user-a');
    expect(asUserA, isNotNull);
    expect(asUserA!.rows.single['id'], 'grade-1');

    // User B on the same device and tenant reads NOTHING — null means "never
    // synced for you", which makes the provider surface the connectivity error
    // instead of another user's marks.
    final asUserB = await readCachedGrades(db.gradesDao, 'tenant-1', 'user-b');
    expect(asUserB, isNull);

    // And a different tenant is likewise isolated.
    final otherTenant =
        await readCachedGrades(db.gradesDao, 'tenant-2', 'user-a');
    expect(otherTenant, isNull);
  });

  test('provider scopes same-tenant feeds by the authenticated user', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _GradesApi();
    final userA = ProviderContainer(
      retry: (_, __) => null,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        gradesDaoProvider.overrideWithValue(db.gradesDao),
        authProvider.overrideWith(() => _StaffAuth('user-a')),
      ],
    );
    final userASubscription = userA.listen(gradesProvider, (_, __) {});
    await userA.read(gradesProvider.future);
    userASubscription.close();
    userA.dispose();

    api.offline = true;
    final userB = ProviderContainer(
      retry: (_, __) => null,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        gradesDaoProvider.overrideWithValue(db.gradesDao),
        authProvider.overrideWith(() => _StaffAuth('user-b')),
      ],
    );
    addTearDown(userB.dispose);
    final userBSubscription = userB.listen(gradesProvider, (_, __) {});
    addTearDown(userBSubscription.close);

    // The provider must derive a user-specific scope; otherwise user B sees
    // user A's marks after a direct account replacement in the same school.
    await expectLater(
      userB.read(gradesProvider.future),
      throwsA(isA<DioException>()),
    );
  });

  test('a successfully synced empty grade feed remains empty offline',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _GradesApi(rows: const []);
    final container = ProviderContainer(
      retry: (_, __) => null,
      overrides: [
        apiClientProvider.overrideWithValue(api),
        gradesDaoProvider.overrideWithValue(db.gradesDao),
        authProvider.overrideWith(_StaffAuth.new),
      ],
    );
    addTearDown(container.dispose);

    expect(await container.read(gradesProvider.future), isEmpty);
    api.offline = true;
    container.invalidate(gradesProvider);
    expect(await container.read(gradesProvider.future), isEmpty);
  });

  test('legacy cache that may contain fabricated 0/100 grades is rejected',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await db.gradesDao.replaceForScope('tenant-1', 'user-1:staff', [
      CachedGradesCompanion(
        id: const Value('user-1:staff:__feed_marker__'),
        data: const Value('{"_brightpath_grade_feed":true}'),
        tenantId: const Value('tenant-1'),
        feedScope: const Value('user-1:staff'),
      ),
      CachedGradesCompanion(
        id: const Value('user-1:staff:grade-1'),
        data: const Value(
          '{"id":"grade-1","score":0,"total_marks":100}',
        ),
        tenantId: const Value('tenant-1'),
        feedScope: const Value('user-1:staff'),
      ),
    ]);

    expect(
      await readCachedGrades(db.gradesDao, 'tenant-1', 'user-1:staff'),
      isNull,
    );
  });

  test('[INV-SEC-003 preservation] preceding-build empty feed stays readable',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await db.gradesDao.replaceForScope('tenant-1', 'user-1:staff', [
      CachedGradesCompanion(
        id: const Value('user-1:staff:__feed_marker__'),
        // Exact preceding writer marker: schema key did not exist yet.
        data: const Value('{"_brightpath_grade_feed":true}'),
        tenantId: const Value('tenant-1'),
        feedScope: const Value('user-1:staff'),
      ),
    ]);

    final cached =
        await readCachedGrades(db.gradesDao, 'tenant-1', 'user-1:staff');

    expect(cached, isNotNull);
    expect(cached!.rows, isEmpty);
  });

  test(
      '[INV-SEC-003 preservation] preceding-build rows with raw numeric '
      'authority stay readable', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await db.gradesDao.replaceForScope('tenant-1', 'user-1:staff', [
      CachedGradesCompanion(
        id: const Value('user-1:staff:__feed_marker__'),
        data: const Value('{"_brightpath_grade_feed":true}'),
        tenantId: const Value('tenant-1'),
        feedScope: const Value('user-1:staff'),
      ),
      CachedGradesCompanion(
        id: const Value('user-1:staff:grade-real-zero'),
        data: const Value(
          '{"id":"grade-real-zero","marks_obtained":"42.00",'
          '"max_marks":80,"score":0,"total_marks":100}',
        ),
        tenantId: const Value('tenant-1'),
        feedScope: const Value('user-1:staff'),
      ),
    ]);

    final cached =
        await readCachedGrades(db.gradesDao, 'tenant-1', 'user-1:staff');

    expect(cached, isNotNull);
    expect(cached!.rows.single['id'], 'grade-real-zero');
    expect(cached.rows.single['score'], 42);
    expect(cached.rows.single['total_marks'], 80);
  });
}
