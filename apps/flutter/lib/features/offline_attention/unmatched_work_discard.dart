import 'package:flutter/foundation.dart';

import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_school_stamp.dart';
import '../sync_repair/data/sync_conflict_decisions.dart';
import '../sync_repair/data/sync_conflict_discard.dart';

/// The signed-in person and tenant a school-less row must belong to.
typedef UnmatchedOwner = ({String userId, String tenantId});

/// Removes ONE school-less row, after the person confirmed the warning. It
/// sends nothing. The decision is recorded first; a change of person, or a row
/// no longer there, leaves the queue as it is.
Future<ConflictDiscardOutcome> discardUnmatchedChange({
  required SyncOperation warned,
  required UnmatchedOwner owner,
  required UnmatchedOwner? Function() currentOwner,
  required SyncQueueManager queue,
  required SyncConflictDecisionLog log,
}) async {
  ConflictDiscardOutcome? stopReason() {
    if (currentOwner() != owner) return ConflictDiscardOutcome.principalChanged;
    final there = queue.all.any(
      (op) =>
          op.id == warned.id &&
          isUnmatchedRow(op, owner.userId, owner.tenantId),
    );
    return there ? null : ConflictDiscardOutcome.alreadyHandled;
  }

  Future<void> record(String decision) => log.add(
        decision: decision,
        row: warned,
        userId: owner.userId,
        tenantId: owner.tenantId,
        schoolId: '',
      );

  final before = stopReason();
  if (before != null) return before;
  var recorded = false;
  try {
    await record('delete_unmatched');
    recorded = true;
    final after = stopReason();
    if (after != null) {
      await record('not_deleted');
      return after;
    }
    await queue.markCompleted(warned.id);
    return ConflictDiscardOutcome.done;
  } catch (error, stack) {
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stack,
        library: 'offline attention',
        context: ErrorDescription('while deleting a school-less change'),
      ),
    );
    if (recorded) await record('not_deleted');
    return ConflictDiscardOutcome.failed;
  }
}
