import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_secure_storage.dart';

class _TeacherAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'teacher-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-24T00:00:00Z',
        ),
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _AdminAuth extends _TeacherAuth {
  @override
  AuthState build() => super.build().copyWith(roles: const ['admin']);
}

class _ClassApi extends ApiClient {
  _ClassApi({required this.offline}) : super(storage: FakeSecureStorage());

  final bool offline;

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
    final data = path == '/attendance/markable-classes'
        ? <String, dynamic>{
            'success': true,
            'data': <String, dynamic>{
              'pagination': 'LIVE_KEYSET',
              'data': [
                {'id': 'class-1'},
              ],
              'meta': {'hasMore': false, 'nextCursor': null},
            },
          }
        : <String, dynamic>{
            'data': [
              {
                'id': 'class-1',
                'name': 'Grade 5',
                'code': 'G5',
                'capacity': 31,
              },
            ],
            'meta': {'hasMore': false},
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
  bool admin = false,
  required bool online,
}) {
  final container = ProviderContainer(
    overrides: [
      // Connectivity is stated by the test, never read from the platform plugin
      // (which does not exist in a unit test and failed the suite under load).
      isOnlineProvider.overrideWithValue(online),
      apiClientProvider.overrideWithValue(api),
      appDatabaseProvider.overrideWithValue(db),
      classesDaoProvider.overrideWithValue(db.classesDao),
      authProvider.overrideWith(admin ? _AdminAuth.new : _TeacherAuth.new),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('attendance authority never opens the grade-entry class list offline',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    final online = _container(
      db,
      _ClassApi(offline: false),
      admin: true,
      online: true,
    );
    final attendance = await online.read(attendanceClassesProvider.future);
    expect(attendance.single.name, 'Grade 5');

    final offline = _container(db, _ClassApi(offline: true), online: false);
    final grades = await offline.read(gradeClassesProvider.future);

    // Grade writes require an exact assessment/subject/section authorization
    // tuple. A class being attendance-markable proves none of that.
    expect(grades, isEmpty);
  });
}
