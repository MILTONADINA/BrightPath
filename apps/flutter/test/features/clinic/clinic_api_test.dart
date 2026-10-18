// test/features/clinic/clinic_api_test.dart
//
// Unit tests for ClinicApi against a fake ApiClient with canned get()
// responses: paginated-envelope authority, legacy-list safety, query-parameter
// passthrough, fetchTodayVisits startDate, and error rethrow.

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
          'meta': {'total': 2, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final api = ClinicApi(client);

      final page = await api.fetchVisits();

      expect(page.data, hasLength(2));
      expect(page.data.first.id, 'v1');
      expect(page.data.first.studentId, 's1');
      expect(page.data.first.complaint, 'Headache');
      expect(page.data.first.temperature, 37.2);
      expect(page.data.last.id, 'v2');
      expect(page.total, 2);
      expect(page.page, 1);
      expect(page.limit, 100);
      expect(page.hasMore, isFalse);
      expect(page.hasAuthoritativeMetadata, isTrue);
      expect(page.completesSnapshot(2), isTrue);
      expect(client.getCalls.single.path, '/clinic-visits');
    });

    test('parses a bare list response', () async {
      final client = CannedGetApiClient()
        ..responseData = [
          <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'Cut'},
        ];
      final api = ClinicApi(client);

      final page = await api.fetchVisits();

      expect(page.data, hasLength(1));
      expect(page.data.single.complaint, 'Cut');
      expect(page.hasAuthoritativeMetadata, isFalse);
      expect(page.completesSnapshot(1), isFalse);
    });

    test('rejects non-map entries so corrupt pages can never prune', () async {
      final client = CannedGetApiClient()
        ..responseData = [
          <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'Cut'},
          42,
          'garbage',
          null,
        ];
      final api = ClinicApi(client);

      expect(api.fetchVisits(), throwsA(isA<FormatException>()));
    });

    test('rejects a map without a data list', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{'message': 'ok'};
      final api = ClinicApi(client);

      expect(api.fetchVisits(), throwsA(isA<FormatException>()));
    });

    test('rejects a scalar/unknown body', () async {
      final client = CannedGetApiClient()..responseData = 'not json we expect';
      final api = ClinicApi(client);

      expect(api.fetchVisits(), throwsA(isA<FormatException>()));
    });

    test('rejects a null body', () async {
      final client = CannedGetApiClient()..responseData = null;
      final api = ClinicApi(client);

      expect(api.fetchVisits(), throwsA(isA<FormatException>()));
    });

    test('treats inconsistent metadata as partial instead of pruning',
        () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'v1',
              'student_id': 's1',
              'complaint': 'Cut',
            },
          ],
          'meta': {'total': 101, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final api = ClinicApi(client);

      final page = await api.fetchVisits();

      expect(page.data, hasLength(1));
      expect(page.hasMore, isFalse);
      expect(page.hasAuthoritativeMetadata, isFalse);
      expect(page.completesSnapshot(1), isFalse);
    });
  });

  group('ClinicApi.fetchVisits — query parameters', () {
    test('always sends an explicit bounded page when no filters are given',
        () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': <dynamic>[],
          'meta': {'total': 0, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final api = ClinicApi(client);

      await api.fetchVisits();

      expect(client.getCalls.single.path, '/clinic-visits');
      expect(client.getCalls.single.query, {'page': 1, 'limit': 100});
    });

    test('passes filters and requested pagination through', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': <dynamic>[],
          'meta': {'total': 0, 'page': 3, 'limit': 25, 'hasMore': false},
        };
      final api = ClinicApi(client);

      await api.fetchVisits(
        startDate: '2026-06-01',
        endDate: '2026-06-10',
        studentId: 'stu-9',
        page: 3,
        limit: 25,
      );

      expect(client.getCalls.single.query, {
        'studentId': 'stu-9',
        'startDate': '2026-06-01',
        'endDate': '2026-06-10',
        'page': 3,
        'limit': 25,
      });
    });
  });

  group('ClinicApi.fetchTodayVisits', () {
    test('bounds the requested tenant day on both sides', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [
            <String, dynamic>{'id': 'v1', 'student_id': 's1', 'complaint': 'X'},
          ],
          'meta': {'total': 1, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final api = ClinicApi(client);

      final page = await api.fetchTodayVisits(calendarDay: '2026-08-22');

      expect(page.data, hasLength(1));
      expect(page.data.single.id, 'v1');
      expect(client.getCalls.single.path, '/clinic-visits');
      expect(client.getCalls.single.query, {
        'startDate': '2026-08-22',
        'endDate': '2026-08-22',
        'page': 1,
        'limit': 100,
      });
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
      expect(
        api.fetchTodayVisits(calendarDay: '2026-08-22'),
        throwsA(isA<DioException>()),
      );
    });
  });
}
