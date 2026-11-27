// ADR-012 F7 — stale generation authorizes nothing at any entry point
// (NATIVE-SESSION-AC-003), for every typed intent kind the offline queue
// supports.
//
// Every queued intent records the session generation it was captured under
// (`SyncOperation.captureGeneration`, the OfflineOperationRecords
// `capture_generation` column) and each drain compares it with the generation
// in the custody entry (`session_generation_fence.dart`). This file proves the
// fence at the four entry points ADR-012 names:
//
//   1. a queued intent drain — the deferred startup foreground drain
//      (`app_bootstrap.deferredInit` builds it through
//      `bootstrapStartupSyncService`, whose generation resolver defaults to
//      the custody entry);
//   2. the WorkManager job — `runQueueFlush`, the drain
//      `runBackgroundSyncTask` runs in the background isolate;
//   3. a push wake-up — `handleBackgroundMessage` plus
//      `wakeEventFeedFromPush`;
//   4. a deep link — the `NotificationRouter` destination a tap resolves to.
//
// Push wake-ups and deep links carry no credentials (ADR-012 7.8): they can ask
// the app to reconcile, never authorize a dispatch, and a payload's own
// generation/tenant claims are not authority. Each case therefore also runs the
// dispatch the entry point hands work to and requires it to quarantine the row
// instead of sending it.
//
// The typed kinds are the closed set the queue replays through a typed path
// (`legacy_replay_gate.dart`): clinic-visit create, chat message, file upload,
// security observation and the configured attendance commit. The generic
// `/sync/record` create/update/delete path is not one of them: no release
// profile enables it and `allowLegacyUnownedOperations` is false in every
// drain, so it is locked before any network call.
//
// Every kind is proved dispatchable first (control under the current
// generation), so a passing stale case cannot be a different lock — a missing
// replay or the legacy profile gate — wearing the fence's clothes.

import 'dart:async';
import 'dart:convert';

import 'package:brightpath/app_bootstrap.dart' show bootstrapStartupSyncService;
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:brightpath/core/notifications/push_background_handler.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/services/file_upload_queue_operation.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

const _tenant = 'tenant-1';
const _principal = 'teacher-a';
const _genA = 'gen-A';
const _genB = 'gen-B';

const _visitId = '3f2b8c1e-6a4d-4b7e-9c2a-1d5e8f0a2b3c';
const _studentId = '7c9e1d3a-2b4f-4a6c-8d5e-0f1a2b3c4d5e';
const _roundId = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const _observationId = '6b5a4c3d-2e1f-4a0b-9c8d-7e6f5a4b3c2d';
const _commitSessionId = '9e8d7c6b-5a49-4382-9170-a1b2c3d4e5f6';
const _commitIntentId = '0f1e2d3c-4b5a-4968-8776-5a4b3c2d1e0f';
const _policyVersionId = '5d6c7b8a-9f0e-4d1c-8b2a-3f4e5d6c7b8a';
const _learnerId = '2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f';

/// One typed intent kind the queue replays through its typed path.
final class _Kind {
  const _Kind(this.name, this.build, {required this.deepLinkRoute});
  final String name;
  final SyncOperation Function() build;
  final String deepLinkRoute;
}

final _kinds = <_Kind>[
  _Kind(
    'clinic_visits.create',
    () => SyncFieldPayloads.clinicVisitOp(
      visitId: _visitId,
      studentId: _studentId,
      complaint: 'fever',
      tenantId: _tenant,
      userId: _principal,
    ),
    deepLinkRoute: '/clinic',
  ),
  _Kind(
    'messages.create',
    () => SyncOperation(
      id: 'msg-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'conversation-1',
      tenantId: _tenant,
      userId: _principal,
      data: const {'client_message_id': 'msg-1', 'body': 'Ran out of chalk'},
    ),
    deepLinkRoute: '/messages',
  ),
  _Kind(
    'file_uploads.create',
    () => FileUploadQueueOperation.build(
      filePath: '/nonexistent/attachment.jpg',
      tenantId: _tenant,
      userId: _principal,
    ),
    deepLinkRoute: '/messages',
  ),
  _Kind(
    'security_round_observations.create',
    () => SecurityObservationOperation.build(
      owner: SyncOwnerScope.require(tenantId: _tenant, userId: _principal),
      roundId: _roundId,
      observationId: _observationId,
      checkpoint: 'Main gate',
      capturedAt: DateTime.utc(2026, 11, 20, 8),
      locationPresent: true,
      status: 'clear',
    ),
    deepLinkRoute: '/security',
  ),
  _Kind(
    'attendance_configured_commits.create',
    () => attendanceConfiguredCommitOperation(
      sessionId: _commitSessionId,
      intentId: _commitIntentId,
      baseRosterVersion: 1,
      policyVersionId: _policyVersionId,
      marks: const {_learnerId: 'PRESENT'},
      tenantId: _tenant,
      userId: _principal,
    ),
    deepLinkRoute: '/attendance',
  ),
];

