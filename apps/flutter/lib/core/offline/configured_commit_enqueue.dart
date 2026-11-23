import 'native_offline_admission.dart';
import 'sync_attendance_commit.dart';
import 'sync_queue.dart';

/// Durably records one configured-session commit intent for offline replay
/// (feature 31, NATIVE_APP_ARCHITECTURE §6).
///
/// The one admission gate runs before the queue is touched: no release profile
/// admits `attendance.configured_session.commit` today, so this throws
/// [OfflineQueueRefused] and nothing is written (deny-by-default). When a
/// profile admits it, the intent is persisted as an allowlisted Drift record
/// before the caller may present it as queued; it is never shown as saved.
Future<void> queueConfiguredCommitOffline({
  required OfflineQueueGate gate,
  required SyncQueueManager queue,
  required SyncOperation operation,
}) async {
  if (!isConfiguredCommit(operation)) {
    throw OfflineQueueRefused(OfflineQueueRefusalReason.notInCatalogue);
  }
  await queue.enqueue(gate.admit(operation));
}
