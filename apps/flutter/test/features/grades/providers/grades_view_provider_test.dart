// Exercises the PRODUCTION gradesProvider role-branching over a fake backend,
// proving each role hits the right endpoint chain and that student/parent rows
// are flattened to the keys GradesScreen renders.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/grades/providers/grades_view_provider.dart';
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
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      authProvider.overrideWith(() => _FakeAuth(roles: roles, userId: userId)),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('gradesProvider', () {
    test('staff role reads the assessments feed', () async {
      final api = MapApiClient({
        '/grades/assessments': {
          'data': [
            {'name': 'CAT 1'},
          ],
        },
      });
      final container = _container(api, roles: ['teacher'], userId: 'u1');

      final grades = await container.read(gradesProvider.future);

      expect(api.requestedPaths, ['/grades/assessments']);
      expect(grades.single['name'], 'CAT 1');
    });

    test('student resolves own id then reads + flattens own grades', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {
          'data': {'id': 'stu-1'},
        },
        '/grades/student/stu-1': {
          'data': [
            {
              'score': 80,
              'subjects': {'name': 'Mathematics'},
              'assessments': {'name': 'Mid Term', 'max_marks': 50},
            },
          ],
        },
      });
      final container = _container(api, roles: ['student'], userId: 'stu-user');

      final grades = await container.read(gradesProvider.future);

      expect(api.requestedPaths, [
        '/students/by-profile/stu-user/id',
        '/grades/student/stu-1',
      ]);
      final g = grades.single;
      expect(g['subject_name'], 'Mathematics');
      expect(g['total_marks'], 50);
      expect(g['name'], 'Mid Term');
      expect(g['score'], 80);
      expect(g['teacher_name'], '');
    });

    test('student with no student record yields empty', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {'data': null},
      });
      final container = _container(api, roles: ['student'], userId: 'stu-user');

      expect(await container.read(gradesProvider.future), isEmpty);
    });

    test('parent reads every linked child\'s grades', () async {
      final api = MapApiClient({
        '/parents/par-user/linked-students': {
          'data': [
            {'id': 'c1'},
            {'id': 'c2'},
          ],
        },
        '/grades/student/c1': {
          'data': [
            {
              'score': 1,
              'subjects': {'name': 'A'},
            },
          ],
        },
        '/grades/student/c2': {
          'data': [
            {
              'score': 2,
              'subjects': {'name': 'B'},
            },
          ],
        },
      });
      final container = _container(api, roles: ['parent'], userId: 'par-user');

      final grades = await container.read(gradesProvider.future);

      expect(grades.length, 2);
      expect(grades.map((g) => g['subject_name']), ['A', 'B']);
    });

    test('no signed-in user yields empty', () async {
      final api = MapApiClient(const {});
      final container = _container(api, roles: ['student']);

      expect(await container.read(gradesProvider.future), isEmpty);
      expect(api.requestedPaths, isEmpty);
    });
  });

  group('flattenGrade', () {
    test('keeps already-flat values and defaults total_marks to 100', () {
      final flat = flattenGrade({'subject_name': 'Sci', 'score': 9});
      expect(flat['subject_name'], 'Sci');
      expect(flat['total_marks'], 100);
      expect(flat['teacher_name'], '');
    });
  });
}