String _sessionEntry(String refresh, String? generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      if (generation != null) 'bp_generation': generation,
    });

/// The typed replay boundary of each kind. Records instead of using the
/// network; the fence decides whether a replay is ever called.
final class _Replays {
  final List<String> calls = <String>[];

  Future<void> message(SyncOperation op) async => calls.add('message:${op.id}');
  Future<void> upload(SyncOperation op) async => calls.add('upload:${op.id}');
  Future<void> observation(SyncOperation op) async =>
      calls.add('observation:${op.id}');
}

/// Records every transport call the drains make; no network is used.
final class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());

  final List<String> requests = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    requests.add('POST $path');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    requests.add('PATCH $path');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    requests.add('DELETE $path');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<void>> commitConfiguredSession(
    String sessionId,
    CommitConfiguredSessionDto commit,
  ) async {
    requests.add('COMMIT $sessionId');
    return Response<void>(
      requestOptions: RequestOptions(path: '/$sessionId'),
      statusCode: 201,
    );
  }

  /// The canonical "no committed register yet" answer: every commit is
  /// attempted, then left unconfirmed (typed indeterminate, never a blind
  /// resend). That is enough to prove the replay was reached.
  @override
  Future<Response<AttendanceCommitReadControllerCommitted200Response>>
      readCommittedSession(String sessionId) async {
    requests.add('COMMITTED-READ $sessionId');
    throw DioException(
      requestOptions: RequestOptions(path: '/$sessionId'),
      response: Response<Object?>(
        requestOptions: RequestOptions(path: '/$sessionId'),
        statusCode: 404,
        data: const {'code': 'ATTENDANCE_COMMIT_NOT_FOUND'},
      ),
    );
  }
}

final class _Env {
  _Env(this.storage, this.queue, this.api, this.replays);
  final FakeSecureStorage storage;
  final SyncQueueManager queue;
  final _RecordingApi api;
  final _Replays replays;

  bool get attempted => api.requests.isNotEmpty || replays.calls.isNotEmpty;
}

/// A queue holding one [kind] intent, captured under `gen-A`. A re-login of the
/// SAME principal and tenant replaces the generation with `gen-B` and leaves the
/// principal/tenant fence keys identical.
Future<_Env> _envWith({required _Kind kind, required bool relogin}) async {
  final storage = FakeSecureStorage()
    ..seed(syncUserIdKey, _principal)
    ..seed(syncTenantIdKey, _tenant)
    ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-A', _genA));
  final queue = isolatedSyncQueue(storage: storage);
  await queue.init();
  await queue.enqueue(kind.build());
  if (relogin) {
    storage.seed(
      nativeSessionPersistKey(),
      _sessionEntry('refresh-B', _genB),
    );
  }
  return _Env(storage, queue, _RecordingApi(), _Replays());
}

// ---------------------------------------------------------------------------
// The drains, wired exactly as production wires them.
// ---------------------------------------------------------------------------

/// Entry point 1: the deferred startup foreground drain
/// (`app_bootstrap.deferredInit` -> `bootstrapStartupSyncService`).
Future<void> _startupDrain(_Env env) async {
  final service = bootstrapStartupSyncService(
    api: env.api,
    queue: env.queue,
    currentUserId: () => env.storage.rawRead(syncUserIdKey),
    currentTenantId: () => env.storage.rawRead(syncTenantIdKey),
    currentGeneration: () => persistedSessionGeneration(env.storage),
    uploadReplay: env.replays.upload,
    messageReplay: env.replays.message,
    observationReplay: env.replays.observation,
  );
  await service.processQueue();
  service.dispose();
}

/// Entry point 2: the WorkManager job (`runBackgroundSyncTask` ->
/// `runQueueFlush`), including the generation resolver production passes.
Future<void> _workManagerDrain(_Env env) => runQueueFlush(
      api: env.api,
      queue: env.queue,
      currentUserId: () => env.storage.rawRead(syncUserIdKey),
      currentTenantId: () => env.storage.rawRead(syncTenantIdKey),
      currentGeneration: () => persistedSessionGeneration(env.storage),
      uploadReplay: env.replays.upload,
      messageReplay: env.replays.message,
      observationReplay: env.replays.observation,
    );

