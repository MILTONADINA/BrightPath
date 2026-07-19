// Exercises the PRODUCTION timetableProvider role-branching over a fake
// backend, proving staff keep the entries feed (the teacher dashboard reuses
// this provider) while a student reads their own class section's schedule and
// a parent gets a calm empty schedule instead of a 403.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../../helpers/map_api_client.dart';

class _FakeAuth extends AuthNotifier {
  _FakeAuth({this.roles = const [], this.userId});
  final List<String> roles;
  final String? userId;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: roles,
        tenantId: 'tenant-1',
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
}

ProviderContainer _container(
  MapApiClient api, {
  List<String> roles = const [],
  String? userId,
}) {
  // The provider now caches to / falls back on the offline timetable DAO
  // (R46), so give it an in-memory database.
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(() => _FakeAuth(roles: roles, userId: userId)),
      appDatabaseProvider.overrideWithValue(db),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('timetableProvider', () {
    test('staff role reads the entries feed', () async {
      final api = MapApiClient({
        '/timetables/entries': {
          'data': [
            {'day_of_week': 'monday', 'start_time': '08:00'},
          ],
        },
      });
      final container = _container(api, roles: ['teacher'], userId: 'u1');

      final rows = await container.read(timetableProvider.future);

      expect(api.requestedPaths, ['/timetables/entries']);
      expect(rows.single['day_of_week'], 'monday');
    });

    test('student resolves class section then reads its schedule', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/with-enrollments': {
          'data': {
            'student_enrollments': [
              {'status': 'active', 'class_section_id': 'cs-1'},
            ],
          },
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
        '/students/by-profile/stu-user/with-enrollments',
        '/timetables/class/cs-1/schedule',
      ]);
      expect(rows.single['day_of_week'], 'tuesday');
    });

    test('student with no enrollment yields empty', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/with-enrollments': {
          'data': {'student_enrollments': <dynamic>[]},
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
  });
}
