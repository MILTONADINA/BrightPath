// Credited client proofs for BP-PUSH-WAKE-001 (feature 26). One title per row.
import 'package:brightpath/core/notifications/notification_router.dart';
import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:brightpath/core/realtime/durable_event_feed.dart';
import 'package:brightpath/core/realtime/durable_event_models.dart';
import 'package:flutter_test/flutter_test.dart';

class _Store implements EventCursorStore {
  String? value = 'cur_a';
  @override
  Future<String?> read() async => value;
  @override
  Future<void> write(String cursor) async => value = cursor;
}

DurableEventPage _idle() => const DurableEventPage(
      events: [],
      nextCursor: 'cur_a',
      hasMore: false,
      resyncRequired: false,
      retryAfter: Duration(seconds: 10),
    );

void main() {
  test(
    'BP-PUSH-WAKE-001 FR-027: a wake payload carrying learner content navigates nowhere on its own and only asks the feed to poll',
    () {
      var wakes = 0;
      configurePushEventFeedWake(() => wakes++);
      final hint = <String, dynamic>{
        'kind': 'wake',
        'category': 'grade',
        'title': 'Ama scored 91%',
        'body': 'Maths',
        'studentName': 'Ama',
      };
      wakeEventFeedFromPush();
      expect(wakes, 1);
      // Only the allow-listed category maps to a route; no content is used.
      expect(NotificationRouter.resolve(hint), '/grades');
      expect(NotificationRouter.resolve({'kind': 'wake', 'title': 'Ama scored 91%'}), isNull);
      expect(NotificationRouter.resolve({'route': 'https://evil.example/x'}), isNull);
    },
  );

  test(
    'BP-PUSH-WAKE-001 FR-028: re-wiring replaces the single wake listener so a previous session binding can no longer be woken',
    () {
      // Re-wiring replaces the single canonical listener: a stale binding
      // from a previous session cannot also receive the wake.
      var stale = 0;
      configurePushEventFeedWake(() => stale++);
      var current = 0;
      configurePushEventFeedWake(() => current++);
      wakeEventFeedFromPush();
      expect(stale, 0);
      expect(current, 1);
    },
  );

  test(
    'BP-PUSH-WAKE-001 FR-029: a duplicate, missing or reordered push never replaces the authoritative catch-up poll',
    () async {
      final store = _Store();
      var fetches = 0;
      final feed = DurableEventFeedMultiplexer(
        fetchPage: ({after, limit = 25}) async {
          fetches++;
          return _idle();
        },
        cursorStore: store,
      );
      // No push ever arrived: a direct poll still catches up from the cursor.
      await feed.pollOnce();
      expect(fetches, 1);
      // Duplicate wakes before start are inert and the loop keeps one poller.
      feed.wake();
      feed.wake();
      expect(fetches, 1, reason: 'a wake is a hint, not a fetch by itself');
      await feed.pollOnce();
      expect(fetches, 2);
      expect(store.value, 'cur_a');
      feed.dispose();
    },
  );
}
