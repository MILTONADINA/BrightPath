import 'dart:async';

import 'package:flutter/foundation.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../../../core/offline/offline_error.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/realtime/durable_event_feed.dart';
import '../../../core/validation/sync_text_constraints.dart';
import '../data/message_history_cache.dart';
import '../data/message_history_metadata.dart';
import '../data/message_client_id.dart';
import '../data/message_mappers.dart';
import '../data/message_offline_queue.dart';
import '../models/message_models.dart';
import '../repositories/messages_repository.dart';
import 'conversation_messages_realtime.dart';
import 'conversation_messages_state.dart';

export 'conversation_messages_state.dart' show ConversationMessagesState;

part 'conversation_messages_send.dart';
part 'conversation_messages_history.dart';
part 'conversation_messages_load.dart';
part 'conversation_messages_backfill.dart';
part 'conversation_messages_realtime_insert.dart';
part 'conversation_messages_event_reconcile.dart';
part 'conversation_messages_read.dart';

class ConversationMessagesController {
  final MessagesRepository _repo;

  /// Queues an offline send so the typed message is retried, not dropped.
  /// Null → legacy remove+rethrow on any error (offline-unwired tests).
  final MessageOfflineEnqueue? _offlineEnqueue;
  final MessageOfflineAcknowledge? _offlineAcknowledge;
  final bool Function(String clientMessageId)? _maySendNow;
  final SyncOwnerScope Function()? _offlineOwnerScope;
  final MessageHistoryRead? _historyRead;
  final MessageHistoryWrite? _historyWrite;
  final MessageHistoryReplace? _historyReplace;
  final MessageHistoryStore? _historyStore;
  final Future<void> Function(Iterable<Message>)? _committedAcknowledge;
  final String conversationId;
  final String currentUserId;

  ConversationMessagesState _state;
  ConversationMessagesState get state => _state;

  final List<void Function()> _listeners = [];
  String? _nextCursor;
  MessageRealtimeCancel? _cancelRealtime;
  Future<void> _initialLoadFuture = Future<void>.value();
  Future<void>? _eventReconciliation;
  bool _eventReconcileAgain = false;
  bool _isBackfilling = false;
  bool _disposed = false;
  CacheLoadToken? _initialLoadToken;
  final List<Message> _fullRefreshRows = [];
  final Set<CacheLoadToken> _activeCacheLoads = {};
  final Set<String> _contiguousHistoryIds = {};
  MessageHistoryMetadata _historyMetadata = const MessageHistoryMetadata();
  ConversationMessagesController({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
    MessageOfflineAcknowledge? offlineAcknowledge,
    bool Function(String clientMessageId)? maySendNow,
    SyncOwnerScope Function()? offlineOwnerScope,
    MessageHistoryRead? historyRead,
    MessageHistoryWrite? historyWrite,
    MessageHistoryReplace? historyReplace,
    MessageHistoryStore? historyStore,
    Future<void> Function(Iterable<Message>)? committedAcknowledge,
    DurableEventFeed? eventFeed,
    MessageRealtimeSubscribe? realtimeSubscribe,
    List<Message> queuedMessages = const [],
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue,
        _offlineAcknowledge = offlineAcknowledge,
        _maySendNow = maySendNow,
        _offlineOwnerScope = offlineOwnerScope,
        _historyRead = historyRead,
        _historyWrite = historyWrite,
        _historyReplace = historyReplace,
        _historyStore = historyStore,
        _committedAcknowledge = committedAcknowledge,
        _state = ConversationMessagesState(messages: queuedMessages) {
    _initialLoadFuture = _loadInitial();
    if (eventFeed != null) {
      final cancel = subscribeConversationMessageEvents(
        eventFeed,
        conversationId,
        _requestEventReconciliation,
      );
      _cancelRealtime = () async => cancel();
    } else if (realtimeSubscribe != null) {
      _cancelRealtime = realtimeSubscribe(
        conversationId,
        _handleRealtimeInsert,
        () => unawaited(_backfillLatest().then((_) {})),
      );
    }
  }

  /// Test-only constructor that skips async init and event-feed subscription.
  @visibleForTesting
  ConversationMessagesController.forTesting({
    required MessagesRepository repo,
    required this.conversationId,
    required this.currentUserId,
    MessageOfflineEnqueue? offlineEnqueue,
    MessageOfflineAcknowledge? offlineAcknowledge,
    bool Function(String clientMessageId)? maySendNow,
    SyncOwnerScope Function()? offlineOwnerScope,
    MessageHistoryRead? historyRead,
    MessageHistoryWrite? historyWrite,
    MessageHistoryReplace? historyReplace,
    MessageHistoryStore? historyStore,
    Future<void> Function(Iterable<Message>)? committedAcknowledge,
    List<Message> queuedMessages = const [],
  })  : _repo = repo,
        _offlineEnqueue = offlineEnqueue,
        _offlineAcknowledge = offlineAcknowledge,
        _maySendNow = maySendNow,
        _offlineOwnerScope = offlineOwnerScope,
        _historyRead = historyRead,
        _historyWrite = historyWrite,
        _historyReplace = historyReplace,
        _historyStore = historyStore,
        _committedAcknowledge = committedAcknowledge,
        _state = ConversationMessagesState(messages: queuedMessages);

  void addListener(void Function() listener) => _listeners.add(listener);
  void removeListener(void Function() listener) => _listeners.remove(listener);

  void _updateState(ConversationMessagesState s) {
    _state = s;
    for (final l in _listeners) {
      l();
    }
  }

  Future<void> _loadInitial() =>
      ConversationMessagesLoad(this).loadInitialPage();

  CacheLoadToken _beginHistoryLoad() {
    final scope = 'messages:$currentUserId:$conversationId';
    final token = beginScopedCacheLoad(
      '$scope:history',
      durableScope: scope,
    );
    _activeCacheLoads.add(token);
    return token;
  }

  void _finishHistoryLoad(CacheLoadToken token) {
    _activeCacheLoads.remove(token);
    token.invalidate();
  }

  Future<void> loadMore() => ConversationMessagesLoad(this).loadMorePage();

  Future<void> markAsRead() => ConversationMessagesRead(this).markAsRead();

  @visibleForTesting
  void handleRealtimeInsert(Map<String, dynamic> newRecord) =>
      _handleRealtimeInsert(newRecord);

  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) =>
      ConversationMessagesSend(this).sendDurably(
        content,
        contentType: contentType,
        attachmentFileId: attachmentFileId,
        replyToId: replyToId,
      );

  void dispose() {
    _disposed = true;
    for (final token in _activeCacheLoads) {
      token.invalidate();
    }
    _activeCacheLoads.clear();
    final cancel = _cancelRealtime;
    if (cancel != null) unawaited(cancel());
    _listeners.clear();
  }
}
