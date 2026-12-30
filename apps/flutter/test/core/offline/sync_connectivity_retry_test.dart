// Regression tests for Finding F-007:
//   1. Pure connectivity failures (no server response) must NOT consume the
//      op's retry budget — otherwise 5 offline drains burn a write to
//      permanently-failed ~31 min after creation while still offline, and it
//      never replays on reconnect.
//   2. requeueFailed() must resurrect permanently-failed ops so the banner's
//      "Tap to retry" actually drains them (processQueue alone only iterates
//      `pending` and is a no-op for failed ops).
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';
import '../../helpers/isolated_sync_queue.dart';

/// ApiClient whose POST always fails with a chosen DioException — used to
/// simulate "device is offline" (connectionError) vs a real server rejection.
class _ThrowingApiClient extends ApiClient {
  final DioException Function(String path) makeError;
  int calls = 0;
  _ThrowingApiClient(this.makeError) : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    throw makeError(path);
  }
}

class _FlappingApiClient extends ApiClient {
  _FlappingApiClient() : super(storage: FakeSecureStorage());

  bool offline = true;
  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    if (offline) throw _connectionError(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

DioException _connectionError(String path) => DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

DioException _serverError(String path) => DioException(
      requestOptions: RequestOptions(path: path),
      response: Response(
        statusCode: 500,
        requestOptions: RequestOptions(path: path),
      ),
      message: 'boom',
    );

void main() {
  group('F-007 — connectivity failures do not burn the retry budget', () {
    test('one failed request stops the drain before every sibling is retried',
        () async {
      final api = _ThrowingApiClient(_connectionError);
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
        makeOp(id: 'op-3'),
      ]);

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      expect(api.calls, 1, reason: 'a shared network outage ends this drain');
      expect(queue.pendingCount, 3);
      expect(queue.all.every((operation) => operation.retries == 0), isTrue);
    });

    test(
        'an immediate drain backs off, then reconnect replays without a charge',
        () async {
      final api = _FlappingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();
      await service.processQueue();

      expect(
        api.calls,
        1,
        reason: 'the second drain is inside network backoff',
      );
      expect(queue.all.single.retries, 0);
      expect(queue.all.single.status, SyncStatus.pending);

      api.offline = false;
      final processed = await service.processQueue(connectivityRestored: true);

      expect(processed, 1);
      expect(api.calls, 2);
      expect(queue.all, isEmpty);
    });

    test('5 offline drains leave the op pending (retries stay 0)', () async {
      final api = _ThrowingApiClient(_connectionError);
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      for (var i = 0; i < 5; i++) {
        await service.processQueue();
        // Connectivity failures retain retries=0, so every drain remains due.
      }

      expect(queue.pendingCount, 1, reason: 'op must remain replayable');
      expect(queue.failedCount, 0, reason: 'connectivity is not an op failure');
      expect(queue.all.single.retries, 0);
      expect(
        api.calls,
        1,
        reason: 'network backoff suppresses busy-loop probes',
      );
    });

    test('a REAL server error (500) DOES consume the retry budget', () async {
      final api = _ThrowingApiClient(_serverError);
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();
      // retries incremented → now 1, still pending (< maxRetries)
      expect(queue.all.single.retries, 1);
      expect(queue.failedCount, 0);
    });

    test('5 real-server failures DO permanently fail the op', () async {
      final api = _ThrowingApiClient(_serverError);
      final storage = FakeSecureStorage();
      final queue = isolatedSyncQueue(storage: storage);
      await queue.init();
      await queue.enqueue(makeOp(id: 'op-1'));
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      for (var i = 0; i < 5; i++) {
        await service.processQueue();
        // processQueue deliberately reloads durable state before each drain.
        // Move that canonical persisted anchor back instead of mutating the
        // manager's read-only diagnostic snapshot.
        final persisted = jsonDecode(
          storage.rawRead(SyncQueuePersistence.storageKey)!,
        ) as List<dynamic>;
        (persisted.single as Map<String, dynamic>)['lastAttemptAt'] = 0;
        storage.seed(SyncQueuePersistence.storageKey, jsonEncode(persisted));
      }
      expect(api.calls, 5);
      expect(queue.failedCount, 1);
      expect(queue.pendingCount, 0);
    });
  });

  group('F-007 — requeueFailed resurrects permanently-failed ops', () {
    test('failed ops return to pending with a clean retry counter', () async {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(makeOp(id: 'op-1'));
      // Burn it to failed.
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await queue.markFailed('op-1', 'boom');
      }
      expect(queue.failedCount, 1);
      expect(queue.pendingCount, 0);

      final requeued = await queue.requeueFailed();
      expect(requeued, 1);
      expect(queue.failedCount, 0);
      expect(queue.pendingCount, 1);
      expect(queue.all.single.retries, 0);
      expect(queue.all.single.lastAttemptAt, isNull);
    });

    test('after requeue, a now-reachable server drains the op', () async {
      final api = RecordingApiClient(); // succeeds
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(makeOp(id: 'op-1'));
      for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
        await queue.markFailed('op-1', 'boom');
      }
      expect(queue.failedCount, 1);

      // processQueue alone is a no-op for failed ops...
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      expect(await service.processQueue(), 0);
      expect(queue.failedCount, 1);

      // ...requeue then drain succeeds.
      await queue.requeueFailed();
      final processed = await service.processQueue();
      expect(processed, 1);
      expect(queue.pendingCount, 0);
      expect(queue.failedCount, 0);
    });
  });
}
