import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_service.dart';
import 'native_offline_admission.dart';
import 'sync_queue.dart';
import 'sync_service.dart';
import 'sync_operation_owner.dart';
import '../../offline/legacy_replay_gate.dart' show isLockedLegacyOperation;
import '../../offline/offline_copy.dart' show kExplicitOfflineMessage;
import '../../offline/typed_outbox_author.dart' show TypedEnqueueRefused;

// Catalogue mutations (attendance, grades, clinic, rounds, removals) are
// authored as typed intents, never as SyncOperation table envelopes (FR-008).
// The stamped legacy enqueue below remains only for file-upload and chat
// replay, which have their own typed endpoints.
export 'intent/intent_providers.dart'
    show IntentSaveContext, intentSaveContextProvider;

/// Feature 39 FR-003: legacy generic table writes the admitted profile
/// enables. None: no profile enables a generic write (FR-010, LB-18).
const Set<String> kEnabledLegacyGenericWrites = <String>{};

/// FR-003: a generic table write is refused BEFORE it is written to the
/// device, so the user stays online-only and no generic table payload is
/// ever queued. Typed replays with their own endpoint keep their path.
void refuseGenericTableWrite(SyncOperation op) {
  if (isLockedLegacyOperation(op, kEnabledLegacyGenericWrites)) {
    throw const TypedEnqueueRefused(kExplicitOfflineMessage);
  }
}

/// Resolves the signed-in user id. Save services read this ONCE at the start
/// of a save, so the queued op records who actually did the work rather than
/// whoever happens to be signed in by the time a slow request finally fails.
typedef UserIdProvider = String? Function();

/// Enqueues a [SyncOperation], stamping it with the current session user id so
/// the drain can fence per-user on shared devices (F-008). Feature save
/// services use this instead of calling `syncQueueProvider.enqueue` directly,
/// so every offline write carries its creator's identity.
///
/// Feature 27 FR-003: every record passes [offlineQueueGateProvider] first. An
/// operation the release profile does not admit is refused with a typed
/// [OfflineQueueRefused] and nothing is persisted; V1 admits nothing.
typedef StampedEnqueue = Future<void> Function(SyncOperation operation);
typedef StampedEnqueueBatch = Future<void> Function(
  List<SyncOperation> operations,
);

final enqueueSyncProvider = Provider<StampedEnqueue>((ref) {
  // Resolve the queue + user LAZILY inside the closure (not at provider build),
  // so merely constructing a save service does not force syncQueueProvider —
  // online-only saves never touch the queue and must not require it overridden.
  return (op) async {
    final auth = ref.read(authProvider);
    final stamped = stampOperationOwner(
      op,
      activeUserId: auth.user?.id,
      activeTenantId: auth.tenantId,
    );
    refuseGenericTableWrite(stamped);
    final admitted = ref.read(offlineQueueGateProvider).admit(stamped);
    await ref.read(syncQueueProvider).enqueue(admitted);
  };
});

final enqueueSyncBatchProvider = Provider<StampedEnqueueBatch>((ref) {
  return (operations) async {
    final auth = ref.read(authProvider);
    final stamped = [
      for (final op in operations)
        stampOperationOwner(
          op,
          activeUserId: auth.user?.id,
          activeTenantId: auth.tenantId,
        ),
    ];
    stamped.forEach(refuseGenericTableWrite); // all-or-nothing
    // The whole batch is refused when any record is not admitted.
    final admitted = ref.read(offlineQueueGateProvider).admitAll(stamped);
    await ref.read(syncQueueProvider).enqueueBatch(admitted);
  };
});
