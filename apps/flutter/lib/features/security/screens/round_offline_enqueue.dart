import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_payloads_field_ops.dart';
import '../../../core/offline/sync_queue.dart';

Future<void> enqueueRoundOffline({
  required Future<void> Function(SyncOperation) enqueue,
  required SyncOwnerScope owner,
  required DateTime occurredAt,
  required String roundId,
  required String checkpoint,
  String? status,
  String? notes,
}) =>
    enqueue(
      SyncFieldPayloads.securityRoundOp(
        roundId: roundId,
        checkpoint: checkpoint,
        tenantId: owner.tenantId,
        userId: owner.userId,
        roundTime: occurredAt.toUtc().toIso8601String(),
        status: status,
        notes: (notes != null && notes.isEmpty) ? null : notes,
      ),
    );
