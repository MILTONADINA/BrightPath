// test/features/clinic/clinic_providers_test.dart
//
// Provider tests via ProviderContainer with apiClientProvider overridden:
// data path resolves parsed visits; error path resolves to an empty list
// (the graceful-empty contract — never an error surface, never fake data).

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/data/clinic_api.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_api_clients.dart';
import '../../helpers/fake_secure_storage.dart';

class _NurseAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'nurse-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-31T00:00:00Z',
        ),
        roles: ['nurse'],
        tenantId: 'tenant-1',
      );
}

ProviderContainer _container(CannedGetApiClient client) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(client),
      syncQueueProvider.overrideWithValue(
        SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        ),
      ),
      authProvider.overrideWith(_NurseAuth.new),
    ],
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

    test('retains this nurse\'s queued visit when the API is offline',
        () async {
      final client = CannedGetApiClient()..throwOnGet = StateError('offline');
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'op-1',
          type: SyncOperationType.create,
          table: 'clinic_visits',
          entityId: 'visit-1',
          tenantId: 'tenant-1',
          userId: 'nurse-1',
          data: const {
            'id': 'visit-1',
            'student_id': 'student-1',
            'complaint': 'Headache',
            'visit_date': '2026-07-31',
          },
        ),
      );
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(client),
          syncQueueProvider.overrideWithValue(queue),
          authProvider.overrideWith(_NurseAuth.new),
        ],
      );
      addTearDown(container.dispose);

      final visits = await container.read(clinicVisitsProvider.future);

      expect(visits.map((visit) => visit.id), ['visit-1']);
      expect(visits.single.localSyncStatus, 'pending');
    });
  });
}
