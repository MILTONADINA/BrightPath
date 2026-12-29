// ADR-012 F7 — a stale session generation authorizes nothing
// (NATIVE-SESSION-AC-003): the dispatch paths.
//
// Every queued intent records the session generation it was captured under
// (`SyncOperation.captureGeneration`, persisted in the OfflineOperationRecords
// `capture_generation` column). A drain dispatches an intent only while that
// generation equals the generation in the custody entry. After a
// same-principal re-login the generation changes while the principal/tenant
// fence keys stay identical, so the old intent moves to quarantine under its
// owner: retained, never sent, never re-bound (O10). A legacy row with no
// capture generation cannot prove which generation it belongs to, so it is
// quarantined too (fail closed).
//
// Both dispatch paths are proved here: the WorkManager drain (`runQueueFlush`,
// used by background_sync.dart) and the foreground dispatcher
// (`SyncService.processQueue`).

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

/// Records the endpoints the background flush posts to; no network is used.
class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());

  final posts = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: null,
    );
  }
}

String _sessionEntry(String refresh, String? generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      if (generation != null) 'bp_generation': generation,
    });

/// A queued chat message: a typed replay that dispatches while custody holds.
SyncOperation _messageOp() => SyncOperation(
      id: 'msg-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'conversation-1',
      tenantId: 'tenant-1',
      userId: 'teacher-a',
      data: const {
        'conversationId': 'conversation-1',
        'content': 'fever',
        'clientMessageId': 'msg-1',
      },
    );

Future<SyncQueueManager> _seededQueue(FakeSecureStorage storage) async {
  final queue = isolatedSyncQueue(storage: storage);
  await queue.init();
  await queue.enqueue(_messageOp());
  return queue;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7 the WorkManager drain does not dispatch, and quarantines, an '
      'intent captured before a same-principal re-login', () async {
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-A', 'gen-A'));
    final queue = await _seededQueue(storage);
    final queued = queue.pending.single;
    expect(queued.captureGeneration, 'gen-A');

    // The same principal signs in again: new provider session, new generation,
    // identical fence keys.
    storage.seed(
      nativeSessionPersistKey(),
      _sessionEntry('refresh-B', 'gen-B'),
    );

    final api = _RecordingApi();
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
      currentGeneration: () => persistedSessionGeneration(storage),
    );

    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 0);
    // Retained under its owner, with the generation it was captured under: it
    // is never dropped and never re-bound to the current one.
    expect(queue.all, hasLength(1));
    final kept = queue.quarantined.single;
    expect(kept.id, queued.id);
    expect(kept.captureGeneration, 'gen-A');
    expect(kept.userId, 'teacher-a');
    expect(kept.tenantId, 'tenant-1');
    expect(kept.data, queued.data);

    // The quarantine is durable, not an in-memory-only flag.
    final reopened = isolatedSyncQueue(storage: storage);
    await reopened.init();
    expect(reopened.pendingCount, 0);
    expect(reopened.quarantined.single.id, queued.id);
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003 control: the same WorkManager drain '
      'suppresses the row once the principal fence changes', () async {
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-b')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-B', 'gen-B'));
    final queue = await _seededQueue(storage);

    final api = _RecordingApi();
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
      currentGeneration: () => persistedSessionGeneration(storage),
    );

    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 1);
    expect(queue.quarantinedCount, 0);
  });

  test(
      'ADR-012 F7 fail closed: a legacy row with no capture generation is '
      'quarantined, never dispatched', () async {
    // The intent is captured while the custody entry predates generations.
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-A', null));
    final queue = await _seededQueue(storage);
    expect(queue.pending.single.captureGeneration, isEmpty);

    // The next sign-in writes a generation. The legacy row still cannot prove
    // which generation it belongs to, so it may not dispatch.
    storage.seed(
      nativeSessionPersistKey(),
      _sessionEntry('refresh-B', 'gen-B'),
    );

    final api = _RecordingApi();
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
      currentGeneration: () => persistedSessionGeneration(storage),
    );

    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 0);
    expect(queue.quarantined.single.captureGeneration, isEmpty);
  });

  test(
      'ADR-012 F7 the foreground dispatcher (SyncService.processQueue) '
      'quarantines an intent captured under the earlier generation', () async {
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-A', 'gen-A'));
    final queue = await _seededQueue(storage);
    final queued = queue.pending.single;

    storage.seed(
      nativeSessionPersistKey(),
      _sessionEntry('refresh-B', 'gen-B'),
    );

    final api = _RecordingApi();
    final service = SyncService(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
      currentGeneration: () => persistedSessionGeneration(storage),
      messageReplay: (op) async => api.post<void>('/messages', data: op.data),
    );
    final processed = await service.processQueue();
    service.dispose();

    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 0);
    expect(queue.quarantined.single.id, queued.id);
  });
}
