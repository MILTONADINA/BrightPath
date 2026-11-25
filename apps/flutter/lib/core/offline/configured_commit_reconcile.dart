import 'package:brightpath_mobile_api/brightpath_mobile_api.dart'
    show CommittedSessionViewDto;

import 'configured_commit_replay.dart';
import 'sync_queue.dart';

/// Outcome of reconciling one held configured-session commit intent.
enum ConfiguredCommitReconciliation {
  /// The committed read names THIS intent: the intent is retired.
  committed,

  /// Another intent committed the session: kept as a conflict for review.
  conflict,

  /// No committed register yet. The intent stays indeterminate and is NOT
  /// resent: whether this answer authorizes a resend is an open decision.
  notCommitted,

  /// The read failed or the stored record is not the generated body; the
  /// intent is unchanged.
  unavailable,
}

/// Read-only reconciliation of an indeterminate configured-session commit
/// (NATIVE_APP_ARCHITECTURE §7: an indeterminate effect is reconciled by
/// stable server identity before any resend). It uses ONLY the generated
/// committed-effect read; it never sends the commit and never mints a new
/// intent. Generic retry skips indeterminate holds, so this is the only path
/// that can resolve one.
Future<ConfiguredCommitReconciliation> reconcileConfiguredCommit({
  required ConfiguredCommitPort port,
  required SyncQueueManager queue,
  required SyncOperation op,
}) async {
  final String intentId;
  try {
    intentId = configuredCommitDtoOf(op).intentId;
  } on ConfiguredCommitRecordInvalid {
    return ConfiguredCommitReconciliation.unavailable;
  }
  final CommittedSessionViewDto? view;
  try {
    view = await port.readCommitted(op.entityId);
  } on Object {
    return ConfiguredCommitReconciliation.unavailable;
  }
  if (view == null) return ConfiguredCommitReconciliation.notCommitted;
  if (view.intentId == intentId) {
    await queue.markCompleted(op.id);
    return ConfiguredCommitReconciliation.committed;
  }
  await queue.markConflicted(op.id, configuredCommitConflict.message);
  return ConfiguredCommitReconciliation.conflict;
}
