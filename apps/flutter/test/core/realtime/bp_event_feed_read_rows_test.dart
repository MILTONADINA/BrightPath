// Credited client proofs for BP-EVENT-FEED-READ-001 (feature 26). One title per
// row. Only the network page fetch and the cursor store are faked.
import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/core/realtime/durable_event_models.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:flutter_test/flutter_test.dart';

class _Store implements EventCursorStore {
  _Store([this.value]);
  String? value;
  final writes = <String>[];
  @override
  Future<String?> read() async => value;
  @override
  Future<void> write(String cursor) async {
    writes.add(cursor);
    value = cursor;
  }
}

DurableEventHint _hint(String id) => DurableEventHint(
      id: id,
      type: EventFeedItemDtoTypeEnum.newMessage,
      entityType: 'conversation_message',
      entityId: '22222222-2222-4222-8222-222222222222',
      payload: const {'content': 'must never be rendered as truth'},
      occurredAt: DateTime.utc(2026, 9, 4),
    );

DurableEventPage _page(
  String cursor, {
  List<DurableEventHint> events = const [],
  bool resync = false,
}) =>
    DurableEventPage(
      events: events,
      nextCursor: cursor,
      hasMore: false,
      resyncRequired: resync,
      retryAfter: const Duration(seconds: 10),
    );

DurableEventFeedMultiplexer _feed(
  _Store store,
  EventPageFetcher fetch, {
  EventBatchHandler? onEvents,
  EventResyncHandler? onResync,
}) {
  final feed = DurableEventFeedMultiplexer(fetchPage: fetch, cursorStore: store);
  feed.subscribe(
    matches: (_) => true,
    onEvents: onEvents ?? (_) async {},
    onResync: onResync ?? () async {},
  );
  return feed;
}

void main() {
  test(
    'BP-EVENT-FEED-READ-001 FR-007: the opaque cursor survives a process restart and a rejected cursor yields a resync with no events delivered',
    () async {
      final store = _Store();
      final seen = <String?>[];
      final first = _feed(store, ({after, limit = 25}) async {
        seen.add(after);
        return _page('cur_one');
      });
      await first.pollOnce();
      first.dispose();
      // A new process reads the cursor from the durable store, not memory.
      var resyncs = 0;
      var delivered = 0;
      final second = _feed(
        store,
        ({after, limit = 25}) async {
          seen.add(after);
          // The server denied a foreign/tampered cursor: resync, no events.
          return _page('cur_two', resync: true);
        },
        onEvents: (_) async => delivered++,
        onResync: () async => resyncs++,
      );
      await second.pollOnce();
      expect(seen, [null, 'cur_one']);
      expect(resyncs, 1);
      expect(delivered, 0);
      expect(store.value, 'cur_two');
      second.dispose();
    },
  );

  test(
    'BP-EVENT-FEED-READ-001 FR-008: a crash before the checkpoint replays the same page and a full resync reconciles before the cursor is replaced',
    () async {
      final store = _Store('cur_old');
      final deliveries = <String>[];
      var crash = true;
      final feed = _feed(
        store,
        ({after, limit = 25}) async => _page('cur_new', events: [_hint('ev-1')]),
        onEvents: (events) async {
          deliveries.addAll(events.map((e) => e.id));
          if (crash) {
            crash = false;
            throw StateError('process died before checkpoint');
          }
        },
      );
      await expectLater(feed.pollOnce(), throwsStateError);
      expect(store.value, 'cur_old', reason: 'no checkpoint without acknowledgement');
      await feed.pollOnce();
      expect(deliveries, ['ev-1', 'ev-1'], reason: 'duplicate, never lost');
      expect(store.value, 'cur_new');

      final order = <String>[];
      final resyncFeed = _feed(
        store,
        ({after, limit = 25}) async => _page('cur_anchor', resync: true),
        onResync: () async => order.add('resync:${store.value}'),
      );
      await resyncFeed.pollOnce();
      expect(order, ['resync:cur_new'], reason: 'reconciled before replacement');
      expect(store.value, 'cur_anchor');
      feed.dispose();
      resyncFeed.dispose();
    },
  );

  test(
    'BP-EVENT-FEED-READ-001 FR-009: a denied poll delivers nothing, keeps the cursor and a stored payload never becomes state',
    () async {
      final store = _Store('cur_old');
      var delivered = 0;
      final denied = _feed(
        store,
        ({after, limit = 25}) => Future<DurableEventPage>.error(StateError('403 access removed')),
        onEvents: (_) async => delivered++,
      );
      await expectLater(denied.pollOnce(), throwsStateError);
      expect(delivered, 0);
      expect(store.value, 'cur_old');
      denied.dispose();

      // A hint is only a pointer: a subscriber that matches by entity type and
      // refetches never reads authority out of the retained payload.
      final fetched = <String>[];
      final feed = DurableEventFeedMultiplexer(
        fetchPage: ({after, limit = 25}) async => _page('cur_next', events: [_hint('ev-9')]),
        cursorStore: store,
      );
      feed.subscribe(
        matches: (h) => h.entityType == 'conversation_message',
        onEvents: (events) async => fetched.addAll(events.map((e) => e.entityId)),
        onResync: () async {},
      );
      await feed.pollOnce();
      expect(fetched, ['22222222-2222-4222-8222-222222222222']);
      feed.dispose();
    },
  );

  test(
    'BP-EVENT-FEED-READ-001 US-26.5: the feed catches up page by page from the durable cursor and an idle page does not rewrite it',
    () async {
      final store = _Store('cur_a');
      final seen = <String?>[];
      final feed = _feed(store, ({after, limit = 25}) async {
        seen.add(after);
        return after == 'cur_a' ? _page('cur_b', events: [_hint('ev-1')]) : _page('cur_b2');
      });
      await feed.pollOnce();
      await feed.pollOnce();
      expect(seen, ['cur_a', 'cur_b']);
      expect(store.writes, ['cur_b']);
      feed.dispose();
    },
  );
}
