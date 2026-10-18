import 'package:brightpath/core/notifications/push_event_feed_wake.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('push delivery wakes only the configured canonical event loop', () {
    var wakes = 0;
    configurePushEventFeedWake(() => wakes++);

    wakeEventFeedFromPush();
    wakeEventFeedFromPush();

    expect(wakes, 2);
  });
}
