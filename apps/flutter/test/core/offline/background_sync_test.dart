import 'dart:ui' show IsolateNameServer;

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:drift/native.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

/// A queued offline file-upload op, exactly as
/// `FileUploadService._queueForLater` enqueues it.
SyncOperation _uploadOp({String id = 'upload_1'}) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: '/cache/img_$id.jpg',
      tenantId: '',
      // A path that does not exist on disk: replayQueued raises a
      // FileUploadNonRetryableException (cache evicted) WITHOUT network, so the
      // op dead-letters deterministically (isolate-friendly, no host I/O).
      data: {'filePath': '/cache/does_not_exist_$id.jpg', 'context': 'message'},
    );

/// Records every POST so the test can assert the flush hit /sync/record.
class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());
  final List<String> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    // POST /messages replies with the created message row (the repository
    // parses it); other endpoints don't read the body in these tests.
    final body = path == '/messages'
        ? <String, dynamic>{
            'data': {
              'id': 'srv-msg-1',
              'conversationId': 'conv-1',
              'sender': {'id': 'u-1'},
              'content': 'hello',
              'createdAt': '2026-07-10T12:00:00.000Z',
            },
          }
        : path == '/conversations'
            ? <String, dynamic>{'id': 'conversation-server'}
            : null;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T?,
    );
  }
}

class _CredentialUnavailableStorage extends FakeSecureStorage {
  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) {
    throw PlatformException(code: 'errSecInteractionNotAllowed');
  }
}

class _LegacyOnlyStorage extends FakeSecureStorage {
  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    return iOptions?.accessibility == KeychainAccessibility.unlocked
        ? 'legacy-value'
        : null;
  }
}

class _QueueReadFailureStorage extends FakeSecureStorage {
  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) {
    if (key == SyncQueuePersistence.storageKey) {
      throw StateError('queue storage unavailable');
    }
    return super.read(
      key: key,
      iOptions: iOptions,
      aOptions: aOptions,
      lOptions: lOptions,
      webOptions: webOptions,
      mOptions: mOptions,
      wOptions: wOptions,
    );
  }
}

/// A queued offline chat-message op, exactly as MessageOfflineQueue enqueues
/// it (replayed via POST /messages — the backend rejects `messages` on the
/// generic /sync/record endpoint).
SyncOperation _messageOp() => SyncOperation(
      id: 'msg_op_1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'client-msg-1',
      tenantId: '',
      data: {
        'conversationId': 'conv-1',
        'content': 'hello',
        'clientMessageId': 'client-msg-1',
        'contentType': 'text',
      },
    );

SyncOperation _conversationOp() => SyncOperation(
      id: 'conversation_local_1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'direct:recipient-1',
      tenantId: '',
      data: {
        'offlineAction': 'createConversation',
        'participantIds': ['recipient-1'],
        'type': 'direct',
      },
    );

SyncOperation _incidentOp() => SyncOperation(
      id: 'incident_local_1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'security_incident:incident-1',
      tenantId: '',
      data: const {
        offlineActionKey: createSecurityIncidentOfflineAction,
        'id': '018f7777-7777-4777-8777-777777777777',
        'incident_type': 'Theft',
        'severity': 'high',
        'title': 'Stolen bike',
        'description': 'Bike missing',
        'location': 'Parking Lot',
        'occurred_at': '2026-08-10T09:15:00.000Z',
      },
    );

