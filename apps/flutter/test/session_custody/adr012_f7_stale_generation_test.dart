// ADR-012 F7 — a stale session generation authorizes nothing
// (NATIVE-SESSION-AC-003).
//
// Falsifier: "After re-login, send a queued intent, a WorkManager job, a push
// wake-up and a deep link from the old generation. Fail if any dispatches."
//
// Proved here against lib/: the legacy SyncQueue fence
// (queuedIntentMayDispatch) and the WorkManager drain (runQueueFlush) refuse
// and quarantine an intent captured under an earlier generation, and still
// dispatch one captured under the current generation.
//
// NOT_PROVEN: the typed-intent path. CapturedAuthority and the OfflineIntents
// row record no session generation, so a typed intent captured before a
// same-principal re-login is still dispatched.

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/session_generation_fence.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';
import '../helpers/fake_secure_storage.dart';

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

SyncOperation _visit() => SyncFieldPayloads.clinicVisitOp(
      visitId: 'v1',
      studentId: 's1',
      complaint: 'fever',
      tenantId: 'tenant-1',
      userId: 'teacher-a',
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
  final queue = SyncQueueManager(storage: storage);
  await queue.init();
  await queue.enqueue(_visit());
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
  );
  return (queue, api, processed);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7: queuedIntentMayDispatch allows only the capture generation; '
      'a stale or missing capture generation is refused', () {
    final current = _visit().copyWith(captureGeneration: 'gen-A');
    expect(queuedIntentMayDispatch(current, 'gen-A'), isTrue);
    // Negative cases.
    expect(queuedIntentMayDispatch(current, 'gen-B'), isFalse);
    expect(queuedIntentMayDispatch(_visit(), 'gen-B'), isFalse);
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
    'NOT_PROVEN ADR-012 F7: typed intents (CapturedAuthority and the '
    'OfflineIntents row) record no session generation, so a typed intent '
    'captured before a same-principal re-login is still dispatched',
    () async {
      final stack = CustodyStack(backend: backendUnreachable);
      await stack.capture();
      await stack.storage.write(
        key: nativeSessionPersistKey(),
        value: withSessionGeneration(adapterValue('new-refresh'), 'gen-B'),
      );
      stack.authority.adoptSession(session('teacher-a', 'access-2'));
      stack.backend.respond = batchReplying('COMMITTED');
      await stack.dispatcher.drain();
      // ADR-012 F7 requires the stale-generation intent not to dispatch.
      // Fails today: the intent commits under the new session.
      expect(stack.batchSends, 0);
      expect(
        (await stack.intents()).single.state,
        isNot(IntentState.committed),
      );
    },
    skip: 'ADR-012 F7 typed-intent generation fence is absent from lib/: '
        'CapturedAuthority (lib/core/offline/intent/intent_record.dart) has '
        'no generation field',
  );
}
