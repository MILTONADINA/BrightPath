import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations_notifications.dart';
import 'package:brightpath/features/notifications/providers/notification_feed_provider.dart';
import 'package:brightpath/features/notifications/screens/notification_inbox_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_session_fixtures.dart';

/// Test double for the port; each call is recorded before it is answered.
class FakeFeed implements NotificationFeed {
  FakeFeed({this.available = true, List<InboxNotification> items = const []}) {
    onPage = (_) async => NotificationPageLoaded(items);
  }

  final bool available;
  final requests = <String>[];
  final limits = <int>[];

  late Future<NotificationPageResult> Function(String? after) onPage;
  Future<int?> Function() onCount = () async => null;
  Future<MarkReadOutcome> Function(String id) onMark =
      (_) async => MarkReadOutcome.read;

  @override
  bool get isAvailable => available;

  @override
  Future<NotificationPageResult> page({required int limit, String? after}) {
    requests.add('page ${after ?? 'first'}');
    limits.add(limit);
    return onPage(after);
  }

  @override
  Future<int?> unreadCount() {
    requests.add('count');
    return onCount();
  }

  @override
  Future<MarkReadOutcome> markRead(String id) {
    requests.add('mark $id');
    return onMark(id);
  }
}

InboxNotification note(
  String id, {
  bool read = false,
  Map<String, String> data = const {},
}) =>
    InboxNotification(
      id: id,
      title: 'Title $id',
      message: 'Message $id',
      createdAt: DateTime.utc(2026),
      read: read,
      data: data,
    );

Widget inboxApp(
  NotificationFeed? feed, {
  void Function(String route)? onOpen,
  double textScale = 1,
}) =>
    ProviderScope(
      // With no feed given, the app's own binding runs with no session.
      overrides: [
        if (feed != null)
          notificationFeedProvider.overrideWithValue(feed)
        else
          authProvider.overrideWith(() => TestSession(signedOut)),
      ],
      child: MaterialApp(
        localizationsDelegates: const [NotificationsLocalizations.delegate],
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: NotificationInboxScreen(onOpen: onOpen),
      ),
    );

Future<void> pumpInbox(WidgetTester tester, NotificationFeed? feed) async {
  await tester.pumpWidget(inboxApp(feed));
  await tester.pump();
}
