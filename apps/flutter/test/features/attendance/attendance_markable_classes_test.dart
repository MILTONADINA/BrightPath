import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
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
  _ScopedClassApi({this.offline = false, this.schedule = _defaultSchedule})
      : super(storage: FakeSecureStorage());

  static const _defaultSchedule = <Map<String, dynamic>>[
    {
      'id': 'entry-1',
      'class_sections': {'id': 'section-1', 'class_id': 'class-taught'},
    },
  ];

  final bool offline;
  final List<Map<String, dynamic>> schedule;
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
      '/staff/by-user/teacher-1' => {
          'data': {'id': 'staff-1'},
        },
      '/timetables/teacher/teacher-1/schedule' => {'data': schedule},
      _ => throw StateError('unexpected path $path'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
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
    final api = _ScopedClassApi();

    final classes = await _container(db, api, roles: const ['admin'])
        .read(attendanceClassesProvider.future);

    expect(classes.map((c) => c.id), [
      'class-homeroom',
      'class-taught',
      'class-other',
    ]);
    expect(
      api.requestedPaths,
      ['/classes'],
      reason: 'admins bypass assertCanMarkClass, so no scope lookup is needed',
    );
  });

  test('an unresolvable scope hides nothing', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    // An empty schedule cannot be told apart from a school that has published
    // no timetable at all, so it must not remove a single class.
    final classes = await _container(
      db,
      _ScopedClassApi(schedule: const []),
    ).read(attendanceClassesProvider.future);

    expect(classes.map((c) => c.id), [
      'class-homeroom',
      'class-taught',
      'class-other',
    ]);
  });
}
