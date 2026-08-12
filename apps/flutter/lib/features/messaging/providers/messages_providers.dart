import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../data/message_offline_queue.dart';
import '../data/message_history_cache.dart';
import '../models/message_models.dart';
import '../repositories/messages_repository.dart';
import 'conversation_messages_controller.dart';

// Re-export so callers importing messages_providers.dart keep seeing
// ConversationMessagesController and ConversationMessagesState.
export 'conversation_messages_controller.dart'
    show ConversationMessagesController, ConversationMessagesState;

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
    final scope = ref.watch(
      authProvider.select(
        (auth) => (auth.status, auth.user?.id, auth.tenantId),
      ),
    );
    if (scope.$1 != AuthStatus.authenticated ||
        scope.$2 == null ||
        scope.$3 == null) {
      return const [];
    }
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

// ── Available Recipients Provider ──────────────────────────────────────

/// People the current user can start a new conversation with (tenant-scoped).
final availableRecipientsProvider =
    FutureProvider.autoDispose<List<MessageRecipient>>((ref) async {
  final repo = ref.read(messagesRepositoryProvider);
  return repo.availableRecipients();
});

// ── Controller Provider (family) ──────────────────────────────────────

final conversationMessagesProvider =
    Provider.autoDispose.family<ConversationMessagesController, String>(
  (ref, conversationId) {
    final repo = ref.read(messagesRepositoryProvider);
    ref.watch(
      authProvider.select(
        (auth) => (auth.status, auth.user?.id, auth.tenantId),
      ),
    );
    final authState = ref.read(authProvider);
    final tenantId = authState.tenantId;
    final userId = authState.user?.id;
    final historyCache = tenantId != null && userId != null
        ? MessageHistoryCache(ref.read(appDatabaseProvider).messagesDao)
        : null;

    final controller = ConversationMessagesController(
      repo: repo,
      conversationId: conversationId,
      currentUserId: authState.user?.id ?? '',
      // Offline sends are kept + queued for replay (DATA-LOSS fix) instead of
      // being silently dropped on a connectivity DioException.
      offlineEnqueue: ref.read(messageOfflineEnqueueProvider),
      offlineAcknowledge: ref.read(messageOfflineAcknowledgeProvider),
      offlineOwnerScope: () {
        final owner = ref.read(authProvider);
        return SyncOwnerScope.require(
          tenantId: owner.tenantId,
          userId: owner.user?.id,
        );
      },
      historyRead: historyCache == null
          ? null
          : () => historyCache.read(
                tenantId: tenantId!,
                userId: userId!,
                conversationId: conversationId,
              ),
      historyWrite: historyCache == null
          ? null
          : (messages) => historyCache.store(
                tenantId: tenantId!,
                userId: userId!,
                conversationId: conversationId,
                messages: messages,
              ),
      historyReplace: historyCache == null
          ? null
          : (messages) => historyCache.store(
                tenantId: tenantId!,
                userId: userId!,
                conversationId: conversationId,
                messages: messages,
                replace: true,
              ),
      queuedMessages: queuedMessagesForConversation(
        operations: ref.read(syncQueueProvider).all,
        tenantId: authState.tenantId ?? '',
        userId: authState.user?.id ?? '',
        conversationId: conversationId,
      ),
    );

    ref.onDispose(() => controller.dispose());

    return controller;
  },
);

// ── Reactive State Provider (watch this in widgets) ──────────────────

final conversationMessagesStateProvider =
    StreamProvider.autoDispose.family<ConversationMessagesState, String>(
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
