import 'dart:convert';

import 'profile_unavailable_outcome.dart';
import 'sync_next_action.dart';
import 'sync_queue.dart';

/// Builds a recoverable, owner-scoped export of terminal offline mutations.
/// The payload is deliberately included so a user can paste the exact lost
/// work into support or back into the relevant form instead of retrying poison.
String? buildFailedOperationsCopyText({
  required Iterable<SyncOperation> operations,
  required String tenantId,
  required String userId,
}) {
  if (tenantId.isEmpty || userId.isEmpty) return null;
  final failed = operations
      .where(
        (operation) =>
            operation.status == SyncStatus.failed &&
            operation.tenantId == tenantId &&
            operation.userId == userId,
      )
      .toList()
    ..sort((a, b) {
      final byTime = a.timestamp.compareTo(b.timestamp);
      return byTime == 0 ? a.id.compareTo(b.id) : byTime;
    });
  if (failed.isEmpty) return null;
  return const JsonEncoder.withIndent('  ').convert({
    'failedChangeCount': failed.length,
    'unsyncedDataStatement': kUnsyncedDataRpoStatement,
    'failedChanges': [
      for (final operation in failed)
        {
          'operationId': operation.id,
          'outcome': isProfileUnavailableOperation(operation)
              ? 'unavailable'
              : 'failed',
          'operationType': operation.type.name,
          'table': operation.table,
          'entityId': operation.entityId,
          'lastError': operation.lastError,
          'nextAction': typedNextAction(operation).name,
          'payload': operation.data,
        },
    ],
  });
}
