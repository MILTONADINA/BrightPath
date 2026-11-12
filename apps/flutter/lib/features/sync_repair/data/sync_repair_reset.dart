import 'package:uuid/uuid.dart';

import '../sync_repair_policy.dart';
import 'sync_repair_api.dart';
import 'sync_repair_scope.dart';

enum SyncRepairResetOutcome {
  notPermitted,
  nothingToDelete,
  notAcknowledged,
  done
}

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
/// nothing is deleted. Another principal's intents are never touched:
/// [discardOwnFailed] is the (tenant, user)-scoped queue mutation and an
/// incomplete session is refused before it can run.
Future<SyncRepairResetResult> resetOwnFailedIntents({
  required SyncRepairPolicy policy,
  required SyncRepairScope scope,
  required SyncRepairIntent intent,
  required SyncRepairApi api,
  required Future<int> Function(String userId, String tenantId)
      discardOwnFailed,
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
  final advisory = await api.acknowledge(intent);
  if (advisory == null) {
    return const SyncRepairResetResult(SyncRepairResetOutcome.notAcknowledged);
  }
  final deleted = await discardOwnFailed(userId, tenantId);
  return SyncRepairResetResult(
    SyncRepairResetOutcome.done,
    deletedCount: deleted,
  );
}
