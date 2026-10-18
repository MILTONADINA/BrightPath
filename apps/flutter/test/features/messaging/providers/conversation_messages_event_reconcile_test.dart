import 'dart:async';
import 'dart:collection';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/core/realtime/durable_event_models.dart';
import 'package:brightpath/features/messaging/providers/conversation_messages_controller.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/async_wait.dart';
import '../../../helpers/fake_secure_storage.dart';

class _QueuedApiClient extends ApiClient {
  _QueuedApiClient() : super(storage: FakeSecureStorage());

  final requests = Queue<Completer<Map<String, dynamic>>>();

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    expect(path, '/messages');
    final pending = Completer<Map<String, dynamic>>();
    requests.add(pending);
    return Response<T>(
      data: await pending.future as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

class _FakeFeed implements DurableEventFeed {
  late EventFeedMatcher matches;
  late EventBatchHandler onEvents;
  late EventResyncHandler onResync;

  @override
  EventFeedCancel subscribe({
    required EventFeedMatcher matches,
    required EventBatchHandler onEvents,
    required EventResyncHandler onResync,
  }) {
    this.matches = matches;
    this.onEvents = onEvents;
    this.onResync = onResync;
    return () {};
  }

  @override
  void wake() {}
}

Map<String, dynamic> _message(String id, String content) => {
      'id': id,
      'conversationId': 'conversation-1',
      'sender': {'id': 'other'},
      'content': content,
      'contentType': 'text',
      'isEdited': false,
      'createdAt':
          id == 'old' ? '2026-09-04T11:59:00.000Z' : '2026-09-04T12:00:00.000Z',
    };

DurableEventHint _hint() => DurableEventHint(
      id: '11111111-1111-4111-8111-111111111111',
      type: EventFeedItemDtoTypeEnum.newMessage,
      entityType: 'conversation_message',
      entityId: '22222222-2222-4222-8222-222222222222',
      payload: {
        'conversationId': 'conversation-1',
        'content': 'forged hint body',
      },
      occurredAt: DateTime.utc(2026, 9, 4, 12),
    );

void main() {
  test('hint overlapping initial load waits, then installs only REST state',
      () async {
    final api = _QueuedApiClient();
    final feed = _FakeFeed();
    final controller = ConversationMessagesController(
      repo: MessagesRepository(api),
      conversationId: 'conversation-1',
      currentUserId: 'me',
      eventFeed: feed,
    );
    addTearDown(controller.dispose);
    await waitForCondition(
      () => api.requests.length == 1,
      reason: 'initial conversation REST request',
    );

    final hint = _hint();
    expect(feed.matches(hint), isTrue);
    final reconciliation = feed.onEvents([hint]);
    api.requests.removeFirst().complete({
      'data': [_message('old', 'initial REST state')],
      'hasMore': false,
    });
    await waitForCondition(
      () => api.requests.length == 1,
      reason: 'event reconciliation REST request after initial load',
    );
    api.requests.removeFirst().complete({
      'data': [
        _message('new', 'authoritative REST body'),
        _message('old', 'initial REST state'),
      ],
      'hasMore': false,
    });

    await reconciliation;

    expect(controller.state.messages.map((message) => message.id), [
      'old',
      'new',
    ]);
    expect(controller.state.messages.last.content, 'authoritative REST body');
    expect(
      controller.state.messages
          .any((message) => message.content == 'forged hint body'),
      isFalse,
    );
  });
}
