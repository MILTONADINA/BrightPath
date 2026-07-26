// Exercises the PRODUCTION gradesProvider role-branching over a fake backend,
// proving each role hits the right endpoint chain and that student/parent rows
// are flattened to the keys GradesScreen renders.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/grades/providers/grades_view_provider.dart';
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
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      gradesDaoProvider.overrideWithValue(db.gradesDao),
      authProvider.overrideWith(() => _FakeAuth(roles: roles, userId: userId)),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('gradesProvider', () {
    test(
        'staff role reads real grade rows from GET /grades (not the '
        'assessment catalog) and flattens them', () async {
      // Real backend shape: the service returns {data, meta} and the global
      // interceptor wraps it AGAIN, so rows live at data.data. Each row is a
      // raw `grades` row (Decimal marks as string, own max_marks column) with
      // nested students + subjects. The OLD staff branch fetched
      // /grades/assessments — the assessment CATALOG, which has no score, so
      // every staff row rendered 0% with the assessment title as the subject.
      final api = MapApiClient({
        '/grades': {
          'data': {
            'data': [
              {
                'marks_obtained': '42.00',
                'max_marks': 50,
                'subjects': {'name': 'Mathematics'},
                'students': {'first_name': 'Ada', 'last_name': 'Mwangi'},
              },
            ],
            'meta': {'total': 1, 'page': 1, 'limit': 100, 'hasMore': false},
          },
        },
      });
      final container = _container(api, roles: ['teacher'], userId: 'u1');

      final grades = await container.read(gradesProvider.future);

      expect(api.requestedPaths, ['/grades']);
      final g = grades.single;
      expect(g['score'], 42);
      expect(g['total_marks'], 50);
      expect(g['subject_name'], 'Mathematics');
      expect(g['student_name'], 'Ada Mwangi');
    });

    test('student resolves own id then reads + flattens own grades', () async {
      final api = MapApiClient({
        '/students/by-profile/stu-user/id': {
          'data': {'id': 'stu-1'},
        },
        '/grades/student/stu-1': {
          // Real backend shape: the raw `grades` row aliases nothing — its
          // score column is `marks_obtained`, a Decimal serialized as a string.
          'data': [
            {
              'marks_obtained': '80.00',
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
      // marks_obtained ("80.00") must be surfaced under `score` as a num so the
      // screen and parent card don't render 0%.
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
              'marks_obtained': '1.00',
              'subjects': {'name': 'A'},
            },
          ],
        },
        '/grades/student/c2': {
          'data': [
            {
              'marks_obtained': '2.00',
              'subjects': {'name': 'B'},
            },
          ],
        },
      });
      final container = _container(api, roles: ['parent'], userId: 'par-user');

      final grades = await container.read(gradesProvider.future);

      expect(grades.length, 2);
      expect(grades.map((g) => g['subject_name']), ['A', 'B']);
      // marks_obtained must be surfaced as numeric `score` for the parent card.
      expect(grades.map((g) => g['score']), [1, 2]);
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
      expect(flat['score'], 9);
    });

    test('maps Decimal-string marks_obtained to a numeric score', () {
      // The raw /grades/student/:id row has no `score`; the score lives in
      // `marks_obtained` (Postgres Decimal → JSON string). Without coercion the
      // screen renders 0% for every assessment.
      final flat = flattenGrade({'marks_obtained': '85.50'});
      expect(flat['score'], 85.5);
    });

    test('maps numeric marks_obtained to score', () {
      final flat = flattenGrade({'marks_obtained': 73});
      expect(flat['score'], 73);
    });

    test('prefers an already-flat numeric score over marks_obtained', () {
      final flat = flattenGrade({'score': 40, 'marks_obtained': '99.00'});
      expect(flat['score'], 40);
    });

    test('yields null score when neither key is present', () {
      final flat = flattenGrade({'subject_name': 'Sci'});
      expect(flat['score'], isNull);
    });
  });
}
