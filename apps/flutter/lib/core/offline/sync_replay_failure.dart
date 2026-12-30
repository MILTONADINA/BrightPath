import '../../offline/legacy_replay_gate.dart' show LegacyGenericReplayLocked;
import '../services/file_upload_service.dart'
    show FileUploadNonRetryableException;
import 'configured_commit_replay.dart';
import 'legacy_attachment_url_intent.dart';
import 'sync_attention_state.dart' show attentionMarkerIndeterminate;
import 'sync_create_preflight.dart' show CreateReplayConflict;
import 'sync_queue.dart';

/// Durable queue transition for a non-transport replay failure. Nothing here
/// deletes an intent: every arm keeps it visible with one typed state.
Future<void> handleSyncReplayError(
  SyncQueueManager queue,
  SyncOperation op,
  Object error,
) async {
  switch (error) {
    case LegacyGenericReplayLocked(:final reason):
      // Locked with recovery (copy/ask admin); kept, never silently dropped.
      await queue.markFailed(op.id, reason, permanent: true);
    case LegacyAttachmentUrlIntent():
      // FR-025: retained under its owner, never sent, never dropped.
      await queue.quarantine(op.id);
    case CreateReplayConflict(:final message, :final server):
      await queue.markConflicted(op.id, message, server: server);
    case FileUploadNonRetryableException(:final message):
      // R4-44: source file gone — dead-letter (banner shows it), not drop.
      await queue.markFailed(op.id, message, permanent: true);
    case ConfiguredCommitUnconfirmed():
      // Sent but unconfirmed: indeterminate, never saved, never auto-resent.
      // Generic retry skips it; only reconcileConfiguredCommit (the generated
      // committed read, no POST) can resolve it.
      await queue.markFailed(
        op.id,
        attentionMarkerIndeterminate,
        permanent: true,
      );
    case ConfiguredCommitRecordInvalid():
      await queue.markFailed(op.id, error.toString(), permanent: true);
    default:
      await queue.markFailed(op.id, error.toString());
  }
}
