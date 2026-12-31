import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/attendance_class_scope.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// The tenant has three classes. Only two of them are this teacher's:
/// `class-homeroom` (she is its class teacher) and `class-taught` (her own
/// timetable schedules her into one of its sections). `class-other` belongs to
/// a colleague — `assertCanMarkClass` refuses every bulk mark she sends for it.
const _tenantClasses = <Map<String, dynamic>>[
  {
    'id': 'class-homeroom',
    'name': 'Grade 5A',
    'class_teacher_id': 'staff-1',
    'capacity': 30,
  },
  {'id': 'class-taught', 'name': 'Grade 6B', 'capacity': 28},
  {
    'id': 'class-other',
    'name': 'Grade 7C',
    'class_teacher_id': 'staff-9',
    'capacity': 45,
  },
];

class _ScopedClassApi extends ApiClient {
  _ScopedClassApi({
    this.offline = false,
    this.markableIds = const ['class-homeroom', 'class-taught'],
    this.malformedAuthorityFeed = false,
  }) : super(storage: FakeSecureStorage());

  final bool offline;
  final List<String> markableIds;
  final bool malformedAuthorityFeed;
  final requestedPaths = <String>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    final data = switch (path) {
      '/classes' => {
          'data': _tenantClasses,
          'meta': {'hasMore': false},
        },
      // The wire is the interceptor envelope around one LIVE_KEYSET page.
      '/attendance/markable-classes' => {
          'success': true,
          'data': {
            'pagination': 'LIVE_KEYSET',
            'data': [
              for (final id in markableIds) {'id': id},
            ],
            if (!malformedAuthorityFeed)
              'meta': {'hasMore': false, 'nextCursor': null},
          },
        },
      _ => throw StateError('unexpected path $path'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }
}

/// Two keyset pages of the authority feed.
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
      data: <String, dynamic>{
        'success': true,
        'data': <String, dynamic>{
          'pagination': 'LIVE_KEYSET',
          'data': [
            {'id': first ? 'class-1' : 'class-2'},
          ],
          'meta': {
            'hasMore': first,
            'nextCursor': first ? secondCursor : null,
          },
        },
      } as T,
    );
  }
}

ProviderContainer _container(
  AppDatabase db,
  ApiClient api, {
  List<String> roles = const ['teacher'],
}) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      classesDaoProvider.overrideWithValue(db.classesDao),
      authProvider.overrideWith(
        () => FakeAuthNotifier(fakeRoles: roles, fakeUserId: 'teacher-1'),
      ),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('picker offers only the classes the mark endpoint would accept',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    final classes = await _container(db, _ScopedClassApi())
        .read(attendanceClassesProvider.future);

    expect(
      classes.map((c) => c.id),
      ['class-homeroom', 'class-taught'],
      reason: 'a colleague\'s class is refused by assertCanMarkClass, so '
          'offering it can only produce a 403 or a dead-lettered register',
    );
  });

  test('the offline snapshot keeps the same scope', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    await _container(db, _ScopedClassApi())
        .read(attendanceClassesProvider.future);
    // Same device, connectivity now gone: this is the trigger — marks taken
    // offline for a class she may not mark are queued and then dead-lettered.
    final offline = await _container(db, _ScopedClassApi(offline: true))
        .read(attendanceClassesProvider.future);

    expect(offline.map((c) => c.id), ['class-homeroom', 'class-taught']);
  });

  test('a privileged role still sees every class', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _ScopedClassApi(
      markableIds: const [
        'class-homeroom',
        'class-taught',
        'class-other',
      ],
    );

    final classes = await _container(db, api, roles: const ['admin'])
        .read(attendanceClassesProvider.future);

    expect(classes.map((c) => c.id), [
      'class-homeroom',
      'class-taught',
      'class-other',
    ]);
    expect(
      api.requestedPaths,
      ['/classes', '/attendance/markable-classes'],
      reason:
          'the backend feed is the only attendance authority for every role',
    );
  });

  test('backend assignment authority does not depend on a published timetable',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    final api = _ScopedClassApi();
    final classes =
        await _container(db, api).read(attendanceClassesProvider.future);

    expect(classes.map((c) => c.id), ['class-homeroom', 'class-taught']);
    expect(
      api.requestedPaths,
      ['/classes', '/attendance/markable-classes'],
    );
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-047: follows the cursor and sends no page number',
      () async {
    final api = _TwoPageFeed(secondCursor: 'c1.next');

    final ids = await markableAttendanceClassIds(api);

    expect(ids, {'class-1', 'class-2'});
    expect(api.queries, [
      {'limit': 100},
      {'limit': 100, 'cursor': 'c1.next'},
    ]);
  });

  test(
      'BP-ATTENDANCE-COMMIT-001 FR-047: more pages without a cursor grants nothing',
      () async {
    expect(
      await markableAttendanceClassIds(_TwoPageFeed(secondCursor: null)),
      isNull,
    );
  });

  test('an unavailable authority feed never opens the tenant class list',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    final classes = await _container(
      db,
      _ScopedClassApi(malformedAuthorityFeed: true),
    ).read(attendanceClassesProvider.future);

    expect(classes, isEmpty);
  });
}
