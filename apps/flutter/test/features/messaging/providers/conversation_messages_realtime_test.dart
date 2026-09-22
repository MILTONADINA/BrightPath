import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/core/realtime/durable_event_models.dart';
import 'package:brightpath/features/messaging/providers/conversation_messages_realtime.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeFeed implements DurableEventFeed {
  late EventFeedMatcher matches;
  late EventBatchHandler onEvents;
  late EventResyncHandler onResync;
  var cancelled = false;

  @override
  EventFeedCancel subscribe({
    required EventFeedMatcher matches,
    required EventBatchHandler onEvents,
    required EventResyncHandler onResync,
  }) {
    this.matches = matches;
    this.onEvents = onEvents;
    this.onResync = onResync;
    return () => cancelled = true;
  }

  @override
  void wake() {}
}

DurableEventHint _hint({
  String conversationId = 'conversation-1',
  String entityType = 'conversation_message',
}) =>
    DurableEventHint(
      id: '11111111-1111-4111-8111-111111111111',
      type: EventFeedItemDtoTypeEnum.newMessage,
      entityType: entityType,
      entityId: '22222222-2222-4222-8222-222222222222',
      payload: {
        'conversationId': conversationId,
        'content': 'non-authoritative payload must be ignored',
      },
      occurredAt: DateTime.utc(2026, 9, 4),
    );

void main() {
  test('matching hint and resync invoke authoritative reconciliation only',
      () async {
    final feed = _FakeFeed();
    var reconciliations = 0;
    final cancel = subscribeConversationMessageEvents(
      feed,
      'conversation-1',
      () async => reconciliations++,
    );

    final matching = _hint();
    expect(feed.matches(matching), isTrue);
    await feed.onEvents([matching, matching]);
    expect(reconciliations, 1);

    expect(feed.matches(_hint(conversationId: 'conversation-2')), isFalse);
    expect(feed.matches(_hint(entityType: 'notification')), isFalse);
    await feed.onResync();
    expect(reconciliations, 2);

    cancel();
    expect(feed.cancelled, isTrue);
  });
}
