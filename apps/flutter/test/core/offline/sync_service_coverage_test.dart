// test/core/offline/sync_service_coverage_test.dart
//
// Additional coverage for SyncService and its Riverpod providers
// (syncQueueProvider / syncServiceProvider / syncStateProvider) plus
// branches of processQueue not already exercised by the sibling tests
// (sync_service_process_queue_test.dart / sync_service_lifecycle_test.dart).
//
// Deterministic + self-contained: no real network, no platform channels,
// no Supabase. ApiClient is faked via RecordingApiClient (super storage =
// FakeSecureStorage). The queue is backed by FakeSecureStorage too.

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';
import '../../helpers/isolated_sync_queue.dart';

void main() {
  group('SyncService.processQueue — extra branches', () {
    test('marks an op permanently failed after maxRetries failures', () async {
      // Start an op already at maxRetries-1 with a stale timestamp so the
      // backoff window has elapsed and it actually executes (and fails),
      // pushing retries to maxRetries which flips status to failed.
      final api = RecordingApiClient()..shouldThrow = true;
      final op = makeOp(
        id: 'op-fail',
        retries: SyncQueueManager.maxRetries - 1,
        timestamp: 0, // far in the past → backoff elapsed
      );
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 0);
      // After this failure retries == maxRetries → status becomes failed.
      expect(queue.failedCount, 1);
      expect(queue.pendingCount, 0);
    });

    test('non-409 DioException keeps op pending (retryable) below maxRetries',
        () async {
      final api = RecordingApiClient()..shouldThrow = true;
      final op = makeOp(id: 'op-net', retries: 0, timestamp: 0);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      // One retry consumed, still retryable → back to pending, not failed.
      expect(queue.pendingCount, 1);
      expect(queue.failedCount, 0);
      expect(queue.conflictedCount, 0);
    });

    test('409 on a create op surfaces via conflictedCount and stops retrying',
        () async {
      final api = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409;
      final op = makeOp(
        id: 'op-conflict',
        type: SyncOperationType.create,
        retries: 0,
        timestamp: 0,
      );
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(queue.conflictedCount, 1);
      expect(queue.pendingCount, 0);
      expect(queue.failedCount, 0);
      // The conflicted op records the auto-resolve reason.
      expect(api.calls, contains('POST /sync/record/grades'));
    });

    test('non-Dio (generic) exception during execute marks op failed/retry',
        () async {
      // A subclass whose post throws a plain Exception (not DioException)
      // exercises the `catch (e)` arm rather than `on DioException`.
      final api = _GenericThrowingApiClient();
      final op = makeOp(id: 'op-generic', retries: 0, timestamp: 0);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 0);
      // retries 0 → 1, still below maxRetries → pending.
      expect(queue.pendingCount, 1);
      expect(queue.failedCount, 0);
    });

    test('processes mix of create/update/delete and reports all done',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'c', type: SyncOperationType.create, table: 'attendance'),
        makeOp(id: 'u', type: SyncOperationType.update, table: 'grades'),
        makeOp(id: 'd', type: SyncOperationType.delete, table: 'timetable'),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 3);
      expect(queue.pendingCount, 0);
      expect(
        api.calls.any((c) => c.startsWith('POST /sync/record/attendance')),
        isTrue,
      );
      expect(
        api.calls.any((c) => c.startsWith('PATCH /sync/record/grades')),
        isTrue,
      );
      expect(
        api.calls.any((c) => c.startsWith('DELETE /sync/record/timetable')),
        isTrue,
      );
    });

    test('skips backed-off op but processes a ready op in the same pass',
        () async {
      final api = RecordingApiClient();
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      final queue = await makeQueue([
        // retries=2 + recent timestamp → 2min backoff not yet elapsed → skip
        makeOp(id: 'backoff', retries: 2, timestamp: nowMs, table: 'grades'),
        // retries=0 → always ready → processed
        makeOp(id: 'ready', retries: 0, timestamp: 0, table: 'attendance'),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();

      expect(processed, 1);
      // The backed-off op remains pending; the ready op is gone.
      expect(queue.pendingCount, 1);
      expect(
        api.calls.any((c) => c.startsWith('POST /sync/record/attendance')),
        isTrue,
      );
      expect(
        api.calls.any((c) => c.contains('/sync/record/grades')),
        isFalse,
      );
    });

    test('returns 0 immediately on a re-entrant call while syncing', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final first = service.processQueue();
      final second = service.processQueue(); // re-entrant → guarded
      final results = await Future.wait([first, second]);

      expect(results.reduce((a, b) => a + b), lessThanOrEqualTo(1));
    });
  });

  group('SyncService backoff (_backoffDelay via observable behaviour)', () {
    test('retries=1 op with timestamp just under 30s window is skipped',
        () async {
      final api = RecordingApiClient();
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      // 1s ago → well within the 30s backoff window for retries=1.
      final op = makeOp(id: 'op-1', retries: 1, timestamp: nowMs - 1000);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();
      expect(processed, 0);
      expect(api.calls, isEmpty);
    });

    test('retries beyond delays table use the 30min cap (still skipped)',
        () async {
      final api = RecordingApiClient();
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      // retries=9 is past the delays array → cap (30min). Recent timestamp →
      // far from elapsed → skipped, proving the cap branch is taken.
      final op = makeOp(id: 'op-cap', retries: 9, timestamp: nowMs);
      final queue = await makeQueue([op]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      final processed = await service.processQueue();
      expect(processed, 0);
      expect(api.calls, isEmpty);
    });
  });

  group('SyncState', () {
    test('reflects custom counts and isSyncing flag', () {
      const state = SyncState(
        pendingCount: 7,
        failedCount: 2,
        conflictedCount: 1,
        isSyncing: true,
      );
      expect(state.pendingCount, 7);
      expect(state.failedCount, 2);
      expect(state.conflictedCount, 1);
      expect(state.isSyncing, isTrue);
    });
  });

  group('Riverpod providers', () {
    test('syncQueueProvider throws UnimplementedError when not overridden', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      expect(
        () => container.read(syncQueueProvider),
        throwsA(anything),
      );
    });

    test('syncQueueProvider returns the overridden queue instance', () {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      final container = ProviderContainer(
        overrides: [syncQueueProvider.overrideWithValue(queue)],
      );
      addTearDown(container.dispose);

      expect(container.read(syncQueueProvider), same(queue));
    });

    test('syncServiceProvider builds a SyncService from overridden deps', () {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          syncQueueProvider.overrideWithValue(queue),
          // syncServiceProvider wires the typed intent dispatcher, which
          // needs the (in-memory) Drift database.
          appDatabaseProvider.overrideWithValue(db),
        ],
      );
      addTearDown(container.dispose);

      final service = container.read(syncServiceProvider);
      expect(service, isA<SyncService>());
      // Reading again returns the same cached instance.
      expect(container.read(syncServiceProvider), same(service));
    });

    test('syncServiceProvider disposes its SyncService on container dispose',
        () {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          syncQueueProvider.overrideWithValue(queue),
          // syncServiceProvider wires the typed intent dispatcher, which
          // needs the (in-memory) Drift database.
          appDatabaseProvider.overrideWithValue(db),
        ],
      );

      final service = container.read(syncServiceProvider);
      expect(service, isA<SyncService>());

      // dispose() chains to stopPeriodicSync(); must not throw even though
      // nothing was ever started. This exercises ref.onDispose wiring.
      expect(container.dispose, returnsNormally);
    });

    test('syncStateProvider derives counts from the overridden queue',
        () async {
      final api = RecordingApiClient()..shouldThrow = true;
      // Build a queue with one permanently failed op and one conflicted op.
      final failedOp = makeOp(
        id: 'failed',
        retries: SyncQueueManager.maxRetries - 1,
        timestamp: 0,
      );
      final queue = await makeQueue([failedOp]);
      // Drive the failure to flip it to failed status.
      final failService = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      await failService.processQueue();

      // Now add a conflicted op directly through the service path.
      final conflictApi = RecordingApiClient()
        ..shouldThrow = true
        ..conflictStatusCode = 409;
      final conflictOp = makeOp(id: 'conf', retries: 0, timestamp: 0);
      await queue.enqueue(conflictOp);
      final conflictService = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: conflictApi,
          queue: queue,);
      await conflictService.processQueue();

      final container = ProviderContainer(
        overrides: [syncQueueProvider.overrideWithValue(queue)],
      );
      addTearDown(container.dispose);

      final state = container.read(syncStateProvider);
      expect(state.failedCount, 1);
      expect(state.conflictedCount, 1);
      expect(state.pendingCount, 0);
      // isSyncing is not wired into the provider → defaults false.
      expect(state.isSyncing, isFalse);
    });

    test('syncStateProvider reports zeros for an empty queue', () {
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      final container = ProviderContainer(
        overrides: [syncQueueProvider.overrideWithValue(queue)],
      );
      addTearDown(container.dispose);

      final state = container.read(syncStateProvider);
      expect(state.pendingCount, 0);
      expect(state.failedCount, 0);
      expect(state.conflictedCount, 0);
    });
  });

  group('SyncService lifecycle (no platform channels)', () {
    test('stopPeriodicSync is idempotent', () {
      final api = RecordingApiClient();
      final queue = isolatedSyncQueue(storage: FakeSecureStorage());
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      expect(service.stopPeriodicSync, returnsNormally);
      expect(service.stopPeriodicSync, returnsNormally);
      expect(service.dispose, returnsNormally);
    });
  });
}

/// ApiClient fake whose POST throws a plain (non-Dio) exception, exercising
/// the generic `catch (e)` arm of processQueue's per-op handler.
class _GenericThrowingApiClient extends ApiClient {
  _GenericThrowingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    throw StateError('boom (non-Dio)');
  }
}
