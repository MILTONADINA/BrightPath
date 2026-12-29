import '../offline/sync_operation.dart';

/// ADR-012 7.1: the owner's unsynced intents, classified, counted from exactly
/// the rows an owner purge would destroy (every status except committed, whose
/// effect already exists on the server).
class UnsyncedIntentCount {
  const UnsyncedIntentCount({
    this.unsent = 0,
    this.sentUnacknowledged = 0,
    this.indeterminate = 0,
    this.readable = true,
  });

  /// False when a store could not be read: how much is unsynced is unknown,
  /// and no answer to it discards anything.
  final bool readable;

  static const unreadable = UnsyncedIntentCount(readable: false);

  /// pending, failed (including held), conflicted.
  final int unsent;

  /// syncing: sent, no acknowledgement yet.
  final int sentUnacknowledged;
  final int indeterminate;

  int get total => unsent + sentUnacknowledged + indeterminate;

  static const none = UnsyncedIntentCount();

  UnsyncedIntentCount operator +(UnsyncedIntentCount other) =>
      UnsyncedIntentCount(
        unsent: unsent + other.unsent,
        sentUnacknowledged: sentUnacknowledged + other.sentUnacknowledged,
        indeterminate: indeterminate + other.indeterminate,
      );

  static UnsyncedIntentCount of(
    Iterable<SyncOperation> operations, {
    required String? userId,
    required String? tenantId,
  }) {
    if (userId == null || tenantId == null) return none;
    var unsent = 0, sent = 0, indeterminate = 0;
    for (final op in operations) {
      if (op.userId != userId || op.tenantId != tenantId) continue;
      switch (op.status) {
        case SyncStatus.pending:
        case SyncStatus.failed:
        case SyncStatus.conflicted:
        // ADR-012 F7: quarantine keeps the work on this device; a purge
        // destroys it, so the logout disclosure must count it.
        case SyncStatus.quarantined:
          unsent++;
        case SyncStatus.syncing:
          sent++;
        case SyncStatus.indeterminate:
          indeterminate++;
        case SyncStatus.committed:
          break;
      }
    }
    return UnsyncedIntentCount(
      unsent: unsent,
      sentUnacknowledged: sent,
      indeterminate: indeterminate,
    );
  }
}

/// The one rule for an owner's unsynced work: the legacy queue plus the typed
/// stores. The logout sequence and the prompt's "Sync first" recount both use
/// it. Throws when either cannot be read: unknown is never zero.
Future<UnsyncedIntentCount> countUnsyncedWork({
  required String? userId,
  required String? tenantId,
  required Future<List<SyncOperation>> Function() loadIntents,
  required Future<UnsyncedIntentCount> Function() loadTypedCount,
}) async =>
    UnsyncedIntentCount.of(
      await loadIntents(),
      userId: userId,
      tenantId: tenantId,
    ) +
    await loadTypedCount();

/// Shown the count; returns true only on an explicit "discard and sign out".
/// Shown an unreadable count it only says whether to sign out: nothing is
/// discarded either way.
typedef DiscardConfirmer = Future<bool> Function(UnsyncedIntentCount count);
