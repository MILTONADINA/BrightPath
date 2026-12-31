import 'dart:async';

import 'package:brightpath/features/notifications/domain/notification_feed.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'notification_inbox_fake.dart';

/// features/feature-09 NI-7: an answer for an earlier feed or load is dropped.
Future<void> refresh(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Refresh notifications'));
  await tester.pump();
}

void main() {
  testWidgets('a previous session answer is never shown', (tester) async {
    final slow = Completer<NotificationPageResult>();
    final first = FakeFeed()..onPage = (_) => slow.future;
    final second = FakeFeed(items: [note('mine')]);
    await pumpInbox(tester, first);
    await pumpInbox(tester, second);
    slow.complete(NotificationPageLoaded([note('theirs')]));
    await tester.pumpAndSettle();
    expect(find.text('Title mine'), findsOneWidget);
    expect(find.text('Title theirs'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a changed feed drops the loaded records', (tester) async {
    await pumpInbox(tester, FakeFeed(items: [note('theirs')]));
    expect(find.text('Title theirs'), findsOneWidget);
    await pumpInbox(
      tester,
      FakeFeed()..onPage = (_) => Completer<NotificationPageResult>().future,
    );
    expect(find.text('Title theirs'), findsNothing);
  });

  testWidgets('a next page from before a refresh is dropped', (tester) async {
    final slow = Completer<NotificationPageResult>();
    final feed = FakeFeed()
      ..onPage = (after) async => after == null
          ? NotificationPageLoaded([note('a')], nextCursor: 'c2')
          : await slow.future;
    await pumpInbox(tester, feed);
    await tester.tap(find.text('Load more'));
    await tester.pump();
    await refresh(tester);
    slow.complete(NotificationPageLoaded([note('old')]));
    await tester.pumpAndSettle();
    expect(find.text('Title a'), findsOneWidget);
    expect(find.text('Title old'), findsNothing);
    expect(find.text('Load more'), findsOneWidget);
  });

  testWidgets('a receipt from before a refresh is dropped', (tester) async {
    final slow = Completer<MarkReadOutcome>();
    final feed = FakeFeed(items: [note('a')])..onMark = (_) => slow.future;
    await pumpInbox(tester, feed);
    await tester.tap(find.text('Mark as read'));
    await tester.pump();
    await refresh(tester);
    slow.complete(MarkReadOutcome.refused);
    await tester.pumpAndSettle();
    expect(find.text('Title a'), findsOneWidget);
    expect(find.text('Unread'), findsOneWidget);
    final button = tester.widget<TextButton>(find.byType(TextButton));
    expect(button.onPressed, isNotNull);
  });

  testWidgets('an older count never overwrites a newer one', (tester) async {
    final counts = <Completer<int?>>[];
    final feed = FakeFeed(items: [note('a'), note('b')])
      ..onCount = () {
        counts.add(Completer<int?>());
        return counts.last.future;
      };
    await pumpInbox(tester, feed);
    await tester.tap(find.text('Mark as read').first);
    await tester.pump();
    counts[1].complete(1);
    counts[0].complete(2);
    await tester.pumpAndSettle();
    expect(find.text('1 unread'), findsOneWidget);
    expect(find.text('2 unread'), findsNothing);
  });

  testWidgets('an answer after the screen closes is ignored', (tester) async {
    final slow = Completer<NotificationPageResult>();
    await pumpInbox(tester, FakeFeed()..onPage = (_) => slow.future);
    await tester.pumpWidget(const SizedBox());
    slow.complete(NotificationPageLoaded([note('a')]));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
