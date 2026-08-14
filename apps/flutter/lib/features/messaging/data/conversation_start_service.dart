import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../../../core/offline/sync_retry_policy.dart';

typedef CreateConversationCall = Future<String> Function({
  required List<String> participantIds,
  String type,
  String? name,
});

class ConversationStartResult {
  final String? conversationId;
  final bool queuedOffline;

  const ConversationStartResult.online(String id)
      : conversationId = id,
        queuedOffline = false;

  const ConversationStartResult.queued()
      : conversationId = null,
        queuedOffline = true;
}

/// Makes direct-conversation creation durable before leaving the compose flow.
class ConversationStartService {
  final CreateConversationCall _create;
  final bool Function() _isOnline;
  final Future<void> Function(SyncOperation) _enqueue;
  final SyncOwnerScope Function() _owner;
  final String Function() _newId;

  ConversationStartService({
    required CreateConversationCall create,
    required bool Function() isOnline,
    required Future<void> Function(SyncOperation) enqueue,
    required SyncOwnerScope Function() owner,
    String Function()? newId,
  })  : _create = create,
        _isOnline = isOnline,
        _enqueue = enqueue,
        _owner = owner,
        _newId = newId ?? const Uuid().v4;

  Future<ConversationStartResult> start(List<String> participantIds) async {
    final participants = participantIds.toSet().toList()..sort();
    if (participants.isEmpty) {
      throw ArgumentError.value(participantIds, 'participantIds', 'is empty');
    }
    // Capture the complete owner before the network attempt. A slow failure
    // may outlive the compose route or the signed-in session on a shared phone.
    final owner = _owner();
    if (!_isOnline()) return _queue(participants, owner);
    try {
      final id = await _create(participantIds: participants);
      return ConversationStartResult.online(id);
    } on DioException catch (error) {
      if (SyncRetryPolicy.isConnectivityError(error)) {
        return _queue(participants, owner);
      }
      rethrow;
    }
  }

  Future<ConversationStartResult> _queue(
    List<String> participants,
    SyncOwnerScope owner,
  ) async {
    final localId = _newId();
    await _enqueue(
      SyncOperation(
        id: 'conversation_$localId',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'direct:${participants.join(',')}',
        tenantId: owner.tenantId,
        userId: owner.userId,
        data: {
          offlineActionKey: createConversationOfflineAction,
          'participantIds': participants,
          'type': 'direct',
        },
      ),
    );
    return const ConversationStartResult.queued();
  }
}
