import 'package:flutter/foundation.dart';

import '../../core/offline/sync_queue.dart';
import '../../core/offline/sync_queue_conflict_ops.dart';
import '../../core/offline/sync_school_stamp.dart';
import '../sync_repair/data/sync_conflict_decisions.dart';
import '../sync_repair/data/sync_conflict_discard.dart';

/// The signed-in person and tenant a school-less row must belong to.
typedef UnmatchedOwner = ({String userId, String tenantId});

/// Takes the row out by the queue's owner-scoped removal for its state.
Future<void> _remove(
  SyncQueueManager queue,
  UnmatchedOwner owner,
  String id,
) async {
  final row = queue.all.firstWhere((op) => op.id == id);
  switch (row.status) {
    case SyncStatus.failed:
      await queue.discardFailed(
        userId: owner.userId,
        tenantId: owner.tenantId,
        ids: {id},
      );
    case SyncStatus.conflicted:
      await queue.discardConflictById(
        id,
        userId: owner.userId,
        tenantId: owner.tenantId,
      );
    default:
      // Quarantined, or not yet held: the queue has no scoped removal for
      // these, and the caller has just matched this row to [owner].
      await queue.markCompleted(id);
  }
}

/// Removes ONE school-less row, after the person confirmed the warning. It
/// sends nothing. No school's reset policy or server advisory covers such a
/// row, so none is asked (ruled 2026-12-23). A conflicted row's open editors
/// reload first, as for any conflict; then the decision is recorded. A change
/// of person, or a row no longer there, leaves the queue as it is.
Future<ConflictDiscardOutcome> discardUnmatchedChange({
  required SyncOperation warned,
  required UnmatchedOwner owner,
  required UnmatchedOwner? Function() currentOwner,
  required SyncQueueManager queue,
  required Future<void> Function(SyncOperation row) reloadEditors,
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
    if (warned.status == SyncStatus.conflicted) {
      try {
        await reloadEditors(warned);
      } catch (error) {
        debugPrint('[Sync] An open editor could not reload: $error');
        return ConflictDiscardOutcome.editorCouldNotReload;
      }
    }
    await record('delete_unmatched');
    recorded = true;
    final after = stopReason();
    if (after != null) {
      await record('not_deleted');
      return after;
    }
    await _remove(queue, owner, warned.id);
    if (!queue.all.any((op) => op.id == warned.id)) {
      return ConflictDiscardOutcome.done;
    }
    await record('not_deleted');
    return ConflictDiscardOutcome.alreadyHandled;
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
