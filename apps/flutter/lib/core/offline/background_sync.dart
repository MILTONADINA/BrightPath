import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:workmanager/workmanager.dart';

import '../../features/messaging/data/message_replay.dart' show MessageReplay;
import '../../features/messaging/data/message_replay_dispatch.dart';
import '../../features/messaging/repositories/messages_repository.dart';
import '../../features/security/data/observation_replay.dart';
import '../../features/security/data/round_observation_api.dart';
import '../../features/security/data/security_api.dart';
import '../../features/transport/data/transport_api.dart';
import '../api/api_client.dart';
import '../auth/app_secure_storage.dart';
import '../auth/native_session_isolate_mutex.dart';
import '../auth/native_unbound_session.dart';
import '../auth/refresh_only_session.dart';
import '../auth/sync_session_fence.dart';
import '../database/app_database.dart';
import '../services/file_upload_service.dart';
import 'background_legacy_fence.dart';
import 'background_task_outcome.dart';
import 'intent/device_key_intent_sealer.dart';
import 'intent/intent_dispatcher.dart';
import 'intent/intent_release_gate.dart';
import 'intent/intent_sealer.dart';
import 'intent/intent_session_dispatcher.dart';
import 'sync_queue.dart';
import 'sync_queue_drift_store.dart';
import 'sync_queue_isolate_lock.dart';
import 'sync_service.dart';

/// Unique name + tag for the periodic background-sync task.
const backgroundSyncTaskName = 'brightpath.backgroundSync';
const backgroundSyncTaskTag = 'brightpath-sync';

/// Flushes the offline queue once. Pure and dependency-injected so it can be
/// unit-tested and reused by both the foreground [SyncService] and the
/// background isolate. Returns the number of operations processed.
///
/// R6-02: the [SyncService] MUST be built with an [uploadReplay] so queued
/// `file_uploads` ops are replayed via the real presigned protocol instead of
/// null-crashing on `_uploadReplay!` and being burned to permanent `failed`.
/// The same applies to [messageReplay] for queued `messages` ops (the backend
/// excludes `messages` from /sync/record; replay must re-run POST /messages) —
/// without it, a chat message queued offline burned a retry on every 15-min
/// background cycle until it was permanently failed, even though the send
/// would have succeeded. When either is omitted, one is built here from
/// [api]/[queue] (the background isolate has no Riverpod scope), mirroring
/// the foreground wiring.
Future<int> runQueueFlush({
  required ApiClient api,
  required SyncQueueManager queue,
  CurrentUserIdProvider? currentUserId,
  CurrentTenantIdProvider? currentTenantId,
  CurrentGenerationProvider? currentGeneration,
  FileUploadReplay? uploadReplay,
  MessageReplay? messageReplay,
  SecurityObservationReplay? observationReplay,
  IntentDispatcher? intentDispatcher,
}) async {
  await queue.init();
  // ADR-012 F7: typed intents drain even when the legacy queue is empty.
  if (queue.pendingCount == 0 && intentDispatcher == null) return 0;
  final service = SyncService(
    api: api,
    queue: queue,
    currentUserId: currentUserId,
    currentTenantId: currentTenantId,
    // ADR-012 F7: a job firing after a re-login must not dispatch work
    // captured under the earlier session generation.
    currentGeneration: currentGeneration,
    // WorkManager runs outside an interactive account-recovery flow;
    // unknown-owner legacy writes must never be guessed onto the active account.
    allowLegacyUnownedOperations: false,
    uploadReplay: uploadReplay ?? _backgroundUploadReplay(api, queue),
    messageReplay: messageReplay ?? _backgroundMessageReplay(api),
    observationReplay:
        observationReplay ?? buildObservationReplay(RoundObservationApi(api)),
    intentDispatcher: intentDispatcher,
  );
  return service.processQueue();
}

/// Builds a message replay for the background isolate (no ProviderScope):
/// re-issues the idempotent POST /messages send with the queued op's own
/// clientMessageId, exactly like the foreground messageReplayProvider.
MessageReplay _backgroundMessageReplay(ApiClient api) {
  final repo = MessagesRepository(api);
  return (op) async {
    await replayMessageChannelOperation(
      repo,
      op,
      createIncident: SecurityApi(api).createIncident,
      transportCapture: (queued) => TransportApi(api).send(queued),
    );
  };
}

