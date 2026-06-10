// test/features/clinic/clinic_api_test.dart
//
// Unit tests for ClinicApi against a fake ApiClient with canned get()
// responses: envelope vs bare-list parsing, query-parameter passthrough,
// fetchTodayVisits startDate, and error rethrow.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/clinic/data/clinic_api.dart';

import '../../helpers/fake_api_clients.dart';

void main() {
  group('ClinicApi.fetchVisits — response shapes', () {
    test('parses the { data: [...] } envelope', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'v1',
              'student_id': 's1',
              'complaint': 'Headache',
              'temperature': 37.2,
            },
            <String, dynamic>{
              'id': 'v2',
              'student_id': 's2',
              'complaint': 'Fever',
            },
          ],
        };
      final api = ClinicApi(client);

      final visits = await api.fetchVisits();

      expect(visits, hasLength(2));
      expect(visits.first.id, 'v1');
      expect(visits.first.studentId, 's1');
      expect(visits.first.complaint, 'Headache');
      expect(visits.first.temperature, 37.2);
      expect(visits.last.id, 'v2');
      expect(client.getCalls.single.path, '/clinic-visits');
    });

    test('parses a bare list response', () async {
      final client = CannedGetApiClient()
        ..responseData = [
          <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'Cut'},
        ];
      final api = ClinicApi(client);

      final visits = await api.fetchVisits();

      expect(visits, hasLength(1));
      expect(visits.single.complaint, 'Cut');
    });

    test('skips non-map entries inside the list', () async {
      final client = CannedGetApiClient()
        ..responseData = [
          <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'Cut'},
          42,
          'garbage',
          null,
        ];
      final api = ClinicApi(client);

      final visits = await api.fetchVisits();

      expect(visits, hasLength(1));
      expect(visits.single.id, 'v1');
    });

    test('returns empty for a map without a data list', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{'message': 'ok'};
      final api = ClinicApi(client);

      expect(await api.fetchVisits(), isEmpty);
    });

    test('returns empty for a scalar/unknown body', () async {
      final client = CannedGetApiClient()..responseData = 'not json we expect';
      final api = ClinicApi(client);

      expect(await api.fetchVisits(), isEmpty);
    });

    test('returns empty for a null body', () async {
      final client = CannedGetApiClient()..responseData = null;
      final api = ClinicApi(client);

      expect(await api.fetchVisits(), isEmpty);
    });
  });

  group('ClinicApi.fetchVisits — query parameters', () {
    test('sends null queryParameters when no filters are given', () async {
      final client = CannedGetApiClient()..responseData = <dynamic>[];
      final api = ClinicApi(client);

      await api.fetchVisits();

      expect(client.getCalls.single.path, '/clinic-visits');
      expect(client.getCalls.single.query, isNull);
    });

    test('passes startDate, endDate and studentId through', () async {
      final client = CannedGetApiClient()..responseData = <dynamic>[];
      final api = ClinicApi(client);

      await api.fetchVisits(
        startDate: '2026-06-01',
        endDate: '2026-06-10',
        studentId: 'stu-9',
      );

      expect(client.getCalls.single.query, {
        'studentId': 'stu-9',
        'startDate': '2026-06-01',
        'endDate': '2026-06-10',
      });
    });
  });

  group('ClinicApi.fetchTodayVisits', () {
    test('passes startDate = today (local date) and no other filters',
        () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [
            <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'X'},
          ],
        };
      final api = ClinicApi(client);

      final visits = await api.fetchTodayVisits();

      final today = DateTime.now().toIso8601String().split('T')[0];
      expect(visits, hasLength(1));
      expect(client.getCalls.single.path, '/clinic-visits');
      expect(client.getCalls.single.query, {'startDate': today});
    });
  });

  group('ClinicApi — errors', () {
    test('rethrows when the underlying GET fails', () async {
      final client = CannedGetApiClient()
        ..throwOnGet = DioException(
          requestOptions: RequestOptions(path: '/clinic-visits'),
          message: '500',
        );
      final api = ClinicApi(client);

      expect(api.fetchVisits(), throwsA(isA<DioException>()));
      expect(api.fetchTodayVisits(), throwsA(isA<DioException>()));
    });
  });
}
