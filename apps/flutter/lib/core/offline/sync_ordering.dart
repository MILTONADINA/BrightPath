import 'sync_queue.dart' show SyncOperation, SyncStatus;

/// R68: per-conversation chat-message ORDER guard for the sync drain.
///
/// A `messages` op's `entityId` is its per-message `clientMessageId`, so the
/// drain's same-entity serialization does NOT order two messages of one
/// conversation relative to each other. The backend stamps `created_at` at
/// REPLAY time, so if an earlier-composed message backs off after a transient
/// 5xx while a later one sends, the two persist out of order and the thread is
/// reordered for both participants.
///
/// Returns true when [op] (a `messages` op) must WAIT this drain because an
/// earlier-composed message for the SAME conversation is still DELIVERABLE —
/// i.e. `pending` (queued/backing off) or `syncing` (in flight). Completed ops
/// are removed from the queue, and a TERMINAL predecessor (`failed` after
/// retry exhaustion, or `conflicted`) will never send again, so it must NOT
/// block: without this status filter one permanently-failed message froze
/// every later message in the conversation as silently pending, forever.
/// Ordering key is (timestamp, id) for a deterministic total order on a
/// same-ms tie. Non-message ops are never blocked.
bool blockedByEarlierMessage(SyncOperation op, List<SyncOperation> all) {
  if (op.table != 'messages') return false;
  final conversationId = op.data['conversationId'];
  return all.any(
    (o) =>
        o.id != op.id &&
        o.table == 'messages' &&
        (o.status == SyncStatus.pending || o.status == SyncStatus.syncing) &&
        o.data['conversationId'] == conversationId &&
        (o.timestamp < op.timestamp ||
            (o.timestamp == op.timestamp && o.id.compareTo(op.id) < 0)),
  );
}