/// Builds an upload replay for the background isolate (no ProviderScope). The
/// background task runs under a `NetworkType.connected` constraint and
/// [FileUploadService.replayQueued] performs the upload directly (it never
/// consults `isOnline`), so a constant-online provider is correct here.
FileUploadReplay _backgroundUploadReplay(
  ApiClient api,
  SyncQueueManager queue,
) {
  final service = FileUploadService(
    apiClient: api,
    isOnline: () => true,
    syncQueue: queue,
  );
  return service.replayQueued;
}

/// WorkManager entry point. Runs in a background isolate when the OS fires the
/// periodic task — even while the app is killed — so offline writes still sync
/// without the user reopening the app. Builds a storage-backed [ApiClient] (JWT
/// read from secure storage by the auth interceptor) and [SyncQueueManager],
/// then flushes. Never throws: a failure simply leaves the ops queued for the
/// next period.
Future<bool> runBackgroundSyncTask({
  FlutterSecureStorage storage = appSecureStorage,
  Future<AppDatabase> Function()? databaseFactory,
  ApiClient? api,
  Dio? intentDio,
  IntentReleaseGate gate = const IntentReleaseGate.disabled(),
  IntentPayloadSealer sealer = const DeviceKeyIntentSealer(),
}) async {
  AppDatabase? database;
  try {
    final opened = database = await (databaseFactory ?? AppDatabase.open)();
    return await reportBackgroundTaskOutcome(
      () async {
        // F-008: fence the background drain to the user whose session is current
        // in secure storage. Signed out → no key → drain paused.
        final userId = await storage.read(key: syncUserIdKey);
        final tenantId = await storage.read(key: syncTenantIdKey);
        await rejectHiddenLegacyFence(storage, userId, tenantId);
        if (await purgeUnboundCredentialIn(storage)) return;
        final client = api ?? ApiClient(storage: storage);
        // ADR-012 F7: typed intents drain under the stored partition and the
        // stored generation, the same fences the foreground drain applies.
        final partition = await storedSessionPartition(storage);
        await runQueueFlush(
          api: client,
          queue: driftSyncQueue(opened, legacyStorage: storage),
          currentUserId: () => userId,
          currentTenantId: () => tenantId,
          currentGeneration: () => persistedSessionGeneration(storage),
          intentDispatcher: sessionIntentDispatcher(
            database: opened,
            dio: intentDio ?? client.dio,
            partition: () => partition,
            generation: () => persistedSessionGeneration(storage),
            gate: gate,
            sealer: sealer,
          ),
        );
      },
      onError: (error) => debugPrint('[background-sync] flush failed: $error'),
    );
  } finally {
    // WorkManager destroys this engine when the task returns. Retire the
    // coordinators it registered — the queue mutex, and the session mutex it
    // took if it refreshed first — so no name points at a dead port.
    await SyncQueueIsolateLock.retireOwnedCoordinatorForEngineShutdown();
    await NativeSessionIsolateMutex.retireOwnedCoordinator();
    await database?.close();
  }
}

@pragma('vm:entry-point')
void syncCallbackDispatcher() {
  Workmanager().executeTask((task, inputData) => runBackgroundSyncTask());
}

/// Initializes WorkManager and registers the periodic background sync (~15 min,
/// the Android minimum), constrained to run only when connected. Call once at
/// startup, deferred after the first frame. Safe to call repeatedly
/// (ExistingPeriodicWorkPolicy.keep). On platforms/builds without WorkManager
/// support this is a best-effort no-op (errors are swallowed).
Future<void> registerBackgroundSync({Workmanager? workmanager}) async {
  final wm = workmanager ?? Workmanager();
  try {
    await wm.initialize(syncCallbackDispatcher);
    await wm.registerPeriodicTask(
      backgroundSyncTaskName,
      backgroundSyncTaskName,
      tag: backgroundSyncTaskTag,
      frequency: const Duration(minutes: 15),
      constraints: Constraints(networkType: NetworkType.connected),
      existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
    );
  } catch (e) {
    debugPrint('[background-sync] registration skipped: $e');
  }
}
