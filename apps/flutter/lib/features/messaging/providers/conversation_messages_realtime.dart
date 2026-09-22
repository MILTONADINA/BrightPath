import '../../../core/realtime/durable_event_feed.dart';
import '../../../core/realtime/durable_event_models.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';

typedef MessageRealtimeCancel = Future<void> Function();

/// Legacy test seam retained while historical cache-race tests are migrated.
/// Production never supplies this callback and never consumes provider rows.
typedef MessageRealtimeSubscribe = MessageRealtimeCancel Function(
  String conversationId,
  void Function(Map<String, dynamic>) onInsert,
  void Function() onReconnect,
);

bool _belongsToConversation(
  DurableEventHint event,
  String conversationId,
) =>
    event.type == EventFeedItemDtoTypeEnum.newMessage &&
    event.entityType == 'conversation_message' &&
    event.payload['conversationId'] == conversationId;

/// Subscribe a conversation to the shared app-level feed transport.
///
/// The hint body is deliberately discarded. Both ordinary hints and a cursor
/// gap invoke the same authenticated message-history reconciliation.
EventFeedCancel subscribeConversationMessageEvents(
  DurableEventFeed feed,
  String conversationId,
  Future<void> Function() reconcileAuthoritatively,
) =>
    feed.subscribe(
      matches: (event) => _belongsToConversation(event, conversationId),
      onEvents: (_) => reconcileAuthoritatively(),
      onResync: reconcileAuthoritatively,
    );
