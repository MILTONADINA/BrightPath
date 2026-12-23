import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../../../core/offline/sync_next_action.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_queue_conflict_ops.dart';
import 'sync_conflict_decisions.dart';

/// The signed-in person, tenant and school a conflicted row must belong to.
typedef ConflictOwner = ({String userId, String tenantId, String schoolId});

/// Null unless all three are known: nothing is offered without them.
ConflictOwner? conflictOwnerOf(
  String? userId,
  String? tenantId,
  String? schoolId,
) {
  if (userId == null || tenantId == null || schoolId == null) return null;
  if (userId.isEmpty || tenantId.isEmpty || schoolId.isEmpty) return null;
  return (userId: userId, tenantId: tenantId, schoolId: schoolId);
}

/// A row with no owner or no school matches nobody.
bool ownsRow(ConflictOwner owner, SyncOperation row) =>
    row.userId == owner.userId &&
    row.tenantId == owner.tenantId &&
    row.organizationId == owner.schoolId;

/// The one row's content, offered before it is removed.
String buildConflictCopyText(SyncOperation row) =>
    const JsonEncoder.withIndent('  ').convert({
      'operationId': row.id,
      'outcome': row.status.name,
      'operationType': row.type.name,
      'table': row.table,
      'entityId': row.entityId,
      'lastError': row.lastError,
      'unsyncedDataStatement': kUnsyncedDataRpoStatement,
      'payload': row.data,
    });

enum ConflictDiscardOutcome {
  done,
  alreadyHandled,
  principalChanged,
  editorCouldNotReload,
  failed
}

/// "Use the server version" for ONE conflicted row, after the person confirmed
/// the warning. It sends nothing itself; an editor of that row left open reads
/// the server's copy. It works under the deny policy, so a conflicted row is
/// never a dead end.
///
/// Open editors reload first, so none replays the rejected value; then the
/// decision is recorded; then only that row is removed. A throw at any step
/// leaves the row in place.
Future<ConflictDiscardOutcome> discardConflictedChange({
  required SyncOperation warned,
  required ConflictOwner owner,
  required ConflictOwner? Function() currentOwner,
  required SyncQueueManager queue,
  required Future<void> Function(SyncOperation row) reloadEditors,
  required SyncConflictDecisionLog log,
}) async {
  ConflictDiscardOutcome? stopReason() {
    if (currentOwner() != owner) return ConflictDiscardOutcome.principalChanged;
    final there = queue.all.any(
      (op) =>
          op.id == warned.id &&
          op.status == SyncStatus.conflicted &&
          ownsRow(owner, op),
    );
    return there ? null : ConflictDiscardOutcome.alreadyHandled;
  }

  Future<void> record(String decision) => log.add(
        decision: decision,
        row: warned,
        userId: owner.userId,
        tenantId: owner.tenantId,
        schoolId: owner.schoolId,
      );

  final before = stopReason();
  if (before != null) return before;
  var recorded = false;
  try {
    try {
      await reloadEditors(warned);
    } catch (error) {
      // Expected offline: a mounted editor reloads from the server. Closing it
      // unregisters it, so the row can then be removed with no connection.
      debugPrint('[Sync] An open editor could not reload: $error');
      return ConflictDiscardOutcome.editorCouldNotReload;
    }
    final after = stopReason();
    if (after != null) return after;
    await record('use_server_version');
    recorded = true;
    final removed = await queue.discardConflictById(
      warned.id,
      userId: owner.userId,
      tenantId: owner.tenantId,
    );
    if (removed) return ConflictDiscardOutcome.done;
    await record('not_deleted');
    return ConflictDiscardOutcome.alreadyHandled;
  } catch (error, stack) {
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stack,
        library: 'sync repair',
        context: ErrorDescription('while dropping a conflicted change'),
      ),
    );
    if (recorded) await record('not_deleted');
    return ConflictDiscardOutcome.failed;
  }
}
