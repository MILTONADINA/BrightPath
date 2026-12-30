import 'dart:async';

import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/core/realtime/durable_event_models.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:flutter_test/flutter_test.dart';

class _CursorStore implements EventCursorStore {
  _CursorStore([this.value]);

  String? value;
  bool rejectWrites = false;
  final writes = <String>[];
  final order = <String>[];

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String cursor) async {
    if (rejectWrites) throw StateError('checkpoint unavailable');
    order.add('write:$cursor');
    writes.add(cursor);
    value = cursor;
  }
}

class _FakeTimer implements Timer {
  _FakeTimer(this.duration, this.callback);

  final Duration duration;
  final void Function() callback;
  bool _active = true;

  void fire() {
    if (!_active) return;
    _active = false;
    callback();
  }

  @override
  void cancel() => _active = false;

  @override
  bool get isActive => _active;

  @override
  int get tick => _active ? 0 : 1;
}

DurableEventHint _messageHint(String conversationId) => DurableEventHint(
      id: '11111111-1111-4111-8111-111111111111',
      type: EventFeedItemDtoTypeEnum.newMessage,
      entityType: 'conversation_message',
      entityId: '22222222-2222-4222-8222-222222222222',
      payload: {
        'conversationId': conversationId,
        'content': 'must never become rendered state',
      },
      occurredAt: DateTime.utc(2026, 9, 4),
    );

DurableEventPage _page({
  required String cursor,
  List<DurableEventHint> events = const [],
  bool hasMore = false,
  bool resyncRequired = false,
  Duration retryAfter = const Duration(seconds: 10),
}) =>
    DurableEventPage(
      events: events,
      nextCursor: cursor,
      hasMore: hasMore,
      resyncRequired: resyncRequired,
      retryAfter: retryAfter,
    );

Future<void> _drain() async {
  for (var turn = 0; turn < 10; turn++) {
    await Future<void>.delayed(Duration.zero);
  }
}

Future<void> _expectInFlightTransitionReplays({
  required void Function(DurableEventFeedMultiplexer feed) deactivate,
  required void Function(DurableEventFeedMultiplexer feed) reactivate,
}) async {
  final firstResponse = Completer<DurableEventPage>();
  final store = _CursorStore('before');
  final requested = <String?>[];
  var reconciliations = 0;
  final feed = DurableEventFeedMultiplexer(
    fetchPage: ({after, limit = 25}) {
      requested.add(after);
      if (requested.length == 1) return firstResponse.future;
      return Future.value(
        _page(cursor: 'after', events: [_messageHint('conversation-a')]),
      );
    },
    cursorStore: store,
  );
  feed.subscribe(
    matches: (_) => true,
    onEvents: (_) async => reconciliations++,
    onResync: () async {},
  );

  final interrupted = feed.pollOnce();
  await _drain();
  deactivate(feed);
  firstResponse.complete(
    _page(cursor: 'after', events: [_messageHint('conversation-a')]),
  );
  await interrupted;

  expect(reconciliations, 0);
  expect(store.writes, isEmpty);
  reactivate(feed);
  await feed.pollOnce();
  expect(requested, ['before', 'before']);
  expect(reconciliations, 1);
  expect(store.writes, ['after']);
  feed.dispose();
}

