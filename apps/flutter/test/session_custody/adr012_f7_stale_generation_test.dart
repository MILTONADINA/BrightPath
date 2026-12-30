// ADR-012 F7 — a stale session generation authorizes nothing
// (NATIVE-SESSION-AC-003).
//
// Falsifier: "After re-login, send a queued intent, a WorkManager job, a push
// wake-up and a deep link from the old generation. Fail if any dispatches."
//
// Proved here against lib/: the legacy SyncQueue fence
// (queuedIntentMayDispatch) and the WorkManager drain (runQueueFlush) refuse
// and quarantine an intent captured under an earlier generation, and still
// dispatch one captured under the current generation. The typed-intent path
// (IntentAuthor -> Drift IntentStore -> IntentDispatcher) stamps the capture
// generation on the stored row and fences it the same way, including a
// re-login that lands between planning and sending.

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/session_generation_fence.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';
import '../core/offline/intent/intent_test_support.dart';
import '../helpers/fake_secure_storage.dart';
import '../helpers/isolated_sync_queue.dart';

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

String _entry(String refresh, String generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      'bp_generation': generation,
    });

/// A queued chat message: a typed replay that dispatches while custody holds.
SyncOperation _message() => SyncOperation(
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

/// Captures one intent under gen-A, then the custody entry moves to
/// [currentGeneration] and the WorkManager drain runs.
Future<(SyncQueueManager, _RecordingApi, int)> _flushAfter(
  String currentGeneration,
) async {
  final storage = FakeSecureStorage()
    ..seed(syncUserIdKey, 'teacher-a')
    ..seed(syncTenantIdKey, 'tenant-1')
    ..seed(nativeSessionPersistKey(), _entry('refresh-A', 'gen-A'));
  final queue = isolatedSyncQueue(storage: storage);
  await queue.init();
  await queue.enqueue(_message());
  expect(queue.pending.single.captureGeneration, 'gen-A');
  storage.seed(
    nativeSessionPersistKey(),
    _entry('refresh-B', currentGeneration),
  );
  final api = _RecordingApi();
  final processed = await runQueueFlush(
    api: api,
    queue: queue,
    currentUserId: () => storage.rawRead(syncUserIdKey),
    currentTenantId: () => storage.rawRead(syncTenantIdKey),
    currentGeneration: () => persistedSessionGeneration(storage),
    messageReplay: (op) async => api.post<void>('/messages', data: op.data),
  );
  return (queue, api, processed);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7: queuedIntentMayDispatch allows only the capture generation; '
      'a stale or missing capture generation is refused', () {
    final current = _message().copyWith(captureGeneration: 'gen-A');
    expect(queuedIntentMayDispatch(current, 'gen-A'), isTrue);
    // Negative cases.
    expect(queuedIntentMayDispatch(current, 'gen-B'), isFalse);
    expect(queuedIntentMayDispatch(_message(), 'gen-B'), isFalse);
  });

  test(
      'ADR-012 F7: the WorkManager drain quarantines, and never sends, an '
      'intent captured before a same-principal re-login', () async {
    final (queue, api, processed) = await _flushAfter('gen-B');
    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 0);
    final kept = queue.quarantined.single;
    expect(kept.captureGeneration, 'gen-A');
    expect(kept.userId, 'teacher-a');
  });

  test(
      'ADR-012 F7: control — the same WorkManager drain dispatches an intent '
      'whose capture generation is still current', () async {
    final (queue, api, processed) = await _flushAfter('gen-A');
    expect(processed, 1);
    expect(api.posts, isNotEmpty);
    expect(queue.quarantinedCount, 0);
  });

  test(
      'ADR-012 F7: a typed intent stores its capture generation locally and '
      'never sends it to the server', () async {
    final stack = CustodyStack(storage: storageUnder('gen-A'));
    final intent = await stack.capture();
    expect(intent.captureGeneration, 'gen-A');
    final row = (await stack.db.select(stack.db.offlineIntents).get()).single;
    expect(row.capturedAuthority, contains('gen-A'));
    expect((await stack.intents()).single.captureGeneration, 'gen-A');
    expect(jsonEncode(intent.toWire()), isNot(contains('gen-A')));
  });

  test(
      'ADR-012 F7: a typed intent captured before a same-principal re-login '
      'is fenced, retained under its owner and never dispatched', () async {
    final stack = CustodyStack(
      backend: backendUnreachable,
      storage: storageUnder('gen-A'),
    );
    await stack.capture();
    await stack.reLogin('gen-B');
    stack.backend.respond = batchReplying('COMMITTED');
    final report = await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    final kept = (await stack.intents()).single;
    expect(kept.state, IntentState.changedAuthority);
    expect(kept.lastCode, intentStaleGenerationCode);
    expect(kept.captureGeneration, 'gen-A');
    expect(report.staleUndeliverable, 1);
    // A second drain still sends nothing.
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
  });

  test(
      'ADR-012 F7: a typed intent with no capture generation fails closed '
      'under a current generation', () async {
    // Captured under a legacy entry that carries no generation.
    final stack = CustodyStack();
    expect((await stack.capture()).captureGeneration, isNull);
    await stack.reLogin('gen-B');
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    expect((await stack.intents()).single.state, IntentState.changedAuthority);
  });

  test(
      'ADR-012 F7: control — a refresh that keeps the generation still '
      'dispatches the typed intent', () async {
    final stack = CustodyStack(storage: storageUnder('gen-A'));
    await stack.capture();
    await stack.storage.write(
      key: nativeSessionPersistKey(),
      value: withSessionGeneration(adapterValue('rotated-refresh'), 'gen-A'),
    );
    await stack.dispatcher.drain();
    expect(stack.batchSends, 1);
    expect((await stack.intents()).single.state, IntentState.committed);
  });

  test(
      'ADR-012 F7: a re-login between planning and sending sends nothing, '
      'and the next drain fences the intent', () async {
    final stack = CustodyStack(storage: storageUnder('gen-A'));
    await stack.capture();
    final reads = ['gen-A', 'gen-B'];
    final racing = IntentDispatcher(
      store: stack.store,
      transport: stack.transport,
      gate: gateAll,
      partition: () => stack.active,
      clock: () => stack.now,
      generation: () async => reads.length > 1 ? reads.removeAt(0) : reads[0],
    );
    await racing.drain();
    expect(stack.batchSends, 0);
    expect((await stack.intents()).single.state, IntentState.queued);
    await racing.drain();
    expect(stack.batchSends, 0);
    expect((await stack.intents()).single.state, IntentState.changedAuthority);
  });
}
