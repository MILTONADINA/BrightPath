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
/// US-57.6). Only the principal's own intents of the current school are
/// counted, listed or offered for export/reset. Another principal's intents are
/// reported as a locked count only; the principal's own intents of another
/// school as a second count. Neither is ever listed, sent, exported or purged
/// here. A row with no school is in neither: "Needs attention" lists it.
class SyncRepairScope {
  const SyncRepairScope({
    required this.ownUnsynced,
    required this.lockedForeignCount,
    required this.attention,
    required this.recoveryPoint,
    this.failedIds = const {},
    this.schoolId,
    this.otherSchoolCount = 0,
  });

  /// This principal's intents of [schoolId] not yet committed by the server.
  final List<SyncOperation> ownUnsynced;

  /// Intents on this device that belong to another tenant or user.
  final int lockedForeignCount;

  /// The school this view was built for.
  final String? schoolId;

  /// The principal's intents of another school than [schoolId].
  final int otherSchoolCount;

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
/// (tenant and user), everything is treated as foreign: fail closed. Without a
/// school, or for a row of another school or none, nothing is offered.
SyncRepairScope buildSyncRepairScope({
  required Iterable<SyncOperation> operations,
  required String? tenantId,
  required String? userId,
  required String? schoolId,
}) {
  final hasScope = tenantId != null &&
      tenantId.isNotEmpty &&
      userId != null &&
      userId.isNotEmpty;
  final hasSchool = schoolId != null && schoolId.isNotEmpty;
  final own = <SyncOperation>[];
  var foreign = 0;
  var otherSchool = 0;
  for (final op in operations) {
    if (!_isUnsynced(op)) continue;
    if (!hasScope || op.tenantId != tenantId || op.userId != userId) {
      foreign++;
    } else if (hasSchool && op.organizationId == schoolId) {
      own.add(op);
    } else if (op.organizationId.isNotEmpty) {
      otherSchool++;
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
    schoolId: schoolId,
    otherSchoolCount: otherSchool,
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
