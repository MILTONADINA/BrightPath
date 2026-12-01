import 'core/api/api_client.dart';
import 'core/auth/refresh_only_session.dart';
import 'core/offline/intent/intent_dispatcher.dart' show IntentDispatcher;
import 'core/offline/sync_queue.dart';
import 'core/offline/sync_service.dart';
import 'core/services/file_upload_service.dart';
import 'features/messaging/data/message_replay.dart' show MessageReplay;
import 'features/messaging/data/message_replay_dispatch.dart';
import 'features/messaging/repositories/messages_repository.dart';
import 'features/security/data/security_api.dart';
import 'features/security/data/observation_replay.dart'
    show SecurityObservationReplay;
import 'features/transport/data/transport_api.dart';

/// R6-02: builds the `file_uploads` replay for the SyncService instance created
/// outside the Riverpod scope during deferred startup. Without it,
/// `SyncService._executeOperation` null-crashes on `_uploadReplay!` for a queued
/// `file_uploads` op, which `processQueue` burns to permanent `failed` — silently
/// dropping the attachment despite the "will retry when connected" promise.
///
/// [FileUploadService.replayQueued] runs the real 3-step presigned protocol
/// directly and never consults `isOnline`, so a constant-online provider is
/// correct here (mirrors `background_sync.dart`'s `_backgroundUploadReplay`).
FileUploadReplay bootstrapUploadReplay(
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

/// Builds the real queued-message replay for the startup foreground drain.
///
/// Without this, `_messageReplay!` throws on every 30-second drain and a message
/// typed offline reaches permanent `failed` instead of POSTing to `/messages`.
/// The queued `clientMessageId` is reused so a lost response remains idempotent.
MessageReplay bootstrapMessageReplay(ApiClient api) {
  final repository = MessagesRepository(api);
  return (op) async {
    await replayMessageChannelOperation(
      repository,
      op,
      createIncident: SecurityApi(api).createIncident,
      transportCapture: (queued) => TransportApi(api).send(queued),
    );
  };
}

/// The deferred startup foreground drain (`app_bootstrap.deferredInit`).
///
/// ADR-012 section 6 / F7 (NATIVE-SESSION-AC-003): this 30-second drain is one
/// of the three ways queued work reaches the network, so it is fenced on the
/// session generation exactly like the Riverpod drain
/// (`sync_service_providers.dart`) and the WorkManager drain
/// (`background_sync.dart`). Without the fence it dispatched work captured
/// under an earlier session generation after a same-principal re-login: the
/// principal/tenant fence keys are unchanged, so only the generation can tell
/// the two sessions apart.
///
/// Deny by default: [currentGeneration] defaults to the custody entry itself
/// (the only generation authority); a caller never passes `null`.
///
/// [uploadReplay], [messageReplay] and [observationReplay] default to the real
/// typed replays; they are parameters so the drain's contract is testable at
/// the boundary without a live backend.
SyncService bootstrapStartupSyncService({
  required ApiClient api,
  required SyncQueueManager queue,
  required String? Function() currentUserId,
  required String? Function() currentTenantId,
  CurrentGenerationProvider? currentGeneration,
  FileUploadReplay? uploadReplay,
  MessageReplay? messageReplay,
  SecurityObservationReplay? observationReplay,
  IntentDispatcher? intentDispatcher,
}) =>
    SyncService(
      api: api,
      queue: queue,
      currentUserId: currentUserId,
      currentTenantId: currentTenantId,
      currentGeneration:
          currentGeneration ?? () => persistedSessionGeneration(),
      // Empty legacy ownership cannot be guessed safely on a shared device.
      allowLegacyUnownedOperations: false,
      uploadReplay: uploadReplay ?? bootstrapUploadReplay(api, queue),
      messageReplay: messageReplay ?? bootstrapMessageReplay(api),
      observationReplay: observationReplay,
      // ADR-012 F7: typed intents drain on this path under the same fences.
      intentDispatcher: intentDispatcher,
    );
