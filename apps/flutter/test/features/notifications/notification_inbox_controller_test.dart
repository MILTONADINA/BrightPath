import 'dart:async';

import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:brightpath/features/notifications/providers/notification_inbox_controller.dart';
import 'package:flutter_test/flutter_test.dart';

import 'notification_inbox_fake.dart';

/// features/feature-09 NI-6: what the screen cannot show about the state it
/// holds. A refusal drops the records, not only their rows.
void main() {
  test('a refusal drops every held record, cursor, count and mark', () async {
    final feed = FakeFeed()
      ..onPage = ((after) async => after == null
          ? NotificationPageLoaded([note('a')], nextCursor: 'c2')
          : const NotificationPageRefused())
      ..onCount = (() async => 3)
      ..onMark = ((_) async => MarkReadOutcome.failed);
    final controller = NotificationInboxController(feed);
    addTearDown(controller.dispose);
    await controller.reload();
    await controller.markRead('a');
    expect(controller.items, isNotEmpty);
    expect(controller.unread, 3);

    await controller.loadMore();

    expect(controller.phase, InboxPhase.refused);
    expect(controller.items, isEmpty);
    expect(controller.nextCursor, isNull);
    expect(controller.unread, isNull);
    expect(controller.marks, isEmpty);
  });

  test('a pending mark-read is not requested twice', () async {
    final receipt = Completer<MarkReadOutcome>();
    final feed = FakeFeed(items: [note('a')])..onMark = (_) => receipt.future;
    final controller = NotificationInboxController(feed);
    addTearDown(controller.dispose);
    await controller.reload();

    final first = controller.markRead('a');
    final second = controller.markRead('a');
    receipt.complete(MarkReadOutcome.read);
    await Future.wait([first, second]);

    expect(feed.requests.where((r) => r == 'mark a'), hasLength(1));
  });
}
