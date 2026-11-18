import 'sync_next_action.dart';
import 'sync_operation.dart';

/// What a destructive local reset would delete, and what it would keep
/// (FR-023, BP-OFFLINE-REPAIR-001). Callers pass only the operations owned by
/// the session being reset, so one principal's disclosure never counts another's.
class ResetDisclosure {
  const ResetDisclosure({
    required this.discardedCount,
    required this.keptUnsyncedCount,
  });

  /// Intents the reset will permanently delete.
  final int discardedCount;

  /// Unsynced intents the reset leaves queued on this device.
  final int keptUnsyncedCount;

  bool get requiresWarning => discardedCount > 0;

  /// Accessible warning text. It names the loss and the kept work in words, and
  /// carries the unsynced-data statement so the recovery limit is disclosed.
  String get warningText {
    if (!requiresWarning) {
      return 'No unsynced changes will be deleted.';
    }
    final noun = discardedCount == 1 ? 'change' : 'changes';
    final kept = keptUnsyncedCount > 0
        ? ' $keptUnsyncedCount other unsynced '
            '${keptUnsyncedCount == 1 ? 'change stays' : 'changes stay'} '
            'queued on this device.'
        : '';
    return 'Warning: deleting permanently removes $discardedCount unsynced '
        '$noun from this device. This cannot be undone.$kept Copy the details '
        'first if you may need them.\n\n$kUnsyncedDataRpoStatement';
  }
}

/// Failed intents are the ones a discard removes. A clear-all removes every
/// queued intent, so every unsynced change is counted as lost.
ResetDisclosure resetDisclosure(
  Iterable<SyncOperation> operations, {
  required bool clearsAll,
}) {
  final queued = operations.toList();
  final discarded = clearsAll
      ? queued.length
      : queued.where((op) => op.status == SyncStatus.failed).length;
  return ResetDisclosure(
    discardedCount: discarded,
    keptUnsyncedCount: queued.length - discarded,
  );
}
