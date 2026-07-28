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
/// A chat-image composed offline starts as `file_uploads`, then its reconcile
/// POSTs `/messages`; excluding it let a later text overtake a slow image.
///
/// Returns true when [op] (a `messages` op or chat-image upload) must WAIT this
/// drain because an earlier-composed chat op for the SAME conversation is still
/// DELIVERABLE — i.e. `pending` (queued/backing off) or `syncing` (in flight).
/// Completed ops are removed from the queue, and a TERMINAL predecessor
/// (`failed` after retry exhaustion, or `conflicted`) will never send again, so
/// it must NOT block: without this status filter one permanently-failed message
/// froze every later message in the conversation as silently pending, forever.
/// Ownership is part of the stream key: a preserved user-A/tenant-A predecessor
/// is fenced from replay and must not freeze user B's same-id conversation.
/// Ordering key is (timestamp, id) for a deterministic total order on a
/// same-ms tie. Non-chat ops are never blocked.
bool blockedByEarlierMessage(SyncOperation op, List<SyncOperation> all) {
  final conversationId = _chatConversationId(op);
  if (conversationId == null) return false;
  return all.any(
    (o) =>
        o.id != op.id &&
        (o.status == SyncStatus.pending || o.status == SyncStatus.syncing) &&
        o.userId == op.userId &&
        o.tenantId == op.tenantId &&
        _chatConversationId(o) == conversationId &&
        (o.timestamp < op.timestamp ||
            (o.timestamp == op.timestamp && o.id.compareTo(op.id) < 0)),
  );
}

/// Serialize two in-flight writes only when they belong to the same owner.
///
/// A retained user-A claim must not freeze user B's same-id entity after an
/// account or tenant switch; user A is fenced and cannot finish under B.
bool blockedBySyncingSameOwnerEntity(
  SyncOperation op,
  List<SyncOperation> all,
) =>
    all.any(
      (other) =>
          other.id != op.id &&
          other.status == SyncStatus.syncing &&
          other.table == op.table &&
          other.entityId == op.entityId &&
          other.userId == op.userId &&
          other.tenantId == op.tenantId,
    );

String? _chatConversationId(SyncOperation op) {
  final isMessage = op.table == 'messages';
  final context = op.data['context'];
  final isChatUpload = op.table == 'file_uploads' &&
      (context == 'message' || context == 'chat' || context == 'chat_image');
  if (!isMessage && !isChatUpload) return null;
  final conversationId = op.data['conversationId'];
  return conversationId is String && conversationId.isNotEmpty
      ? conversationId
      : null;
}
