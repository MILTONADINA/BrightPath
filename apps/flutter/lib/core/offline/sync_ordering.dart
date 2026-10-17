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
/// DELIVERABLE — i.e. `pending` (queued/backing off), `syncing` (in flight),
/// or `indeterminate` (a stable-identity reconciliation is still required).
/// Completed ops are removed from the queue, and a TERMINAL predecessor
/// (`failed` after retry exhaustion, or `conflicted`) will never send again, so
/// it must NOT block: without this status filter one permanently-failed message
/// froze every later message in the conversation as silently pending, forever.
/// Ownership is part of the stream key: a preserved user-A/tenant-A predecessor
/// is fenced from replay and must not freeze user B's same-id conversation.
/// New operations use a durable monotonic enqueue sequence. Legacy operations
/// without one fall back to (timestamp,id) so an upgrade never strands them.
bool blockedByEarlierMessage(SyncOperation op, List<SyncOperation> all) {
  final conversationId = _chatConversationId(op);
  if (conversationId == null) return false;
  return all.any(
    (o) =>
        o.id != op.id &&
        _isDeliverable(o.status) &&
        o.userId == op.userId &&
        o.tenantId == op.tenantId &&
        _chatConversationId(o) == conversationId &&
        _isEarlier(o, op),
  );
}

/// Preserve ordered successor intent for one stable domain entity. In
/// particular, a base-less grade edit cannot pass the ambiguous predecessor
/// whose server equality/version is needed to classify that later edit.
bool blockedByEarlierEntityIntent(
  SyncOperation operation,
  List<SyncOperation> all,
) =>
    all.any(
      (candidate) =>
          candidate.id != operation.id &&
          candidate.table == operation.table &&
          candidate.entityId == operation.entityId &&
          candidate.userId == operation.userId &&
          candidate.tenantId == operation.tenantId &&
          _isEarlier(candidate, operation) &&
          (_isDeliverable(candidate.status) ||
              (_isAmbiguousGradeCreate(candidate) &&
                  (candidate.status == SyncStatus.failed ||
                      candidate.status == SyncStatus.conflicted))),
    );

bool _isDeliverable(SyncStatus status) =>
    status == SyncStatus.pending ||
    status == SyncStatus.syncing ||
    status == SyncStatus.indeterminate;

bool _isAmbiguousGradeCreate(SyncOperation operation) =>
    operation.table == 'grades' && operation.data['_client_intent'] == 'create';

bool _isEarlier(SyncOperation candidate, SyncOperation operation) {
  final left = candidate.enqueueSequence;
  final right = operation.enqueueSequence;
  if (left != null && right != null) return left < right;
  return candidate.timestamp < operation.timestamp ||
      (candidate.timestamp == operation.timestamp &&
          candidate.id.compareTo(operation.id) < 0);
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
