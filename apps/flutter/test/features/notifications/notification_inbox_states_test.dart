import 'dart:async';

import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_inbox_fake.dart';

/// features/feature-09 NI-6 (AC5): every screen state.
const emptyText = 'No notifications';
const offlineText = 'Connect to load notifications';
const refusedText = 'Notifications are not open to this account';
const failedText = 'Could not load notifications';

/// A first page of [first] with a cursor, then whatever [next] answers.
FakeFeed paged(
  Future<NotificationPageResult> Function() next, {
  List<InboxNotification>? first,
}) =>
    FakeFeed()
      ..onPage = (after) async => after == null
          ? NotificationPageLoaded(first ?? [note('a')], nextCursor: 'c2')
          : await next();

Future<void> tapText(WidgetTester tester, String text) async {
  await tester.tap(find.text(text).first);
  await tester.pump();
}

void main() {
  testWidgets('loading is shown until the answer arrives', (tester) async {
    final feed = FakeFeed()
      ..onPage = (_) => Completer<NotificationPageResult>().future;
    await pumpInbox(tester, feed);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.text(emptyText), findsNothing);
  });

  testWidgets('empty only after an authoritative empty answer', (tester) async {
    await pumpInbox(tester, FakeFeed());
    expect(find.text(emptyText), findsOneWidget);
  });

  testWidgets('the list shows each read state and the count', (tester) async {
    final feed = FakeFeed(items: [note('a'), note('b', read: true)])
      ..onCount = () async => 1;
    await pumpInbox(tester, feed);
    expect(find.text('Title a'), findsOneWidget);
    expect(find.text('Message b'), findsOneWidget);
    expect(find.text('Unread'), findsOneWidget);
    expect(find.text('Read'), findsOneWidget);
    expect(find.text('1 unread'), findsOneWidget);
    expect(find.text('Mark as read'), findsOneWidget);
    expect(find.text('Load more'), findsNothing);
  });

  testWidgets('a failed count shows no number, never zero', (tester) async {
    final feed = FakeFeed(items: [note('a')])
      ..onCount = () async => throw StateError('count');
    await pumpInbox(tester, feed);
    expect(tester.takeException(), isStateError);
    expect(find.textContaining(' unread'), findsNothing);
    expect(find.text('Title a'), findsOneWidget);
  });

  testWidgets('offline says connect, and Retry asks again', (tester) async {
    var online = false;
    final feed = FakeFeed()
      ..onPage = (_) async => online
          ? NotificationPageLoaded([note('a')])
          : const NotificationPageOffline();
    await pumpInbox(tester, feed);
    expect(find.text(offlineText), findsOneWidget);
    expect(find.text(emptyText), findsNothing);
    online = true;
    await tapText(tester, 'Retry');
    expect(find.text('Title a'), findsOneWidget);
  });

  testWidgets('refused keeps no record and offers no retry', (tester) async {
    final feed = FakeFeed()
      ..onPage = (_) async => const NotificationPageRefused();
    await pumpInbox(tester, feed);
    expect(find.text(refusedText), findsOneWidget);
    expect(find.text('Retry'), findsNothing);
    expect(find.byTooltip('Refresh notifications'), findsNothing);
    expect(find.text(emptyText), findsNothing);
  });

  for (final (name, answer) in [
    ('a failed answer', () async => const NotificationPageFailed()),
    ('a thrown error', () async => throw StateError('transport')),
  ]) {
    testWidgets('$name is an error with retry, never empty', (tester) async {
      final feed = FakeFeed()..onPage = (_) => answer();
      await pumpInbox(tester, feed);
      tester.takeException();
      expect(find.text(failedText), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);
      expect(find.text(emptyText), findsNothing);
    });
  }

  testWidgets('next page appends once, at most 100 a page', (tester) async {
    final feed = paged(
      () async => NotificationPageLoaded([note('a'), note('b')]),
    );
    await pumpInbox(tester, feed);
    await tapText(tester, 'Load more');
    expect(find.text('Title a'), findsOneWidget);
    expect(find.text('Title b'), findsOneWidget);
    expect(find.text('Load more'), findsNothing);
    expect(feed.requests, containsAllInOrder(['page first', 'page c2']));
    expect(feed.limits, everyElement(inInclusiveRange(1, 100)));
  });

  testWidgets('a page in flight is not requested twice', (tester) async {
    final feed = paged(() => Completer<NotificationPageResult>().future);
    await pumpInbox(tester, feed);
    await tapText(tester, 'Load more');
    expect(find.text('Load more'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(feed.requests.where((r) => r == 'page c2'), hasLength(1));
  });

  for (final (name, answer, text) in [
    (
      'failed',
      const NotificationPageFailed() as NotificationPageResult,
      'Could not load more notifications',
    ),
    ('offline', const NotificationPageOffline(), 'Connect to load more'),
  ]) {
    testWidgets('a $name next page keeps the list', (tester) async {
      await pumpInbox(tester, paged(() async => answer));
      await tapText(tester, 'Load more');
      expect(find.text(text), findsOneWidget);
      expect(find.text('Title a'), findsOneWidget);
      expect(find.text('Load more'), findsOneWidget);
    });
  }

  testWidgets('a refused next page removes the records', (tester) async {
    await pumpInbox(
      tester,
      paged(() async => const NotificationPageRefused()),
    );
    await tapText(tester, 'Load more');
    expect(find.text(refusedText), findsOneWidget);
    expect(find.text('Title a'), findsNothing);
  });

  testWidgets('an empty page with a cursor is not "empty"', (tester) async {
    await pumpInbox(
      tester,
      paged(() async => const NotificationPageFailed(), first: const []),
    );
    expect(find.text(emptyText), findsNothing);
    expect(find.text('Load more'), findsOneWidget);
  });

  testWidgets('a row turns Read only after the receipt', (tester) async {
    final receipt = Completer<MarkReadOutcome>();
    var unread = 1;
    final feed = FakeFeed(items: [note('a')])
      ..onCount = (() async => unread)
      ..onMark = (_) => receipt.future;
    await pumpInbox(tester, feed);
    await tapText(tester, 'Mark as read');
    await tapText(tester, 'Marking as read');
    final pending = tester.widget<TextButton>(find.byType(TextButton));
    expect(pending.onPressed, isNull);
    expect(find.text('Unread'), findsOneWidget);
    expect(feed.requests.where((r) => r == 'mark a'), hasLength(1));
    unread = 0;
    receipt.complete(MarkReadOutcome.read);
    await tester.pumpAndSettle();
    expect(find.text('Read'), findsOneWidget);
    expect(find.text('Unread'), findsNothing);
    expect(find.text('Mark as read'), findsNothing);
    expect(find.text('0 unread'), findsOneWidget);
  });

  for (final (name, answer, text) in [
    (
      'failed',
      () async => MarkReadOutcome.failed,
      'Could not mark as read',
    ),
    (
      'not recorded',
      () async => MarkReadOutcome.notRecorded,
      'Could not mark as read',
    ),
    (
      'thrown',
      () async => throw StateError('mark'),
      'Could not mark as read',
    ),
    (
      'offline',
      () async => MarkReadOutcome.offline,
      'Connect to mark as read. Nothing was saved.',
    ),
  ]) {
    testWidgets('a $name mark-read is never shown as read', (tester) async {
      final feed = FakeFeed(items: [note('a')])..onMark = (_) => answer();
      await pumpInbox(tester, feed);
      await tapText(tester, 'Mark as read');
      tester.takeException();
      expect(find.text('Unread'), findsOneWidget);
      expect(find.text('Read'), findsNothing);
      expect(find.text(text), findsOneWidget);
      expect(find.text('Mark as read'), findsOneWidget);
    });
  }

  testWidgets('a refused mark-read removes the records', (tester) async {
    final feed = FakeFeed(items: [note('a')])
      ..onMark = (_) async => MarkReadOutcome.refused;
    await pumpInbox(tester, feed);
    await tapText(tester, 'Mark as read');
    expect(find.text(refusedText), findsOneWidget);
    expect(find.text('Title a'), findsNothing);
  });
}
