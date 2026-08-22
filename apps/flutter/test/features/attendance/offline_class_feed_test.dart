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

import '../../helpers/fake_secure_storage.dart';

class _TeacherAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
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
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <Map<String, dynamic>>[
        {'id': 'class-1', 'name': 'Grade 5', 'code': 'G5', 'capacity': 31},
      ] as T,
    );
  }
}

ProviderContainer _container(AppDatabase db, ApiClient api) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      classesDaoProvider.overrideWithValue(db.classesDao),
      authProvider.overrideWith(_TeacherAuth.new),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('attendance cache is served to grade-entry class list offline',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    final online = _container(db, _ClassApi(offline: false));
    final attendance = await online.read(attendanceClassesProvider.future);
    expect(attendance.single.name, 'Grade 5');

    final offline = _container(db, _ClassApi(offline: true));
    final grades = await offline.read(gradeClassesProvider.future);

    // Both production providers use one shared persistent helper. Removing its
    // offline fallback makes this throw instead of opening the class selector.
    expect(grades.single['id'], 'class-1');
    expect(grades.single['capacity'], 31);
  });
}