void main() {
  Future<AppDatabase> openMemoryDatabase() async =>
      AppDatabase(NativeDatabase.memory());

  test('shared iOS keychain policy supports locked-device background reads',
      () {
    expect(
      appSecureStorage.iOptions.accessibility,
      KeychainAccessibility.first_unlock_this_device,
    );
  });

  test('credential-unavailable background task is reported as failed',
      () async {
    expect(
      await runBackgroundSyncTask(
        storage: _CredentialUnavailableStorage(),
        databaseFactory: openMemoryDatabase,
      ),
      isFalse,
    );
  });

  test('an unmigrated legacy session is not reported as an empty success',
      () async {
    expect(
      await runBackgroundSyncTask(
        storage: _LegacyOnlyStorage(),
        databaseFactory: openMemoryDatabase,
      ),
      isFalse,
    );
  });

  test('background task retires its coordinator before the engine returns',
      () async {
    const lockName = 'brightpath.sync-queue.mutex.v1';
    IsolateNameServer.removePortNameMapping(lockName);
    addTearDown(() => IsolateNameServer.removePortNameMapping(lockName));
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'user-1')
      ..seed(syncTenantIdKey, 'tenant-1');

    expect(IsolateNameServer.lookupPortByName(lockName), isNull);
    expect(
      await runBackgroundSyncTask(
        storage: storage,
        databaseFactory: openMemoryDatabase,
      ),
      isTrue,
    );
    expect(
      IsolateNameServer.lookupPortByName(lockName),
      isNull,
      reason: 'WorkManager destroys this engine as soon as the Future resolves',
    );
  });

  test('background failure also retires a coordinator created during init',
      () async {
    const lockName = 'brightpath.sync-queue.mutex.v1';
    IsolateNameServer.removePortNameMapping(lockName);
    addTearDown(() => IsolateNameServer.removePortNameMapping(lockName));
    final storage = _QueueReadFailureStorage()
      ..seed(syncUserIdKey, 'user-1')
      ..seed(syncTenantIdKey, 'tenant-1');

    expect(
      await runBackgroundSyncTask(
        storage: storage,
        databaseFactory: openMemoryDatabase,
      ),
      isFalse,
    );
    expect(IsolateNameServer.lookupPortByName(lockName), isNull);
  });

  test('runQueueFlush returns 0 and posts nothing for an empty queue',
      () async {
    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: FakeSecureStorage());

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 0);
    expect(api.posts, isEmpty);
  });

  test('runQueueFlush drains a persisted chat message canonically', () async {
    final storage = FakeSecureStorage();
    // Seed a pending chat-message op, then persist it.
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(
      SyncOperation(
        id: 'msg-1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'conversation-1',
        tenantId: 'tenant-1',
        userId: '',
        data: const {
          'conversationId': 'conversation-1',
          'content': 'Ran out of chalk',
          'clientMessageId': 'msg-1',
        },
      ),
    );

    // A fresh manager reading the same storage — exactly what the background
    // isolate constructs.
    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(api.posts, ['/messages']);
    expect(processed, 1);
  });

  // R6-02 + R4-44: the background isolate replays a queued `file_uploads` op via
  // the auto-built FileUploadReplay (never null-crashes, never POSTs to the
  // rejected generic endpoint). When the source file was evicted, the op is
  // DEAD-LETTERED to `failed` (so it surfaces on the failed-sync banner) rather
  // than being silently dropped — the lost attachment is never invisible.
  test(
      'runQueueFlush dead-letters a file_uploads op with an evicted source — '
      'no crash, no generic POST, no silent drop', () async {
    final storage = FakeSecureStorage();
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(_uploadOp());

    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    // Source missing → non-retryable → dead-lettered, NOT completed/dropped.
    expect(processed, 0, reason: 'a non-retryable upload is not "processed"');
    expect(
      queue.failedCount,
      1,
      reason: 'evicted-source upload must dead-letter, not vanish',
    );
    expect(queue.pendingCount, 0);
    expect(queue.all, hasLength(1), reason: 'op survives as a dead-letter');
    // It must NOT have been POSTed to the generic sync endpoint (backend 400s).
    expect(
      api.posts.any((p) => p.contains('file_uploads')),
      isFalse,
      reason: 'file_uploads must never hit /sync/record',
    );
  });

  // The background isolate previously built SyncService WITHOUT a message
  // replay, so a queued `messages` op hit `_messageReplay!` (null), burned a
  // retry every 15-minute background cycle and was permanently failed even
  // though the send would have succeeded. The flush now auto-builds a replay
  // that re-runs the idempotent POST /messages.
  test(
      'runQueueFlush replays a queued messages op via POST /messages — '
      'no null-crash, no generic /sync/record POST', () async {
    final storage = FakeSecureStorage();
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(_messageOp());

    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 1);
    expect(api.posts, contains('/messages'));
    expect(
      api.posts.any((p) => p.contains('/sync/record/messages')),
      isFalse,
      reason: 'the backend rejects messages on the generic sync endpoint',
    );
    expect(queue.failedCount, 0);
    expect(queue.pendingCount, 0);
  });

  test('background flush replays an offline conversation create', () async {
    final storage = FakeSecureStorage();
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(_conversationOp());
    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 1);
    expect(api.posts, contains('/conversations'));
    expect(queue.all.single.status, SyncStatus.committed);
  });

  test('background flush replays an offline security incident', () async {
    final storage = FakeSecureStorage();
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(_incidentOp());
    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final processed = await runQueueFlush(api: api, queue: queue);

    expect(processed, 1);
    expect(api.posts, contains('/security-ops/incidents'));
    expect(queue.all.single.status, SyncStatus.committed);
  });

  test('runQueueFlush honours an explicitly supplied uploadReplay', () async {
    final storage = FakeSecureStorage();
    final seed = isolatedSyncQueue(storage: storage);
    await seed.init();
    await seed.enqueue(_uploadOp());

    final api = _RecordingApi();
    final queue = isolatedSyncQueue(storage: storage);

    final replayed = <SyncOperation>[];
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      uploadReplay: (op) async => replayed.add(op),
    );

    expect(processed, 1);
    expect(replayed, hasLength(1));
    expect(replayed.single.table, 'file_uploads');
  });
}
