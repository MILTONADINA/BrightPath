import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/sync_session_fence.dart';
import '../sync_attention_state.dart' show attentionMarkerAccessConflict;
import '../sync_operation.dart';
import '../sync_service.dart' show syncQueueProvider;
import 'intent_status_catalogue.dart';
import 'intent_status_copy.dart';
import 'intent_status_record.dart';

/// Rebuilds durable intent status from the persisted, allowlisted typed sync
/// queue (feature 41 FR-007). Nothing new is stored: the queue the app already
/// persists (and recovers on `SyncQueueManager.init`) is the only source, so
/// there is no extra table and no arbitrary HTTP queue.

/// Result of one restore (policy `RestorePlan`).
class IntentStatusRestore {
  final List<IntentStatusRecord> records;

  /// At most one polite summary announcement for the whole restore.
  final String? announcement;

  /// Signal `hidden_pending_state`: visible operations not restored. Always 0.
  final int hiddenPendingCount;

  const IntentStatusRestore({
    required this.records,
    required this.announcement,
    required this.hiddenPendingCount,
  });

  int get unsavedCount => records.where((r) => !r.presentsAsSaved).length;
}

/// Policy `restoreStatus` status selection. [coldStart] applies the
/// process-death rule: a send in flight at death is not known to be sent.
IntentStatusKey restoredStatusKey(
  SyncOperation operation, {
  required bool coldStart,
  bool principalRevoked = false,
}) {
  final base = _statusKeyFor(operation);
  if (principalRevoked && base != IntentStatusKey.committed) {
    return IntentStatusKey.quarantined;
  }
  if (coldStart && base == IntentStatusKey.syncing) {
    return IntentStatusKey.pending;
  }
  return base;
}

IntentStatusKey _statusKeyFor(SyncOperation operation) {
  switch (operation.status) {
    case SyncStatus.pending:
      // A replay refused because the school removed this session's scope is a
      // hold, not a send still waiting: it reads as quarantined, never as
      // "waiting to sync".
      if (operation.lastError == attentionMarkerAccessConflict) {
        return IntentStatusKey.quarantined;
      }
      // A reconciliation copy replays an intent whose first outcome is
      // unknown: it must read as indeterminate, never as a fresh send.
      return operation.indeterminateReconciliation
          ? IntentStatusKey.indeterminate
          : IntentStatusKey.pending;
    case SyncStatus.syncing:
      return IntentStatusKey.syncing;
    case SyncStatus.failed:
      return IntentStatusKey.failed;
    case SyncStatus.conflicted:
      return IntentStatusKey.conflicted;
    case SyncStatus.committed:
      return IntentStatusKey.committed;
    case SyncStatus.indeterminate:
      return IntentStatusKey.indeterminate;
    case SyncStatus.quarantined:
      // ADR-012 F7: retained under its owner, never sent, needs a person.
      return IntentStatusKey.quarantined;
  }
}

IntentStatusRecord intentStatusRecordFor(
  SyncOperation operation, {
  required bool coldStart,
  bool principalRevoked = false,
}) {
  final status = restoredStatusKey(
    operation,
    coldStart: coldStart,
    principalRevoked: principalRevoked,
  );
  return IntentStatusRecord(
    intentId: operation.id,
    catalogueOperationId: catalogueOperationIdFor(operation),
    statusKey: status,
    firstSeenAtMs: operation.timestamp,
    recoveryActionKey: recoveryActionFor(status),
  );
}

/// Policy `planRestore`: every visible operation is restored (oldest first,
/// ties by id) and the whole restore yields at most one announcement.
IntentStatusRestore planIntentStatusRestore(
  Iterable<SyncOperation> operations, {
  bool coldStart = true,
  bool principalRevoked = false,
}) {
  final ordered = operations.toList()
    ..sort((a, b) {
      final byTime = a.timestamp.compareTo(b.timestamp);
      return byTime == 0 ? a.id.compareTo(b.id) : byTime;
    });
  final records = [
    for (final operation in ordered)
      intentStatusRecordFor(
        operation,
        coldStart: coldStart,
        principalRevoked: principalRevoked,
      ),
  ];
  final unsaved = records.where((r) => !r.presentsAsSaved).length;
  return IntentStatusRestore(
    records: records,
    announcement: unsaved == 0 ? null : unsavedSummaryText(unsaved),
    hiddenPendingCount: ordered.length - records.length,
  );
}

/// The same owner fence as `syncStateProvider`: before auth has ever set the
/// fence (legacy/test mode) every operation is visible; once it has, only the
/// signed-in user's operations in the active tenant are, and a half-hydrated
/// or signed-out scope shows none.
Iterable<SyncOperation> ownerVisibleOperations(
  Iterable<SyncOperation> operations,
) {
  if (!SyncSessionFence.hasKnownSessionScope) return operations;
  final userId = SyncSessionFence.userId;
  final tenantId = SyncSessionFence.tenantId;
  if (userId == null || tenantId == null) return const <SyncOperation>[];
  return operations.where(
    (op) => op.userId == userId && op.tenantId == tenantId,
  );
}

/// Live restore of the signed-in owner's durable intents, rebuilt on every
/// queue mutation. The queue has already run its crash recovery in `init`
/// (stale `syncing` claims re-queued), so a remaining `syncing` row is leased
/// by a live engine and is shown as "Sending, not yet saved" (coldStart false).
///
/// The default `syncQueueProvider` throws until `main.dart` overrides it with
/// an initialised queue. Hosts that render the banner without a queue (some
/// widget tests) therefore get an empty restore instead of a crash; production
/// always provides the queue.
final intentStatusRestoreProvider = Provider<IntentStatusRestore>((ref) {
  try {
    final queue = ref.watch(syncQueueProvider);
    void onChange() => ref.invalidateSelf();
    queue.addListener(onChange);
    ref.onDispose(() => queue.removeListener(onChange));
    return planIntentStatusRestore(
      ownerVisibleOperations(queue.all),
      coldStart: false,
    );
  } catch (_) {
    return const IntentStatusRestore(
      records: [],
      announcement: null,
      hiddenPendingCount: 0,
    );
  }
});
