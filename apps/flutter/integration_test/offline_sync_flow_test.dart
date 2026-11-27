// integration_test/offline_sync_flow_test.dart
//
// E2E-FLUTTER-OFFLINE: Enqueue operations while offline, flip connectivity,
// verify the sync service drains the queue.
//
// Uses an in-memory FakeSecureStorage for the SyncQueueManager (the queue's
// only persistent dependency) and a Dio interceptor to simulate the backend
// without hitting the network. This keeps the test fully deterministic and
// runnable without a device.
//
// Exposes [runOfflineSyncFlowTests] for reuse from test/integration/.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Recording ApiClient — a testing double that short-circuits every HTTP
// verb and records the path, so we can assert SyncService drained the
// queue without any real Dio/HttpClient machinery in play. Avoids the
// real platform transport + AuthInterceptor layers entirely.
// ---------------------------------------------------------------------------
class _RecordingApiClient implements ApiClient {
  final List<String> calls = [];

  Response<T> _ok<T>(String path) => Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
      );

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    return _ok<T>(path);
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    return _ok<T>(path);
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    calls.add('PATCH $path');
    return _ok<T>(path);
  }

  @override
  // ApiClient.delete gained {Object? data} (R52 class); an override must accept
  // at least the parent's named params or the file fails to compile.
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    calls.add('DELETE $path');
    return _ok<T>(path);
  }

  // Unused getters — kept only because ApiClient exposes them publicly.
  @override
  Dio get dio => throw UnimplementedError('not used in tests');

  @override
  noSuchMethod(Invocation invocation) =>
      throw UnimplementedError('${invocation.memberName} not stubbed');
}

SyncOperation _buildOp(String id, String tenantId) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'attendance',
      entityId: 'entity-$id',
      data: {
        'id': 'entity-$id',
        'classId': 'class-5a',
        'present': true,
      },
      tenantId: tenantId,
    );

/// Registers the E2E-FLUTTER-OFFLINE test group.
void runOfflineSyncFlowTests() {
  group('E2E-FLUTTER-OFFLINE', () {
    test('enqueued operation appears in pending list', () async {
      final storage = FakeSecureStorage();
      final queue = SyncQueueManager(storage: storage);
      await queue.init();

      expect(queue.pendingCount, 0);

      await queue.enqueue(_buildOp('op-1', 'tenant-1'));

      expect(queue.pendingCount, 1);
      expect(queue.pending.first.entityId, 'entity-op-1');
      expect(queue.pending.first.status, SyncStatus.pending);
    });

    test('queue survives restart via secure storage', () async {
      final storage = FakeSecureStorage();

      // First session — enqueue an op, let it persist.
      final queue1 = SyncQueueManager(storage: storage);
      await queue1.init();
      await queue1.enqueue(_buildOp('op-persist', 'tenant-1'));
      expect(queue1.pendingCount, 1);

      // Simulate restart — new manager, same backing storage.
      final queue2 = SyncQueueManager(storage: storage);
      await queue2.init();
      expect(queue2.pendingCount, 1);
      expect(queue2.pending.first.id, 'op-persist');
    });

    test('sync service drains queue when connectivity returns', () async {
      final storage = FakeSecureStorage();
      final queue = SyncQueueManager(storage: storage);
      await queue.init();

      await queue.enqueue(_buildOp('op-a', 'tenant-1'));
      await queue.enqueue(_buildOp('op-b', 'tenant-1'));
      expect(queue.pendingCount, 2);

      // Substitute a recording ApiClient so processQueue's HTTP verbs are
      // captured without any real Dio, platform transport, or auth layers
      // in the chain. This makes the drain deterministic and offline.
      final recorder = _RecordingApiClient();
      // Generic legacy replay is locked unless the admitted profile names the
      // operation (feature 39 FR-003), so this drain opts the one in.
      final sync = SyncService(
        api: recorder,
        queue: queue,
        enabledLegacyOperations: const {'legacy.sync.record.create.attendance'},
      );

      final processed = await sync.processQueue();

      expect(processed, 2);
      expect(queue.pendingCount, 0);
      expect(recorder.calls, contains('POST /sync/record/attendance'));

      sync.dispose();
    });

    test('a generic legacy write is locked and never sent without an allowlist',
        () async {
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(_buildOp('op-locked', 'tenant-1'));

      final recorder = _RecordingApiClient();
      final sync = SyncService(api: recorder, queue: queue);

      expect(await sync.processQueue(), 0);
      expect(recorder.calls, isEmpty);

      sync.dispose();
    });

    test('deduplicates enqueues targeting the same entity + type', () async {
      final storage = FakeSecureStorage();
      final queue = SyncQueueManager(storage: storage);
      await queue.init();

      await queue.enqueue(_buildOp('op-dup-1', 'tenant-1'));
      // Same table + entityId + type -> should replace in place, not append.
      await queue.enqueue(
        SyncOperation(
          id: 'op-dup-2',
          type: SyncOperationType.create,
          table: 'attendance',
          entityId: 'entity-op-dup-1',
          data: const {
            'id': 'entity-op-dup-1',
            'classId': 'class-5a',
            'present': false,
          },
          tenantId: 'tenant-1',
        ),
      );

      expect(queue.pendingCount, 1);
    });
  });
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  runOfflineSyncFlowTests();
}
