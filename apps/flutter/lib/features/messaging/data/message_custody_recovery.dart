import '../../../core/offline/sync_queue.dart'
    show SyncOperation, SyncOperationType;

/// Custody outcome for chat intents already queued on this device (FR-009,
/// BP-OFFLINE-INTENT-001). Queued sends are never displayed or drained for a
/// principal other than the session owner; instead of disappearing silently,
/// the device reports them as retained or locked so the user gets an explicit
/// recovery path. Nothing here purges or sends another principal's intent.
class MessageCustodyRecovery {
  const MessageCustodyRecovery({
    required this.retainedIntents,
    required this.lockedForeignIntents,
  });

  /// Queued message intents owned by the current tenant+user (shown and drained).
  final int retainedIntents;

  /// Queued message intents owned by another tenant or user on this device.
  /// They stay locked: not shown, not sent, not purged by this session.
  final int lockedForeignIntents;

  bool get requiresRecovery => lockedForeignIntents > 0;

  static const empty = MessageCustodyRecovery(
    retainedIntents: 0,
    lockedForeignIntents: 0,
  );
}

/// Classifies queued `messages` create intents against the authenticated
/// session. Operations without an owner are treated as foreign (fail closed).
MessageCustodyRecovery messageCustodyRecovery({
  required Iterable<SyncOperation> operations,
  required String tenantId,
  required String userId,
}) {
  var retained = 0;
  var locked = 0;
  for (final operation in operations) {
    if (operation.table != 'messages' ||
        operation.type != SyncOperationType.create) {
      continue;
    }
    final owned = tenantId.isNotEmpty &&
        userId.isNotEmpty &&
        operation.tenantId == tenantId &&
        operation.userId == userId;
    if (owned) {
      retained++;
    } else {
      locked++;
    }
  }
  return MessageCustodyRecovery(
    retainedIntents: retained,
    lockedForeignIntents: locked,
  );
}
