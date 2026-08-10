import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/offline/offline_error.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../data/message_history_cache.dart';
import '../data/message_mappers.dart';
import '../data/message_offline_queue.dart';
import '../models/message_models.dart';
import '../repositories/messages_repository.dart';
import 'conversation_messages_realtime.dart';
import 'conversation_messages_state.dart';

export 'conversation_messages_state.dart' show ConversationMessagesState;

part 'conversation_messages_send.dart';
part 'conversation_messages_history.dart';

class ConversationMessagesController {
  final MessagesRepository _repo;

  /// Queues an offline send so the typed message is retried, not dropped.
  /// Null → legacy remove+rethrow on any error (offline-unwired tests).
  final MessageOfflineEnqueue? _offlineEnqueue;
  final MessageOfflineAcknowledge? _offlineAcknowledge;
  final SyncOwnerScope Function()? _offlineOwnerScope;
  final MessageHistoryRead? _historyRead;
  final MessageHistoryWrite? _historyWrite;
  final String conversationId;
  final String currentUserId;

  ConversationMessagesState _state;
  ConversationMessagesState get state => _state;

  final List<void Function()> _listeners = [];
  String? _nextCursor;
  RealtimeChannel? _realtimeChannel;
  ConversationMessagesController({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
    MessageOfflineAcknowledge? offlineAcknowledge,
    SyncOwnerScope Function()? offlineOwnerScope,
    MessageHistoryRead? historyRead,
    MessageHistoryWrite? historyWrite,
    List<Message> queuedMessages = const [],
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue,
        _offlineAcknowledge = offlineAcknowledge,
        _offlineOwnerScope = offlineOwnerScope,
        _historyRead = historyRead,
        _historyWrite = historyWrite,
        _state = ConversationMessagesState(messages: queuedMessages) {
    _loadInitial();
    _realtimeChannel = subscribeMessages(conversationId, _handleRealtimeInsert);
  }

  /// Test-only constructor that skips async init and Supabase subscription.
  @visibleForTesting
  ConversationMessagesController.forTesting({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
    MessageOfflineAcknowledge? offlineAcknowledge,
    SyncOwnerScope Function()? offlineOwnerScope,
    MessageHistoryRead? historyRead,
    MessageHistoryWrite? historyWrite,
    List<Message> queuedMessages = const [],
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue,
        _offlineAcknowledge = offlineAcknowledge,
        _offlineOwnerScope = offlineOwnerScope,
        _historyRead = historyRead,
        _historyWrite = historyWrite,
        _state = ConversationMessagesState(messages: queuedMessages);

  void addListener(void Function() listener) => _listeners.add(listener);
  void removeListener(void Function() listener) => _listeners.remove(listener);

  void _updateState(ConversationMessagesState s) {
    _state = s;
    for (final l in _listeners) {
      l();
    }
  }

  Future<void> _loadInitial() async {
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        limit: 50,
      );
      await _persistHistoryBestEffort(result.data);
      _nextCursor = result.nextCursor;
      _updateState(
        _state.copyWith(
          messages: mergeConversationMessages(
            result.data.reversed,
            _state.messages,
          ),
          isLoading: false,
          hasMore: result.hasMore,
        ),
      );
    } catch (e) {
      final cached =
          isOfflineDioError(e) ? await _readHistoryBestEffort() : null;
      final messages = cached?.isAvailable == true
          ? mergeConversationMessages(cached!.messages, _state.messages)
          : _state.messages;
      _updateState(
        _state.copyWith(
          messages: messages,
          isLoading: false,
          hasMore: cached?.isAvailable == true ? false : _state.hasMore,
          error: cached?.isAvailable == true && messages.isEmpty ? null : e,
        ),
      );
    }
  }

  Future<void> loadMore() async {
    if (_state.isLoadingMore || !_state.hasMore || _nextCursor == null) return;
    _updateState(_state.copyWith(isLoadingMore: true));

    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        after: _nextCursor,
        limit: 50,
      );
      await _persistHistoryBestEffort(result.data);
      _nextCursor = result.nextCursor;
      _updateState(
        _state.copyWith(
          messages: [...result.data.reversed, ..._state.messages],
          isLoadingMore: false,
          hasMore: result.hasMore,
        ),
      );
    } catch (_) {
      _updateState(_state.copyWith(isLoadingMore: false));
    }
  }

  @visibleForTesting
  void handleRealtimeInsert(Map<String, dynamic> newRecord) =>
      _handleRealtimeInsert(newRecord);

  void _handleRealtimeInsert(Map<String, dynamic> newRecord) {
    final next = applyRealtimeInsert(_state.messages, newRecord, currentUserId);
    if (next != null) {
      _updateState(_state.copyWith(messages: next));
      final id = newRecord['id'];
      final committed = next.where((message) => message.id == id).toList();
      if (committed.isNotEmpty) {
        unawaited(_persistHistoryBestEffort(committed));
      }
    }
  }

  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) =>
      ConversationMessagesSend(this).sendDurably(
        content,
        contentType: contentType,
        attachmentUrl: attachmentUrl,
        replyToId: replyToId,
      );

  Future<void> markAsRead() async {
    if (_state.messages.isEmpty) return;
    final lastMessage = _state.messages.last;
    if (lastMessage.id.startsWith('pending_')) return;
    try {
      await _repo.markAsRead(
        conversationId: conversationId,
        lastReadMessageId: lastMessage.id,
      );
    } catch (_) {
      // Non-critical
    }
  }

  void dispose() {
    _realtimeChannel?.unsubscribe();
    _listeners.clear();
  }
}
