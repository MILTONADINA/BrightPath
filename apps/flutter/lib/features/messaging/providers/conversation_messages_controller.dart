import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../data/message_mappers.dart';
import '../data/message_offline_queue.dart';
import '../repositories/messages_repository.dart';
import 'conversation_messages_state.dart';

export 'conversation_messages_state.dart' show ConversationMessagesState;

class ConversationMessagesController {
  final MessagesRepository _repo;

  /// Queues an offline send so the typed message is retried, not dropped.
  /// Null → legacy remove+rethrow on any error (offline-unwired tests).
  final MessageOfflineEnqueue? _offlineEnqueue;
  final String conversationId;
  final String currentUserId;

  ConversationMessagesState _state = const ConversationMessagesState();
  ConversationMessagesState get state => _state;

  final List<void Function()> _listeners = [];
  String? _nextCursor;
  RealtimeChannel? _realtimeChannel;
  ConversationMessagesController({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue {
    _loadInitial();
    _subscribeToRealtime();
  }

  /// Test-only constructor that skips async init and Supabase subscription.
  @visibleForTesting
  ConversationMessagesController.forTesting({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue;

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
      _nextCursor = result.nextCursor;
      _updateState(_state.copyWith(
        messages: result.data.reversed.toList(),
        isLoading: false,
        hasMore: result.hasMore,
      ),);
    } catch (e) {
      _updateState(_state.copyWith(isLoading: false, error: e));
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
      _nextCursor = result.nextCursor;
      _updateState(_state.copyWith(
        messages: [...result.data.reversed, ..._state.messages],
        isLoadingMore: false,
        hasMore: result.hasMore,
      ),);
    } catch (_) {
      _updateState(_state.copyWith(isLoadingMore: false));
    }
  }

  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    final clientMessageId =
        '${currentUserId}_${DateTime.now().millisecondsSinceEpoch}';
    final optimistic = buildOptimisticMessage(
      conversationId: conversationId,
      senderId: currentUserId,
      content: content,
      contentType: contentType,
      attachmentUrl: attachmentUrl,
      clientMessageId: clientMessageId,
      replyToId: replyToId,
    );
    _updateState(_state.copyWith(messages: [..._state.messages, optimistic]));

    try {
      final sent = await _repo.sendMessage(
        conversationId: conversationId,
        content: content,
        clientMessageId: clientMessageId,
        contentType: contentType,
        attachmentUrl: attachmentUrl,
        replyToId: replyToId,
      );
      _updateState(_state.copyWith(
        messages: _state.messages
            .map((m) => m.clientMessageId == clientMessageId ? sent : m)
            .toList(),
      ),);
    } catch (e) {
      // DATA-LOSS FIX: a connectivity-only failure never reached the server —
      // KEEP the optimistic bubble + queue for replay, don't drop the text.
      final enqueue = _offlineEnqueue;
      if (enqueue != null && isOfflineSendError(e)) {
        await enqueue(
          conversationId: conversationId,
          content: content,
          clientMessageId: clientMessageId,
          contentType: contentType,
          attachmentUrl: attachmentUrl,
          replyToId: replyToId,
        );
        return; // optimistic stays; syncs when back online
      }
      // Real server error (4xx/5xx) — keep the existing rollback + rethrow.
      _updateState(_state.copyWith(
        messages: _state.messages
            .where((m) => m.clientMessageId != clientMessageId)
            .toList(),
      ),);
      rethrow;
    }
  }

  void _subscribeToRealtime() {
    final supabase = Supabase.instance.client;
    _realtimeChannel = supabase.channel('messages:$conversationId');

    _realtimeChannel!
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'conversation_messages',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'conversation_id',
            value: conversationId,
          ),
          callback: (payload) => _handleRealtimeInsert(payload.newRecord),
        )
        .subscribe();
  }

  @visibleForTesting
  void handleRealtimeInsert(Map<String, dynamic> newRecord) =>
      _handleRealtimeInsert(newRecord);

  void _handleRealtimeInsert(Map<String, dynamic> newRecord) {
    if ((newRecord['sender_id'] as String?) == currentUserId) return;
    final message = messageFromRealtimeRecord(newRecord);
    if (_state.messages.any((m) => m.id == message.id)) return;
    _updateState(_state.copyWith(messages: [..._state.messages, message]));
  }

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
