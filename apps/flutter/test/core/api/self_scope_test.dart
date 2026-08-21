import 'package:brightpath/core/api/self_scope.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/map_api_client.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('unwrapList', () {
    test('raw list passes through', () {
      expect(
          unwrapList([
            {'a': 1},
          ]),
          [
            {'a': 1},
          ]);
    });

    test('envelope { data: [...] } is unwrapped', () {
      expect(
          unwrapList({
            'data': [
              {'a': 1},
            ],
          }),
          [
            {'a': 1},
          ]);
    });

    test('non-list / non-envelope yields empty', () {
      expect(unwrapList(null), isEmpty);
      expect(unwrapList({'data': 'x'}), isEmpty);
      expect(unwrapList(42), isEmpty);
    });
  });

  group('unwrapObject', () {
    test('raw object passes through', () {
      expect(unwrapObject({'id': 's1'}), {'id': 's1'});
    });

    test('envelope { data: {...} } is unwrapped', () {
      final result = unwrapObject({
        'data': {'id': 's1'},
      });
      expect(result, {'id': 's1'});
    });

    test('non-map yields null', () {
      expect(unwrapObject(null), isNull);
      expect(unwrapObject([1, 2]), isNull);
    });
  });

  group('resolveOwnStudentId', () {
    test('returns the id from /students/by-profile/:id/id', () async {
      final api = MapApiClient({
        '/students/by-profile/p1/id': {
          'data': {'id': 'stu-1'},
        },
      });
      expect(await resolveOwnStudentId(api, 'p1'), 'stu-1');
      expect(api.requestedPaths, ['/students/by-profile/p1/id']);
    });

    test('returns null when there is no student record', () async {
      final api = MapApiClient({
        '/students/by-profile/p1/id': {'data': null},
      });
      expect(await resolveOwnStudentId(api, 'p1'), isNull);
    });
  });

  group('resolveOwnClassSectionId', () {
    test('prefers an active enrollment over an inactive one', () async {
      final api = MapApiClient({
        '/students/by-profile/p1/with-enrollments': {
          'data': {
            'student_enrollments': [
              {'status': 'inactive', 'class_section_id': 'old'},
              {'status': 'active', 'class_section_id': 'cs-1'},
            ],
          },
        },
      });
      expect(await resolveOwnClassSectionId(api, 'p1'), 'cs-1');
    });

    test('treats enrolled as active', () async {
      final api = MapApiClient({
        '/students/by-profile/p1/with-enrollments': {
          'data': {
            'student_enrollments': [
              {'status': 'enrolled', 'class_section_id': 'cs-enrolled'},
            ],
          },
        },
      });
      expect(await resolveOwnClassSectionId(api, 'p1'), 'cs-enrolled');
    });

    test('withdrawn enrollment is never used as a current timetable scope',
        () async {
      final api = MapApiClient({
        '/students/by-profile/p1/with-enrollments': {
          'data': {
            'student_enrollments': [
              {'status': 'withdrawn', 'class_section_id': 'historical-section'},
            ],
          },
        },
      });
      expect(await resolveOwnClassSectionId(api, 'p1'), isNull);
    });

    test('returns null when there are no enrollments', () async {
      final api = MapApiClient({
        '/students/by-profile/p1/with-enrollments': {
          'data': {'student_enrollments': <dynamic>[]},
        },
      });
      expect(await resolveOwnClassSectionId(api, 'p1'), isNull);
    });
  });

  group('resolveLinkedStudentIds', () {
    test('maps linked child student ids, skipping malformed rows', () async {
      final api = MapApiClient({
        '/parents/par-1/linked-students': {
          'data': [
            {'id': 'c1'},
            {'id': 'c2'},
            {'no_id': true},
          ],
        },
      });
      expect(await resolveLinkedStudentIds(api, 'par-1'), ['c1', 'c2']);
    });

    test('returns empty when the parent has no linked students', () async {
      final api = MapApiClient({
        '/parents/par-1/linked-students': {'data': <dynamic>[]},
      });
      expect(await resolveLinkedStudentIds(api, 'par-1'), isEmpty);
    });

    test('[INV-TRUTH-004] refuses linked students at the unpaged server cap',
        () async {
      final api = MapApiClient({
        '/parents/par-1/linked-students': {
          'data': [
            for (var index = 0; index < 100; index++) {'id': 'c$index'},
          ],
        },
      });

      await expectLater(
        resolveLinkedStudentIds(api, 'par-1'),
        throwsStateError,
      );
    });
  });
}
