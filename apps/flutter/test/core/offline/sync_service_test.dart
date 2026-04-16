// test/core/offline/sync_service_test.dart
//
// Unit tests for SyncService — the periodic queue processor.
// Uses fake implementations of ApiClient and SyncQueueManager so no
// real HTTP calls or platform channels are invoked.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fake ApiClient — thin subclass that intercepts HTTP verbs
// ---------------------------------------------------------------------------
class _RecordingApiClient extends ApiClient {
  final List<String> calls = [];
  bool shouldThrow = false;
  int? conflictStatusCode;

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    calls.add('POST $path');
    if (shouldThrow) {
      final statusCode = conflictStatusCode;
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: statusCode != null
            ? Response<T>(
                statusCode: statusCode,
                requestOptions: RequestOptions(path: path),
              )
            : null,
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    calls.add('PATCH $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> delete<T>(String path) async {
    calls.add('DELETE $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

// ---------------------------------------------------------------------------
// Helper factories
// ---------------------------------------------------------------------------
SyncOperation _op({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'grades',
  String tenantId = 'tenant-1',
  int retries = 0,
  int? timestamp,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: 'entity-$id',
      data: {'id': 'entity-$id', 'key': 'value'},
      tenantId: tenantId,
      retries: retries,
      timestamp: timestamp,
    );

Future<SyncQueueManager> _makeQueue(List<SyncOperation> ops) async {
  final mgr = SyncQueueManager(storage: FakeSecureStorage());
  await mgr.init();
  for (final op in ops) {
    await mgr.enqueue(op);
  }
  return mgr;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
void main() {
  group('SyncService.processQueue', () {
    test('returns 0 when queue is empty', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();
      expect(processed, 0);
    });

    test('processes a create operation and calls POST', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([
        _op(id: 'op-1', type: SyncOperationType.create),
      ]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();

      expect(processed, 1);
      expect(api.calls, contains('POST /sync/record/grades'));
      expect(queue.pendingCount, 0);
    });

    test('processes an update operation and calls PATCH', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([
        _op(id: 'op-2', type: SyncOperationType.update),
      ]);
      final service = SyncService(api: api, queue: queue);

      await service.processQueue();

      expect(api.calls.any((c) => c.startsWith('PATCH /sync/record/grades')), isTrue);
    });

    test('processes a delete operation and calls DELETE', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([
        _op(id: 'op-3', type: SyncOperationType.delete),
      ]);
      final service = SyncService(api: api, queue: queue);

      await service.processQueue();

      expect(api.calls.any((c) => c.startsWith('DELETE /sync/record/grades')), isTrue);
    });

    test('marks failed when API throws and increments retries', () async {
      final api = _RecordingApiClient()..shouldThrow = true;
      final queue = await _makeQueue([_op(id: 'op-1')]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.pendingCount + queue.failedCount, 1);
    });

    test('handles 409 conflict by marking conflicted', () async {
      final api = _RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409;
      final queue = await _makeQueue([_op(id: 'op-1')]);
      final service = SyncService(api: api, queue: queue);

      await service.processQueue();

      expect(queue.conflictedCount, 1);
      expect(queue.pendingCount, 0);
    });

    test('does not process the same queue concurrently (_isSyncing guard)', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([_op(id: 'op-1')]);
      final service = SyncService(api: api, queue: queue);

      // Fire two concurrent calls
      final f1 = service.processQueue();
      final f2 = service.processQueue(); // should be a no-op (returns 0)

      final results = await Future.wait([f1, f2]);
      // At least one should have processed; combined total <= 1
      expect(results[0] + results[1], lessThanOrEqualTo(1));
    });

    test('skips operation under backoff when timestamp is recent', () async {
      final api = _RecordingApiClient();
      // Op with retries=1 but very recent timestamp → backoff not elapsed
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      final op = _op(id: 'op-1', retries: 1, timestamp: nowMs);
      final queue = await _makeQueue([op]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();

      // Should be skipped due to backoff (retry delay for retries=1 is 30s)
      expect(processed, 0);
      expect(api.calls, isEmpty);
    });

    test('processes op with retries=0 immediately (no backoff)', () async {
      final api = _RecordingApiClient();
      // Op with retries=0 → no backoff, should process regardless of timestamp
      final op = _op(id: 'op-1', retries: 0, timestamp: 0);
      final queue = await _makeQueue([op]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();
      expect(processed, 1);
    });

    test('processes multiple operations in order', () async {
      final api = _RecordingApiClient();
      final queue = await _makeQueue([
        _op(id: 'op-1', table: 'attendance'),
        _op(id: 'op-2', table: 'grades'),
        _op(id: 'op-3', table: 'messages'),
      ]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();
      expect(processed, 3);
      expect(queue.pendingCount, 0);
    });
  });

  group('SyncService lifecycle', () {
    test('stopPeriodicSync does not throw when never started', () {
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      final service = SyncService(api: api, queue: queue);

      expect(() => service.stopPeriodicSync(), returnsNormally);
    });

    test('dispose is safe after manual stopPeriodicSync', () {
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      final service = SyncService(api: api, queue: queue);
      // Do NOT call startPeriodicSync (it uses platform channels in tests)
      // Verify dispose is safe when nothing was started
      expect(() => service.dispose(), returnsNormally);
    });
  });

  group('SyncState', () {
    test('default values are zero/false', () {
      const state = SyncState();
      expect(state.pendingCount, 0);
      expect(state.failedCount, 0);
      expect(state.conflictedCount, 0);
      expect(state.isSyncing, isFalse);
    });

    test('can be constructed with custom values', () {
      const state = SyncState(
        pendingCount: 3,
        failedCount: 1,
        conflictedCount: 2,
        isSyncing: true,
      );
      expect(state.pendingCount, 3);
      expect(state.failedCount, 1);
      expect(state.conflictedCount, 2);
      expect(state.isSyncing, isTrue);
    });
  });
}
