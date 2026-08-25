// test/features/clinic/clinic_providers_test.dart
//
// Provider tests via ProviderContainer with apiClientProvider overridden:
// data path resolves parsed visits; a failed read stays distinguishable from
// an authoritative empty response while real cached/queued rows remain usable.

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/clinic/data/clinic_api.dart';
import 'package:brightpath/features/clinic/providers/clinic_providers.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_api_clients.dart';
import '../../helpers/fake_secure_storage.dart';

const _calendarDay = '2026-08-12';
final _tenantClock = TenantClock(
  'Africa/Nairobi',
  instant: () => DateTime.utc(2026, 8, 12, 12),
);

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
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _OtherNurseAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'nurse-2',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-31T00:00:00Z',
        ),
        roles: ['nurse'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

/// Riverpod 3 retries a failed provider automatically (200ms..6.4s backoff, 10
/// attempts) for any non-[Error] failure, so `provider.future` stays PENDING
/// after the first failure and an autoDispose provider is torn down mid-flight.
/// These tests assert the terminal outcome, so retry is switched off.
Duration? _noRetry(int retryCount, Object error) => null;

DioException _offlineError() => DioException(
      requestOptions: RequestOptions(path: '/clinic-visits'),
      type: DioExceptionType.connectionError,
      message: 'offline',
    );

/// Registers [container] for disposal and returns it (the `Override` type is
/// not part of flutter_riverpod's public surface, so the overrides list stays
/// at the call site).
ProviderContainer _tracked(ProviderContainer container) {
  addTearDown(container.dispose);
  return container;
}

ProviderContainer _container(CannedGetApiClient client) {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    retry: _noRetry,
    overrides: [
      apiClientProvider.overrideWithValue(client),
      clinicVisitsDaoProvider.overrideWithValue(db.clinicVisitsDao),
      syncQueueProvider.overrideWithValue(
        SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        ),
      ),
      authProvider.overrideWith(_NurseAuth.new),
      tenantClockProvider.overrideWithValue(_tenantClock),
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
          'meta': {'total': 1, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final container = _container(client);
      container.listen(todayClinicVisitsProvider, (_, __) {});

      final visits = await container.read(todayClinicVisitsProvider.future);

      expect(visits, hasLength(1));
      expect(visits.single.id, 'v1');
      expect(visits.single.complaint, 'Headache');
      // fetchTodayVisits filtered by today's local date.
      const today = _calendarDay;
      expect(client.getCalls.single.query, {
        'startDate': today,
        'endDate': today,
        'page': 1,
        'limit': 100,
      });
    });

    test('does not publish an API failure as an empty today log', () async {
      final client = CannedGetApiClient()
        ..throwOnGet = DioException(
          requestOptions: RequestOptions(path: '/clinic-visits'),
          message: 'offline',
        );
      final container = _container(client);
      container.listen(todayClinicVisitsProvider, (_, __) {});

      await expectLater(
        container.read(todayClinicVisitsProvider.future),
        throwsA(isA<DioException>()),
      );
    });
  });

  group('clinicVisitsProvider', () {
    test('resolves parsed visits on success (no date filter)', () async {
      final client = CannedGetApiClient()
        ..responseData = <String, dynamic>{
          'data': [_visitJson],
          'meta': {'total': 1, 'page': 1, 'limit': 100, 'hasMore': false},
        };
      final container = _container(client);
      container.listen(clinicVisitsProvider, (_, __) {});

      final visits = await container.read(clinicVisitsProvider.future);

      expect(visits, hasLength(1));
      expect(visits.single.status, 'observation');
      expect(client.getCalls.single.query, {'page': 1, 'limit': 100});
    });

    test('does not publish an API failure as empty medical history', () async {
      final client = CannedGetApiClient()..throwOnGet = StateError('boom');
      final container = _container(client);
      container.listen(clinicVisitsProvider, (_, __) {});

      await expectLater(
        container.read(clinicVisitsProvider.future),
        throwsA(isA<StateError>()),
      );
    });

    test('retains this nurse\'s queued visit when the API is offline',
        () async {
      final client = CannedGetApiClient()..throwOnGet = _offlineError();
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
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final container = _tracked(
        ProviderContainer(
          retry: _noRetry,
          overrides: [
            apiClientProvider.overrideWithValue(client),
            clinicVisitsDaoProvider.overrideWithValue(db.clinicVisitsDao),
            syncQueueProvider.overrideWithValue(queue),
            authProvider.overrideWith(_NurseAuth.new),
          ],
        ),
      );

      final visits = await container.read(clinicVisitsProvider.future);

      expect(visits.map((visit) => visit.id), ['visit-1']);
      expect(visits.single.localSyncStatus, 'pending');
    });

    test('a queued visit remains in offline history after queue completion',
        () async {
      final client = CannedGetApiClient()..throwOnGet = _offlineError();
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'op-committed',
          type: SyncOperationType.create,
          table: 'clinic_visits',
          entityId: 'visit-committed',
          tenantId: 'tenant-1',
          userId: 'nurse-1',
          data: const {
            'id': 'visit-committed',
            'student_id': 'student-1',
            'complaint': 'Dizziness',
            'visit_date': '2026-07-31',
          },
        ),
      );
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final container = _tracked(
        ProviderContainer(
          retry: _noRetry,
          overrides: [
            apiClientProvider.overrideWithValue(client),
            clinicVisitsDaoProvider.overrideWithValue(db.clinicVisitsDao),
            syncQueueProvider.overrideWithValue(queue),
            authProvider.overrideWith(_NurseAuth.new),
          ],
        ),
      );

      final pending = await container.read(clinicVisitsProvider.future);
      expect(pending.map((visit) => visit.id), ['visit-committed']);

      // A successful replay removes the outbox row. The committed medical
      // history must remain available even if the next read has no signal.
      await queue.markCompleted('op-committed');
      container.invalidate(clinicVisitsProvider);
      final committedOffline =
          await container.read(clinicVisitsProvider.future);

      expect(committedOffline.map((visit) => visit.id), ['visit-committed']);
      expect(committedOffline.single.complaint, 'Dizziness');
      expect(committedOffline.single.localSyncStatus, isNull);
    });

    test('cached medical history is not shared with another account', () async {
      final client = CannedGetApiClient()..throwOnGet = _offlineError();
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await db.clinicVisitsDao.upsertAll([
        CachedClinicVisitsCompanion.insert(
          id: 'visit-private',
          data: '{"id":"visit-private","student_id":"student-1",'
              '"complaint":"Private note"}',
          tenantId: 'tenant-1',
          userId: 'nurse-1@no-organization',
          syncedAt: DateTime.utc(2026, 7, 31),
        ),
      ]);
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      ProviderContainer containerFor(AuthNotifier Function() auth) => _tracked(
            ProviderContainer(
              retry: _noRetry,
              overrides: [
                apiClientProvider.overrideWithValue(client),
                clinicVisitsDaoProvider.overrideWithValue(db.clinicVisitsDao),
                syncQueueProvider.overrideWithValue(queue),
                authProvider.overrideWith(auth),
              ],
            ),
          );

      // Control: the owning nurse DOES read the cached row offline, so the
      // row is genuinely present and reachable through the DAO.
      final owned =
          await containerFor(_NurseAuth.new).read(clinicVisitsProvider.future);
      expect(owned.map((visit) => visit.id), ['visit-private']);

      // Another account sees NO cached row for that scope. With no local
      // evidence the outage propagates instead of rendering an empty (or,
      // far worse, someone else's) medical history.
      await expectLater(
        containerFor(_OtherNurseAuth.new).read(clinicVisitsProvider.future),
        throwsA(
          isA<DioException>(),
        ),
      );
    });
  });
}
