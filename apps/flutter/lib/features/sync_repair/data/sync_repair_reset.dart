import 'package:flutter/foundation.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/sync_operation.dart';
import '../sync_repair_policy.dart';
import 'sync_repair_api.dart';
import 'sync_repair_scope.dart';

enum SyncRepairResetOutcome {
  notPermitted,
  nothingToDelete,
  notAcknowledged,

  /// A row failed that the warning did not count. Warn again.
  changed,

  /// The signed-in principal is no longer the one who was warned.
  principalChanged,

  /// The delete threw after the acknowledgement. Nothing was removed.
  deleteFailed,
  done
}

/// What is on the device, and who is signed in, at the moment it is read.
typedef SyncRepairDeviceState = ({
  Iterable<SyncOperation> operations,
  String? tenantId,
  String? userId,
  String? schoolId,
});

class SyncRepairResetResult {
  const SyncRepairResetResult(this.outcome, {this.deletedCount = 0});

  final SyncRepairResetOutcome outcome;
  final int deletedCount;
}

/// Creates the repair intent once per user decision; reuse it on a retry so
/// the server replays the first advisory instead of recording a second one.
SyncRepairIntent newUserResetIntent(SyncRepairScope scope) {
  const uuid = Uuid();
  return SyncRepairIntent(
    intentId: uuid.v4(),
    idempotencyKey: 'sync-repair:${uuid.v4()}',
    kind: SyncRepairKind.userReset,
    unsyncedCount: scope.unsyncedCount,
    disclosedRpo: disclosedRecoveryPoint(scope),
  );
}

/// Authorized local reset of the principal's OWN failed intents (FR-023).
///
/// Order is the safety contract: policy check, then a server-acknowledged
/// advisory carrying the disclosed unsynced count and recovery point, and only
/// then a delete fenced to (tenantId, userId). Without an acknowledgement
/// nothing is deleted. [readDevice] is read before the advisory is sent and
/// again before the delete: the reset stops if the principal changed, or if a
/// row is failed that [scope] did not disclose.
/// Another principal's intents are never touched:
/// [discardOwnFailed] is the (tenant, user)-scoped queue mutation and an
/// incomplete session is refused before it can run.
Future<SyncRepairResetResult> resetOwnFailedIntents({
  required SyncRepairPolicy policy,
  required SyncRepairScope scope,
  required SyncRepairIntent intent,
  required SyncRepairApi api,
  required Future<int> Function(String userId, String tenantId)
      discardOwnFailed,
  required SyncRepairDeviceState Function() readDevice,
  required String? tenantId,
  required String? userId,
}) async {
  if (!policy.resetFailed) {
    return const SyncRepairResetResult(SyncRepairResetOutcome.notPermitted);
  }
  if (tenantId == null ||
      tenantId.isEmpty ||
      userId == null ||
      userId.isEmpty) {
    return const SyncRepairResetResult(SyncRepairResetOutcome.notPermitted);
  }
  if (scope.failedCount == 0) {
    return const SyncRepairResetResult(SyncRepairResetOutcome.nothingToDelete);
  }
  SyncRepairResetOutcome? stopReason() {
    final now = readDevice();
    if (now.tenantId != tenantId ||
        now.userId != userId ||
        now.schoolId != scope.schoolId) {
      return SyncRepairResetOutcome.principalChanged;
    }
    final failed = buildSyncRepairScope(
      operations: now.operations,
      tenantId: tenantId,
      userId: userId,
      schoolId: scope.schoolId,
    ).failedIds;
    if (!scope.failedIds.containsAll(failed)) {
      return SyncRepairResetOutcome.changed;
    }
    return failed.isEmpty ? SyncRepairResetOutcome.nothingToDelete : null;
  }

  final before = stopReason();
  if (before != null) return SyncRepairResetResult(before);
  final advisory = await api.acknowledge(intent);
  if (advisory == null) {
    return const SyncRepairResetResult(SyncRepairResetOutcome.notAcknowledged);
  }
  final after = stopReason();
  if (after != null) return SyncRepairResetResult(after);
  try {
    final deleted = await discardOwnFailed(userId, tenantId);
    return SyncRepairResetResult(
      SyncRepairResetOutcome.done,
      deletedCount: deleted,
    );
  } catch (error, stack) {
    // The production delete is one database transaction, so a throw leaves
    // every row in place. Report it; the user is told nothing was deleted.
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stack,
        library: 'sync repair',
        context: ErrorDescription('while deleting failed changes'),
      ),
    );
    return const SyncRepairResetResult(SyncRepairResetOutcome.deleteFailed);
  }
}
