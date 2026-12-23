import '../../../core/offline/sync_next_action.dart';
import '../../../core/offline/sync_operation.dart';

/// One intent that needs the user's attention, with its typed next action
/// (FR-024). The intent itself is never deleted by building this view.
class SyncAttentionItem {
  const SyncAttentionItem({required this.operation, required this.nextAction});

  final SyncOperation operation;
  final SyncNextAction nextAction;
}

/// What the repair screen may disclose for the signed-in principal (FR-023,
/// US-57.6). Only the principal's own intents are counted, listed or offered
/// for export/reset; another principal's intents are reported as a locked
/// count only — never listed, sent, exported or purged.
class SyncRepairScope {
  const SyncRepairScope({
    required this.ownUnsynced,
    required this.lockedForeignCount,
    required this.attention,
    required this.recoveryPoint,
    this.failedIds = const {},
  });

  /// This principal's intents not yet committed by the server.
  final List<SyncOperation> ownUnsynced;

  /// Intents on this device that belong to another tenant or user.
  final int lockedForeignCount;

  /// Own intents whose typed next action is not [SyncNextAction.none]
  /// (401, 409, timeout/connectivity, exhausted retries, indeterminate).
  final List<SyncAttentionItem> attention;

  /// Device time of the oldest own unsynced intent: everything this principal
  /// changed on this device since then exists only on this device. Null when
  /// nothing is unsynced.
  final DateTime? recoveryPoint;

  int get unsyncedCount => ownUnsynced.length;

  /// The own failed rows as they stood when this view was built. Queue rows
  /// are mutable, so a reset compares against this and not against them.
  final Set<String> failedIds;

  int get failedCount =>
      ownUnsynced.where((op) => op.status == SyncStatus.failed).length;

  static const empty = SyncRepairScope(
    ownUnsynced: [],
    lockedForeignCount: 0,
    attention: [],
    recoveryPoint: null,
  );
}

bool _isUnsynced(SyncOperation op) => op.status != SyncStatus.committed;

/// Builds the scope from the device queue. Without a complete session scope
/// (tenant and user), everything is treated as foreign: fail closed.
SyncRepairScope buildSyncRepairScope({
  required Iterable<SyncOperation> operations,
  required String? tenantId,
  required String? userId,
}) {
  final hasScope = tenantId != null &&
      tenantId.isNotEmpty &&
      userId != null &&
      userId.isNotEmpty;
  final own = <SyncOperation>[];
  var foreign = 0;
  for (final op in operations) {
    if (!_isUnsynced(op)) continue;
    if (hasScope && op.tenantId == tenantId && op.userId == userId) {
      own.add(op);
    } else {
      foreign++;
    }
  }
  own.sort((a, b) => a.timestamp.compareTo(b.timestamp));
  final attention = <SyncAttentionItem>[
    for (final op in own)
      if (typedNextAction(op) != SyncNextAction.none)
        SyncAttentionItem(operation: op, nextAction: typedNextAction(op)),
  ];
  return SyncRepairScope(
    ownUnsynced: own,
    lockedForeignCount: foreign,
    attention: attention,
    failedIds: {
      for (final op in own)
        if (op.status == SyncStatus.failed) op.id,
    },
    recoveryPoint: own.isEmpty
        ? null
        : DateTime.fromMillisecondsSinceEpoch(own.first.timestamp),
  );
}

/// The recovery-point text sent to POST /sync/repair-advisories. It records
/// what the user was shown and never claims recovery of lost device bytes.
String disclosedRecoveryPoint(SyncRepairScope scope) {
  final point = scope.recoveryPoint?.toUtc().toIso8601String() ?? 'none';
  final text = 'recovery_point=$point; unsynced=${scope.unsyncedCount}; '
      '$kUnsyncedDataRpoStatement';
  return text.length <= 500 ? text : text.substring(0, 500);
}