void main() {
  test('generated DTO adapter rejects malformed cursor-bearing success', () {
    final dto = EventFeedResponseDto(
      (builder) => builder
        ..events.replace(const [])
        ..pagination = EventFeedResponseDtoPaginationEnum.LIVE_KEYSET
        ..nextCursor = ''
        ..hasMore = false
        ..resyncRequired = false
        ..retryAfterMs = 10000,
    );
    expect(
      () => DurableEventPage.fromDto(dto),
      throwsFormatException,
    );
  });

  test('first anchor reconciles active subscribers before checkpointing',
      () async {
    final store = _CursorStore();
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async {
        expect(after, isNull);
        return _page(cursor: 'anchor');
      },
      cursorStore: store,
    );
    feed.subscribe(
      matches: (_) => true,
      onEvents: (_) async {},
      onResync: () async => store.order.add('resync'),
    );

    await feed.pollOnce();

    expect(store.order, ['resync', 'write:anchor']);
    feed.dispose();
  });

  test('two feature subscribers share one fetch and acknowledge after both',
      () async {
    final store = _CursorStore('before');
    var fetches = 0;
    final handled = <String>[];
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async {
        fetches++;
        expect(after, 'before');
        return _page(
          cursor: 'after',
          events: [_messageHint('conversation-a')],
        );
      },
      cursorStore: store,
    );
    for (final subscriber in ['first', 'second']) {
      feed.subscribe(
        matches: (event) => event.entityType == 'conversation_message',
        onEvents: (events) async {
          expect(events, hasLength(1));
          handled.add(subscriber);
        },
        onResync: () async {},
      );
    }

    await feed.pollOnce();

    expect(fetches, 1);
    expect(handled, ['first', 'second']);
    expect(store.writes, ['after']);
    feed.dispose();
  });

  test('failed authoritative reconciliation retains the prior cursor',
      () async {
    final store = _CursorStore('before');
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async => _page(
        cursor: 'after',
        events: [_messageHint('conversation-a')],
      ),
      cursorStore: store,
    );
    feed.subscribe(
      matches: (_) => true,
      onEvents: (_) => Future<void>.error(StateError('REST catch-up failed')),
      onResync: () async {},
    );

    await expectLater(feed.pollOnce(), throwsStateError);

    expect(store.value, 'before');
    expect(store.writes, isEmpty);
    feed.dispose();
  });

  test('failed checkpoint leaves memory and storage on the prior cursor',
      () async {
    final store = _CursorStore('before')..rejectWrites = true;
    final requested = <String?>[];
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async {
        requested.add(after);
        return _page(cursor: 'after', events: [_messageHint('conversation-a')]);
      },
      cursorStore: store,
    );
    feed.subscribe(
      matches: (_) => true,
      onEvents: (_) async {},
      onResync: () async {},
    );

    await expectLater(feed.pollOnce(), throwsStateError);
    store.rejectWrites = false;
    await feed.pollOnce();

    expect(requested, ['before', 'before']);
    expect(store.value, 'after');
    feed.dispose();
  });

  test('resync-required reconciles before replacing the retained cursor',
      () async {
    final store = _CursorStore('expired')..order.clear();
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async => _page(
        cursor: 'new-anchor',
        resyncRequired: true,
      ),
      cursorStore: store,
    );
    feed.subscribe(
      matches: (_) => true,
      onEvents: (_) async {},
      onResync: () async => store.order.add('resync'),
    );

    await feed.pollOnce();

    expect(store.order, ['resync', 'write:new-anchor']);
    feed.dispose();
  });

  test(
    'backgrounding during a fetch replays without dispatch or checkpoint',
    () => _expectInFlightTransitionReplays(
      deactivate: (feed) => feed.setForeground(false),
      reactivate: (feed) => feed.setForeground(true),
    ),
  );

  test(
    'connectivity loss during a fetch replays without advancing',
    () => _expectInFlightTransitionReplays(
      deactivate: (feed) => feed.setOnline(false),
      reactivate: (feed) => feed.setOnline(true),
    ),
  );

  test('offline/background pause and reconnect/resume/wake one scheduler',
      () async {
    final timers = <_FakeTimer>[];
    var fetches = 0;
    final feed = DurableEventFeedMultiplexer(
      fetchPage: ({after, limit = 25}) async {
        fetches++;
        return _page(cursor: 'cursor-$fetches');
      },
      cursorStore: _CursorStore('start'),
      timerFactory: (duration, callback) {
        final timer = _FakeTimer(duration, callback);
        timers.add(timer);
        return timer;
      },
    );

    feed.setOnline(false);
    feed.start();
    expect(timers, isEmpty);

    feed.setOnline(true); // verified reconnect
    expect(timers.last.duration, Duration.zero);
    timers.last.fire();
    await _drain();
    expect(fetches, 1);
    expect(timers.last.duration, const Duration(seconds: 10));

    feed.setForeground(false);
    expect(timers.last.isActive, isFalse);
    feed.setForeground(true); // app resume
    expect(timers.last.duration, Duration.zero);
    timers.last.fire();
    await _drain();
    expect(fetches, 2);

    feed.wake(); // push wake uses the same loop
    expect(timers.last.duration, Duration.zero);
    timers.last.fire();
    await _drain();
    expect(fetches, 3);
    feed.dispose();
  });
}
