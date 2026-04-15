import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../models/message_models.dart';
import '../repositories/messages_repository.dart';

// ── Repository Provider ────────────────────────────────────────────────

final messagesRepositoryProvider = Provider<MessagesRepository>((ref) {
  return MessagesRepository(ref.read(apiClientProvider));
});

// ── Conversations List Provider ────────────────────────────────────────

final conversationsProvider =
    AsyncNotifierProvider<ConversationsNotifier, List<Conversation>>(
  ConversationsNotifier.new,
);

class ConversationsNotifier extends AsyncNotifier<List<Conversation>> {
  @override
  Future<List<Conversation>> build() async {
    final repo = ref.read(messagesRepositoryProvider);
    return repo.listConversations();
  }

  Future<void> refresh() async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      final repo = ref.read(messagesRepositoryProvider);
      return repo.listConversations();
    });
  }
}

// ── Messages State ─────────────────────────────────────────────────────

class ConversationMessagesState {
  final List<Message> messages;
  final bool isLoading;
  final bool hasMore;
  final bool isLoadingMore;
  final Object? error;

  const ConversationMessagesState({
    this.messages = const [],
    this.isLoading = true,
    this.hasMore = true,
    this.isLoadingMore = false,
    this.error,
  });

  ConversationMessagesState copyWith({
    List<Message>? messages,
    bool? isLoading,
    bool? hasMore,
    bool? isLoadingMore,
    Object? error,
  }) =>
      ConversationMessagesState(
        messages: messages ?? this.messages,
        isLoading: isLoading ?? this.isLoading,
        hasMore: hasMore ?? this.hasMore,
        isLoadingMore: isLoadingMore ?? this.isLoadingMore,
        error: error,
      );
}

// ── Conversation Messages Controller ──────────────────────────────────

class ConversationMessagesController {
  final MessagesRepository _repo;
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
  }) : _repo = repo {
    _loadInitial();
    _subscribeToRealtime();
  }

  /// Test-only constructor that skips async init and Supabase subscription.
  @visibleForTesting
  ConversationMessagesController.forTesting({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
  }) : _repo = repo;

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
      ));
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
      ));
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

    final optimistic = Message(
      id: 'pending_$clientMessageId',
      conversationId: conversationId,
      sender: MessageSender(id: currentUserId),
      content: content,
      contentType: contentType,
      attachmentUrl: attachmentUrl,
      clientMessageId: clientMessageId,
      replyToId: replyToId,
      createdAt: DateTime.now(),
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
      ));
    } catch (e) {
      _updateState(_state.copyWith(
        messages: _state.messages
            .where((m) => m.clientMessageId != clientMessageId)
            .toList(),
      ));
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
          callback: (payload) {
            _handleRealtimeInsert(payload.newRecord);
          },
        )
        .subscribe();
  }

  void _handleRealtimeInsert(Map<String, dynamic> newRecord) {
    final senderId = newRecord['sender_id'] as String?;
    if (senderId == currentUserId) return;

    final message = Message(
      id: newRecord['id'] as String,
      conversationId: newRecord['conversation_id'] as String,
      sender: MessageSender(id: senderId ?? ''),
      content: newRecord['content'] as String? ?? '',
      contentType: newRecord['message_type'] as String? ?? 'text',
      replyToId: newRecord['reply_to_id'] as String?,
      isEdited: newRecord['is_edited'] as bool? ?? false,
      createdAt: newRecord['created_at'] != null
          ? DateTime.parse(newRecord['created_at'] as String)
          : DateTime.now(),
    );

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

// ── Controller Provider (family) ──────────────────────────────────────

final conversationMessagesProvider = Provider.autoDispose
    .family<ConversationMessagesController, String>(
  (ref, conversationId) {
    final repo = ref.read(messagesRepositoryProvider);
    final authState = ref.read(authProvider);

    final controller = ConversationMessagesController(
      repo: repo,
      conversationId: conversationId,
      currentUserId: authState.user?.id ?? '',
    );

    ref.onDispose(() => controller.dispose());

    return controller;
  },
);

// ── Reactive State Provider (watch this in widgets) ──────────────────

final conversationMessagesStateProvider = StreamProvider.autoDispose
    .family<ConversationMessagesState, String>(
  (ref, conversationId) {
    final controller = ref.watch(conversationMessagesProvider(conversationId));

    // Create a stream from the controller's listener mechanism
    final streamController =
        StreamController<ConversationMessagesState>.broadcast();

    // Emit initial state
    streamController.add(controller.state);

    // Listen for changes
    void listener() {
      if (!streamController.isClosed) {
        streamController.add(controller.state);
      }
    }

    controller.addListener(listener);

    ref.onDispose(() {
      controller.removeListener(listener);
      streamController.close();
    });

    return streamController.stream;
  },
);
