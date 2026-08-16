// ProviderContainer tests for the security Riverpod providers:
//   - securityApiProvider wires SecurityApi from apiClientProvider
//   - todayRoundsProvider / roundsProvider / incidentsProvider data paths
//   - today outages remain distinguishable from an authoritative zero

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/security/data/security_api.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_secure_storage.dart';

class _GuardAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'guard-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-31T00:00:00Z',
        ),
        roles: ['security'],
        tenantId: 'tenant-1',
      );
}

/// Fake ApiClient recording GET paths; can return canned data or throw.
class _FakeApiClient extends ApiClient {
  final List<String> getPaths = [];
  dynamic nextGetData;
  bool shouldThrow = false;

  _FakeApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network down',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: nextGetData as T?,
      statusCode: 200,
    );
  }
}

ProviderContainer _container(_FakeApiClient api) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      syncQueueProvider.overrideWithValue(
        SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        ),
      ),
      authProvider.overrideWith(_GuardAuth.new),
    ],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  group('securityApiProvider', () {
    test('builds a SecurityApi from the shared apiClientProvider', () {
      final container = _container(_FakeApiClient());
      expect(container.read(securityApiProvider), isA<SecurityApi>());
    });
  });

  group('todayRoundsProvider', () {
    test('data path resolves today\'s rounds', () async {
      final api = _FakeApiClient()
        ..nextGetData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'round-1',
              'checkpoint': 'Main Gate',
              'status': 'clear',
            },
          ],
          'meta': <String, dynamic>{
            'total': 201,
            'limit': 200,
            'hasMore': true,
          },
        };
      final container = _container(api);

      final summary = await container.read(todayRoundsProvider.future);

      expect(api.getPaths, ['/security-ops/rounds/today']);
      expect(summary.rounds, hasLength(1));
      expect(summary.rounds.single.checkpoint, 'Main Gate');
      expect(summary.total, 201);
      expect(summary.hasMore, isTrue);
      expect(summary.serverTotalAvailable, isTrue);
    });

    test('error is not published as an authoritative zero', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final summary = await container.read(todayRoundsProvider.future);

      expect(summary.rounds, isEmpty);
      expect(summary.total, 0);
      expect(summary.serverTotalAvailable, isFalse);
    });
  });

  group('roundsProvider', () {
    test('data path resolves all rounds', () async {
      final api = _FakeApiClient()
        ..nextGetData = [
          <String, dynamic>{'id': 'round-1', 'checkpoint': 'Reception'},
          <String, dynamic>{'id': 'round-2', 'checkpoint': 'Parking Lot'},
        ];
      final container = _container(api);

      final rounds = await container.read(roundsProvider.future);

      expect(api.getPaths, ['/security-ops/rounds']);
      expect(rounds, hasLength(2));
      expect(rounds.last.checkpoint, 'Parking Lot');
    });

    test('error resolves to an empty list (graceful-empty contract)', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final rounds = await container.read(roundsProvider.future);

      expect(rounds, isEmpty);
    });

    test('retains this guard\'s queued round when the API is offline',
        () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'op-1',
          type: SyncOperationType.create,
          table: 'security_rounds',
          entityId: 'round-queued',
          tenantId: 'tenant-1',
          userId: 'guard-1',
          data: const {
            'id': 'round-queued',
            'checkpoint': 'Main Gate',
            'status': 'clear',
          },
        ),
      );
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          syncQueueProvider.overrideWithValue(queue),
          authProvider.overrideWith(_GuardAuth.new),
        ],
      );
      addTearDown(container.dispose);

      final rounds = await container.read(roundsProvider.future);

      expect(rounds.map((round) => round.id), ['round-queued']);
      expect(rounds.single.localSyncStatus, 'pending');
    });
  });

  group('incidentsProvider', () {
    test('data path resolves incidents', () async {
      final api = _FakeApiClient()
        ..nextGetData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'inc-1',
              'incident_type': 'Theft',
              'severity': 'high',
              'title': 'Stolen bike',
            },
          ],
        };
      final container = _container(api);

      final incidents = await container.read(incidentsProvider.future);

      expect(api.getPaths, ['/security-ops/incidents']);
      expect(incidents, hasLength(1));
      expect(incidents.single.title, 'Stolen bike');
    });

    test('error resolves to an empty list (graceful-empty contract)', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final incidents = await container.read(incidentsProvider.future);

      expect(incidents, isEmpty);
    });

    test('offline read exposes only this guard\'s queued incidents', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      SyncOperation incident(String opId, String userId) => SyncOperation(
            id: opId,
            type: SyncOperationType.create,
            table: 'messages',
            entityId: 'security_incident:$opId',
            tenantId: 'tenant-1',
            userId: userId,
            data: {
              offlineActionKey: createSecurityIncidentOfflineAction,
              'id': opId,
              'incident_type': 'Theft',
              'severity': 'high',
              'title': 'Queued $opId',
            },
          );
      await queue.enqueue(incident('owned-incident', 'guard-1'));
      await queue.enqueue(incident('other-incident', 'guard-2'));
      await queue.enqueue(
        SyncOperation(
          id: 'conversation-op',
          type: SyncOperationType.create,
          table: 'messages',
          entityId: 'direct:teacher-1',
          tenantId: 'tenant-1',
          userId: 'guard-1',
          data: const {
            offlineActionKey: createConversationOfflineAction,
            'participantIds': ['teacher-1'],
          },
        ),
      );
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          syncQueueProvider.overrideWithValue(queue),
          authProvider.overrideWith(_GuardAuth.new),
        ],
      );
      addTearDown(container.dispose);

      final incidents = await container.read(incidentsProvider.future);

      expect(incidents.map((incident) => incident.id), ['owned-incident']);
      expect(incidents.single.localSyncStatus, 'pending');
    });
  });
}
