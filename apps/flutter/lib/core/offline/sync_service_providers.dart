part of 'sync_service.dart';

/// Resolves the id of the currently signed-in user, or null when signed out.
/// F-008: the drain fences on this so a second user on a shared device never
/// replays the previous user's ops under their own JWT.
typedef CurrentUserIdProvider = String? Function();

/// Resolves the active tenant, or null while tenant identity is unavailable.
/// The same user can be reassigned, so user identity alone cannot own an op.
typedef CurrentTenantIdProvider = String? Function();

/// Resolves the session generation stored with the custody entry, or null when
/// the entry carries none (ADR-012 6, F7). Read asynchronously because the
/// generation lives in the refresh-only entry, not in a memory mirror.
typedef CurrentGenerationProvider = Future<String?> Function();

/// [syncQueueProvider] is overridden in [ProviderScope] at startup (main.dart)
/// with the initialized `driftSyncQueue(db)` (feature 27 FR-005: allowlisted
/// Drift operation records); this default must never be used.
final syncQueueProvider = Provider<SyncQueueManager>((ref) {
  throw UnimplementedError(
    'syncQueueProvider must be overridden with an initialized SyncQueueManager. '
    'Check that main.dart includes it in ProviderScope overrides.',
  );
});

final syncServiceProvider = Provider<SyncService>((ref) {
  final api = ref.read(apiClientProvider);
  final queue = ref.watch(syncQueueProvider);
  final service = SyncService(
    api: api,
    queue: queue,
    // F-008: fence the drain to the signed-in user (shared-device safety).
    currentUserId: () => SyncSessionFence.userId,
    // A user may be reassigned without changing id; bind queued work to the
    // tenant that owned it so a patrol/clinic write cannot move schools.
    currentTenantId: () => SyncSessionFence.tenantId,
    // ADR-012 F7: the foreground drain compares each intent's capture
    // generation with the generation in the custody entry.
    currentGeneration: () => persistedSessionGeneration(),
    // Empty owner/scope fields came from clients that predate fencing. There is
    // no safe account to replay them under on a shared production device.
    allowLegacyUnownedOperations: false,
    uploadReplay: ref.read(fileUploadServiceProvider).replayQueued, // R4-05
    messageReplay: ref.read(messageReplayProvider), // offline chat send replay
    // FR-002: cached authority is revalidated before reconnect replay.
    reconnectGate: ref.read(reconnectAuthorityGateProvider),
    observationReplay: ref.read(securityObservationReplayProvider), // FR-012
    // Feature 57 FR-011/FR-015: typed intents drain with the queue; inert
    // until an approved profile opens intentReleaseGateProvider.
    intentDispatcher: ref.read(intentDispatcherProvider),
  );
  ref.onDispose(() => service.dispose());
  return service;
});

/// FR-002 / US-14.3: the connectivity-restored transition. Cached role,
/// capability and settlement flags are discarded as authority by the gate;
/// the queued intents stay untouched in the durable queue and are handed back
/// to the existing allowlisted replay ([SyncService.processQueue]) only when
/// the gate allows it. The gate never sees or sends HTTP itself.
extension _SyncServiceReconnect on SyncService {
  Future<void> _onConnectivityRestored() async {
    final gate = _reconnectGate;
    if (gate != null) {
      final intents = [
        for (final op in _queue.pending)
          PendingIntent<SyncOperation>(
            intentId: op.id,
            operation: '${op.table}.${op.type.name}',
            payload: op,
          ),
      ];
      final decision = await gate.onConnectivityRestored(intents);
      if (!decision.replayNow) {
        debugPrint('[SyncService] Reconnect: authority unverified, replay held');
        return;
      }
    }
    debugPrint('[SyncService] Connectivity restored — immediate sync');
    await processQueue(connectivityRestored: true);
  }
}
