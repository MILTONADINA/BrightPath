// test/features/clinic/clinic_providers_test.dart
//
// Provider tests via ProviderContainer with apiClientProvider overridden:
// data path resolves parsed visits; error path resolves to an empty list
// (the graceful-empty contract — never an error surface, never fake data).

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/clinic/data/clinic_api.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';

import '../../helpers/fake_api_clients.dart';

ProviderContainer _container(CannedGetApiClient client) {
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(client)],
  );
  addTearDown(container.dispose);
  return container;
}

const _visitJson = <String, dynamic>{
  'id': 'v1',
  'student_id': 's1',
  'complaint': 'Headache',
  'status': 'observation',
};

void main() {
  group('clinicApiProvider', () {
    test('builds a ClinicApi from apiClientProvider', () {
      final container = _container(CannedGetApiClient());
      expect(container.read(clinicApiProvider), isA<ClinicApi>());
    });
  });

  group('todayClinicVisitsProvider', () {
    test('resolves parsed visits on success', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [_visitJson],
        };
      final container = _container(client);
      container.listen(todayClinicVisitsProvider, (_, __) {});

      final visits = await container.read(todayClinicVisitsProvider.future);

      expect(visits, hasLength(1));
      expect(visits.single.id, 'v1');
      expect(visits.single.complaint, 'Headache');
      // fetchTodayVisits filtered by today's local date.
      final today = DateTime.now().toIso8601String().split('T')[0];
      expect(client.getCalls.single.query, {'startDate': today});
    });

    test('resolves to an empty list when the API errors', () async {
      final client = CannedGetApiClient()
        ..throwOnGet = DioException(
          requestOptions: RequestOptions(path: '/clinic-visits'),
          message: 'offline',
        );
      final container = _container(client);
      container.listen(todayClinicVisitsProvider, (_, __) {});

      final visits = await container.read(todayClinicVisitsProvider.future);

      expect(visits, isEmpty);
      expect(visits, isA<List<ClinicVisit>>());
    });
  });

  group('clinicVisitsProvider', () {
    test('resolves parsed visits on success (no date filter)', () async {
      final client = CannedGetApiClient()
        ..responseData = [_visitJson]; // bare-list shape
      final container = _container(client);
      container.listen(clinicVisitsProvider, (_, __) {});

      final visits = await container.read(clinicVisitsProvider.future);

      expect(visits, hasLength(1));
      expect(visits.single.status, 'observation');
      expect(client.getCalls.single.query, isNull);
    });

    test('resolves to an empty list when the API errors', () async {
      final client = CannedGetApiClient()..throwOnGet = StateError('boom');
      final container = _container(client);
      container.listen(clinicVisitsProvider, (_, __) {});

      final visits = await container.read(clinicVisitsProvider.future);

      expect(visits, isEmpty);
    });
  });
}
