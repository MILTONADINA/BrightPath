import 'dart:async';

import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:brightpath/features/notifications/providers/notification_feed_provider.dart';
import 'package:brightpath/features/notifications/screens/notification_inbox_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_inbox_fake.dart';

/// features/feature-09 NI-8 and NI-9 (AC6): destinations, what opening
/// records, semantics and large text.
Iterable<String> marks(FakeFeed feed) =>
    feed.requests.where((r) => r.startsWith('mark'));

void main() {
  Future<List<String>> openFirst(WidgetTester tester, FakeFeed feed) async {
    final opened = <String>[];
    await tester.pumpWidget(inboxApp(feed, onOpen: opened.add));
    await tester.pump();
    await tester.tap(find.text('Title a'));
    await tester.pump();
    return opened;
  }

  for (final (data, route) in [
    ({'route': '/messages/abc'}, '/messages/abc'),
    ({'type': 'message', 'id': 'abc-1'}, '/messages/abc-1'),
    ({'type': 'grade_release'}, '/grades'),
  ]) {
    testWidgets('opens $route and marks it read', (tester) async {
      final feed = FakeFeed(items: [note('a', data: data)]);
      expect(await openFirst(tester, feed), [route]);
      await tester.pumpAndSettle();
      expect(marks(feed), ['mark a']);
      expect(find.text('Read'), findsOneWidget);
    });
  }

  const openable = {'route': '/messages/abc'};

  testWidgets('opening does not wait for the receipt', (tester) async {
    final feed = FakeFeed(items: [note('a', data: openable)])
      ..onMark = (_) => Completer<MarkReadOutcome>().future;
    expect(await openFirst(tester, feed), ['/messages/abc']);
    await tester.tap(find.text('Title a'));
    await tester.pump();
    expect(marks(feed), ['mark a']);
    expect(find.text('Unread'), findsOneWidget);
  });

  testWidgets('a failed receipt still opens and stays unread', (tester) async {
    final feed = FakeFeed(items: [note('a', data: openable)])
      ..onMark = (_) async => MarkReadOutcome.failed;
    expect(await openFirst(tester, feed), ['/messages/abc']);
    await tester.pumpAndSettle();
    expect(find.text('Unread'), findsOneWidget);
    expect(find.text('Could not mark as read'), findsOneWidget);
    expect(find.text('Mark as read'), findsOneWidget);
  });

  testWidgets('opening a read row records nothing', (tester) async {
    final feed = FakeFeed(items: [note('a', read: true, data: openable)]);
    expect(await openFirst(tester, feed), ['/messages/abc']);
    expect(marks(feed), isEmpty);
  });

  for (final (name, data) in <(String, Map<String, String>)>[
    ('no data', {}),
    ('unknown type', {'type': 'payroll'}),
    ('a route outside the app list', {'route': '/admin'}),
    ('an absolute URL', {'route': 'https://evil.example'}),
    ('path traversal', {'route': '/messages/../admin'}),
    ('a query string', {'route': '/messages/a?next=x'}),
    ('an id with a slash', {'type': 'message', 'id': 'a/b'}),
    ('a bad route beside a good type', {'route': '//x', 'type': 'grade'}),
  ]) {
    testWidgets('is not navigable: $name', (tester) async {
      final handle = tester.ensureSemantics();
      final feed = FakeFeed(items: [note('a', data: data)]);
      expect(await openFirst(tester, feed), isEmpty);
      expect(marks(feed), isEmpty);
      expect(
        tester.getSemantics(find.text('Title a')),
        isNot(isSemantics(hasTapAction: true)),
      );
      handle.dispose();
    });
  }

  testWidgets('a row and its action carry semantics labels', (tester) async {
    final handle = tester.ensureSemantics();
    final feed = FakeFeed(
      items: [
        note('a', data: {'route': '/messages/abc'}),
      ],
    );
    await tester.pumpWidget(inboxApp(feed, onOpen: (_) {}));
    await tester.pump();
    expect(
      tester.getSemantics(find.text('Title a')),
      isSemantics(
        label: 'Title a\nMessage a\nUnread',
        isButton: true,
        hasTapAction: true,
      ),
    );
    expect(
      find.bySemanticsLabel('Mark "Title a" as read'),
      findsOneWidget,
    );
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });

  testWidgets('holds at 200 percent text on a small phone', (tester) async {
    tester.view.physicalSize = const Size(320, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final long = 'long words ' * 20;
    for (final feed in <FakeFeed>[
      FakeFeed()
        ..onCount = (() async => 12)
        ..onMark = ((_) async => MarkReadOutcome.offline)
        ..onPage = (_) async => NotificationPageLoaded(
              [
                InboxNotification(
                  id: 'a',
                  title: long,
                  message: long,
                  createdAt: DateTime.utc(2026),
                  read: false,
                ),
              ],
              nextCursor: 'c2',
            ),
      FakeFeed()..onPage = (_) async => const NotificationPageOffline(),
      FakeFeed(available: false),
    ]) {
      await tester.pumpWidget(inboxApp(feed, textScale: 2));
      await tester.pump();
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('by default a row is pushed on the app router', (tester) async {
    final feed = FakeFeed(
      items: [
        note('a', data: {'route': '/messages/abc'}),
      ],
    );
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, __) => const NotificationInboxScreen(),
        ),
        GoRoute(
          path: '/messages/:id',
          builder: (_, state) => Text('thread ${state.pathParameters['id']}'),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [notificationFeedProvider.overrideWithValue(feed)],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Title a'));
    await tester.pumpAndSettle();
    expect(find.text('thread abc'), findsOneWidget);
  });
}
