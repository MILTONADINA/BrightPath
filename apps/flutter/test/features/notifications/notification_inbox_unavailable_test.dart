import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:brightpath/features/notifications/providers/notification_feed_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_inbox_fake.dart';
import 'notification_session_fixtures.dart';

/// features/feature-09 NI-5 (AC4): an unbound phone says so and asks nothing.
void main() {
  test('with no session the binding is the unavailable feed', () {
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(() => TestSession(signedOut))],
    );
    addTearDown(container.dispose);
    final feed = container.read(notificationFeedProvider);
    expect(feed, isA<UnavailableNotificationFeed>());
    expect(feed.isAvailable, isFalse);
  });

  test('the unavailable feed refuses every call', () async {
    const feed = UnavailableNotificationFeed();
    expect(await feed.page(limit: 25), isA<NotificationPageRefused>());
    expect(await feed.unreadCount(), isNull);
    expect(await feed.markRead('n1'), MarkReadOutcome.refused);
  });

  testWidgets('with the default port it says not available', (tester) async {
    await pumpInbox(tester, null);
    expect(find.text('Notifications are not available'), findsOneWidget);
    expect(find.text('No notifications'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byType(IconButton), findsNothing);
    expect(find.byType(FilledButton), findsNothing);
  });

  testWidgets('an unavailable port is never asked for anything',
      (tester) async {
    final feed = FakeFeed(available: false, items: [note('a')]);
    await pumpInbox(tester, feed);
    await tester.pumpAndSettle();
    expect(feed.requests, isEmpty);
    expect(find.text('Title a'), findsNothing);
  });
}
