import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/attendance_class_scope.dart';
import 'package:brightpath/core/offline/class_cache.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// The names the backend answers. Which ids it offers is its own decision
/// (feature 31 FR-039): the app only shows them.
const _names = <String, Map<String, dynamic>>{
  'class-homeroom': {'name': 'Grade 5A', 'code': 'G5A', 'capacity': 30},
  'class-taught': {'name': 'Grade 6B', 'code': null, 'capacity': null},
  'class-other': {'name': 'Grade 7C', 'code': 'G7C', 'capacity': 45},
};

DioException _fault(String path, {int? status}) => DioException(
      requestOptions: RequestOptions(path: path),
      type: status == null
          ? DioExceptionType.connectionError
          : DioExceptionType.badResponse,
      response: status == null
          ? null
          : Response<void>(
              requestOptions: RequestOptions(path: path),
              statusCode: status,
            ),
    );

/// The wire is the interceptor envelope around one LIVE_KEYSET page.
Map<String, dynamic> _page(
  List<String> ids, {
  bool hasMore = false,
  String? nextCursor,
}) =>
    {
      'success': true,
      'data': <String, dynamic>{
        'pagination': 'LIVE_KEYSET',
        'data': [
          for (final id in ids)
            <String, dynamic>{
              'id': id,
              ..._names[id] ?? {'name': id},
            },
        ],
        'meta': {'hasMore': hasMore, 'nextCursor': nextCursor},
      },
    };

class _ScopedClassApi extends ApiClient {
  _ScopedClassApi({
    this.offline = false,
    this.markableIds = const ['class-homeroom', 'class-taught'],
    this.malformedAuthorityFeed = false,
    this.refusal,
  }) : super(storage: FakeSecureStorage());

  final bool offline;
  final List<String> markableIds;
  final bool malformedAuthorityFeed;
  final int? refusal;
  final requestedPaths = <String>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    if (offline) throw _fault(path);
    // GET /classes is gated on a role label: a teacher who holds only stored
    // grants is refused it.
    if (path != '/attendance/markable-classes') {
      throw _fault(path, status: 403);
    }
    if (refusal != null) throw _fault(path, status: refusal);
    final body = _page(markableIds);
    if (malformedAuthorityFeed) {
      (body['data'] as Map<String, dynamic>).remove('meta');
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

/// Two keyset pages of the list.
class _TwoPageFeed extends ApiClient {
  _TwoPageFeed({required this.secondCursor})
      : super(storage: FakeSecureStorage());

  final String? secondCursor;
  final queries = <Map<String, dynamic>?>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    queries.add(queryParameters);
    final first = queries.length == 1;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: _page(
        [first ? 'class-1' : 'class-2'],
        hasMore: first,
        nextCursor: first ? secondCursor : null,
      ) as T,
    );
  }
}

ProviderContainer _container(
  AppDatabase db,
  ApiClient api, {
  List<String> roles = const [],
}) {
  final container = ProviderContainer(
    // A failed read is asserted as it is, not after automatic retries.
    retry: (_, __) => null,
    overrides: [
      apiClientProvider.overrideWithValue(api),
      classesDaoProvider.overrideWithValue(db.classesDao),
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeRoles: roles, fakeUserId: 'teacher-1'),
      ),
    ],
  );
  // The screen watches the list; without a listener it is disposed mid-read.
  container.listen(attendanceClassesProvider, (_, __) {});
  addTearDown(container.dispose);
  return container;
}

AppDatabase _database() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-040: a teacher with no role label gets name, '
      'code and capacity from the stored-grant list alone', () async {
    final api = _ScopedClassApi();

    final classes = await _container(_database(), api)
        .read(attendanceClassesProvider.future);

    expect(
      classes.map((c) => (c.id, c.name, c.subject, c.students)),
      [
        ('class-homeroom', 'Grade 5A', 'G5A', 30),
        ('class-taught', 'Grade 6B', '', 0),
      ],
    );
    expect(api.requestedPaths, ['/attendance/markable-classes']);
  });

  test('the offline snapshot keeps the same scope', () async {
    final db = _database();
    await _container(db, _ScopedClassApi())
        .read(attendanceClassesProvider.future);

    final offline = await _container(db, _ScopedClassApi(offline: true))
        .read(attendanceClassesProvider.future);

    expect(offline.map((c) => c.id), ['class-homeroom', 'class-taught']);
    expect(offline.map((c) => c.name), ['Grade 5A', 'Grade 6B']);
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-040: keeps its saved copy apart from the '
      'grade class list', () async {
    final db = _database();
    await cacheClassRows(
      db.classesDao,
      'tenant-1',
      const [
        {'id': 'class-grades-only', 'name': 'Form 4'},
      ],
      userId: 'teacher-1',
    );

    await _container(db, _ScopedClassApi())
        .read(attendanceClassesProvider.future);

    expect(
      (await readCachedClasses(db.classesDao, 'tenant-1', userId: 'teacher-1'))
          .map((row) => row['id']),
      ['class-grades-only'],
    );
    final offline = await _container(db, _ScopedClassApi(offline: true))
        .read(attendanceClassesProvider.future);
    expect(offline.map((c) => c.id), ['class-homeroom', 'class-taught']);
  });

  test('a role label changes nothing: the list decides', () async {
    final api = _ScopedClassApi(
      markableIds: const ['class-homeroom', 'class-taught', 'class-other'],
    );

    final classes = await _container(_database(), api, roles: const ['admin'])
        .read(attendanceClassesProvider.future);

    expect(
      classes.map((c) => c.id),
      ['class-homeroom', 'class-taught', 'class-other'],
    );
    expect(api.requestedPaths, ['/attendance/markable-classes']);
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-039: follows the cursor and sends no page '
      'number', () async {
    final api = _TwoPageFeed(secondCursor: 'c1.next');

    final rows = await readMarkableClasses(api);

    expect(rows?.map((row) => row['id']), ['class-1', 'class-2']);
    expect(api.queries, [
      {'limit': 100},
      {'limit': 100, 'cursor': 'c1.next'},
    ]);
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-039: more pages without a cursor grants '
      'nothing', () async {
    expect(
      await readMarkableClasses(_TwoPageFeed(secondCursor: null)),
      isNull,
    );
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-040: a malformed answer shows no class, '
      'online or offline after it', () async {
    final db = _database();
    await _container(db, _ScopedClassApi())
        .read(attendanceClassesProvider.future);

    final classes = await _container(
      db,
      _ScopedClassApi(malformedAuthorityFeed: true),
    ).read(attendanceClassesProvider.future);

    expect(classes, isEmpty);
    await expectLater(
      _container(db, _ScopedClassApi(offline: true))
          .read(attendanceClassesProvider.future),
      throwsA(isA<DioException>()),
    );
  });

  test('a refused list is an error, never an empty class list', () async {
    await expectLater(
      _container(_database(), _ScopedClassApi(refusal: 403))
          .read(attendanceClassesProvider.future),
      throwsA(isA<DioException>()),
    );
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-040: the attendance class list is admitted '
      'on the capability its list requires', () {
    final rule = nativeCapabilityRules
        .singleWhere((rule) => rule.routePrefix == '/attendance');

    expect(rule.operationId, 'BP-ATTENDANCE-COMMIT-001');
    expect(
      rule.firstBackendBindings,
      ['GET /api/v1/attendance/markable-classes'],
    );
  });
}