/// Entry point 3: a push wake-up. The background isolate handler must do
/// nothing, and the reconciliation drain the wake hands work to is fenced.
Future<void> _pushWakeUp(_Env env, _Kind kind) async {
  final drained = Completer<void>();
  configurePushEventFeedWake(() {
    unawaited(_workManagerDrain(env).whenComplete(drained.complete));
  });
  try {
    await handleBackgroundMessage(
      RemoteMessage(
        data: {
          'route': kind.deepLinkRoute,
          // Claims inside a push are never authority: this one names the
          // CURRENT generation and must still not authorize the old row.
          'bp_generation': _genB,
          'tenant_id': _tenant,
          'user_id': _principal,
        },
      ),
    );
    wakeEventFeedFromPush();
    await drained.future.timeout(const Duration(seconds: 10));
  } finally {
    configurePushEventFeedWake(() {});
  }
}

/// Entry point 4: a deep link. The Router resolves the destination (presentation
/// only, no credentials), and the destination reconciles through the fenced
/// drain.
Future<void> _deepLink(_Env env, _Kind kind) async {
  final destination = NotificationRouter.resolve({
    'route': kind.deepLinkRoute,
    'bp_generation': _genB,
    'tenant_id': _tenant,
  });
  expect(
    destination,
    isNotNull,
    reason: 'the deep-link destination must resolve',
  );
  await _startupDrain(env);
}

void _expectDispatched(_Env env, String label) {
  expect(
    env.attempted,
    isTrue,
    reason: '$label must dispatch under the current generation, otherwise the '
        'stale case proves the fence only by accident',
  );
  expect(env.queue.quarantinedCount, 0, reason: '$label stays dispatchable');
}

void _expectFenced(_Env env, _Kind kind, String entryPoint) {
  expect(
    env.api.requests,
    isEmpty,
    reason: '$entryPoint sent the ${kind.name} intent captured under $_genA: '
        '${env.api.requests}',
  );
  expect(
    env.replays.calls,
    isEmpty,
    reason:
        '$entryPoint replayed the ${kind.name} intent captured under $_genA',
  );
  expect(
    env.queue.pendingCount,
    0,
    reason: '$entryPoint retired the stale row',
  );
  final kept = env.queue.quarantined.single;
  expect(kept.captureGeneration, _genA);
  expect(kept.userId, _principal);
  expect(kept.tenantId, _tenant);
  expect(kept.data, isNotNull);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003 control: under the current generation '
      'every typed intent kind the queue supports dispatches', () async {
    for (final kind in _kinds) {
      final env = await _envWith(kind: kind, relogin: false);
      await _workManagerDrain(env);
      _expectDispatched(env, 'the WorkManager drain for ${kind.name}');
    }
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003 control: with the current generation '
      'the startup foreground drain dispatches (so the fence is what stops the '
      'stale rows)', () async {
    final env = await _envWith(kind: _kinds.first, relogin: false);
    await _startupDrain(env);
    _expectDispatched(env, 'the startup foreground drain');
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: the deferred startup foreground drain '
      'dispatches no typed intent kind captured under the old generation',
      () async {
    for (final kind in _kinds) {
      final env = await _envWith(kind: kind, relogin: true);
      await _startupDrain(env);
      _expectFenced(env, kind, 'the startup foreground drain');
    }
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: the WorkManager job dispatches no '
      'typed intent kind captured under the old generation', () async {
    for (final kind in _kinds) {
      final env = await _envWith(kind: kind, relogin: true);
      await _workManagerDrain(env);
      _expectFenced(env, kind, 'the WorkManager job');
    }
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a push wake-up dispatches no typed '
      'intent kind captured under the old generation', () async {
    for (final kind in _kinds) {
      final env = await _envWith(kind: kind, relogin: true);
      await _pushWakeUp(env, kind);
      _expectFenced(env, kind, 'a push wake-up');
    }
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003: a deep link from the old generation '
      'authorizes no typed intent kind at its destination', () async {
    for (final kind in _kinds) {
      final env = await _envWith(kind: kind, relogin: true);
      await _deepLink(env, kind);
      _expectFenced(env, kind, 'a deep link');
    }
  });
}
