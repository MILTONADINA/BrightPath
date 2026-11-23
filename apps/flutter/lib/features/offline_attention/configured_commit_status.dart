import '../../core/offline/configured_commit_reconcile.dart';
import '../../core/offline/configured_commit_replay.dart';
import '../../core/offline/sync_queue.dart';
import 'intent_status_resolver.dart';

/// "Check status" for a held configured-session attendance commit. Its
/// reconciliation authority is the generated committed-effect read of the
/// session, not the generic intent status read; nothing is resent.
Future<IntentStatusResult> resolveConfiguredCommitStatus({
  required ConfiguredCommitPort port,
  required SyncQueueManager queue,
  required SyncOperation op,
}) async {
  final outcome = await reconcileConfiguredCommit(
    port: port,
    queue: queue,
    op: op,
  );
  return switch (outcome) {
    ConfiguredCommitReconciliation.committed => IntentStatusResult.resolved,
    ConfiguredCommitReconciliation.conflict => IntentStatusResult.conflict,
    ConfiguredCommitReconciliation.notCommitted =>
      IntentStatusResult.stillWaiting,
    ConfiguredCommitReconciliation.unavailable =>
      IntentStatusResult.unavailable,
  };
}
