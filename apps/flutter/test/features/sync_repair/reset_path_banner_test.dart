// test/features/sync_repair/reset_path_banner_test.dart
//
// BP-OFFLINE-REPAIR-001 (FR-023) and BP-OFFLINE-STATUS-UX-001 (FR-025): the
// banner's Discard has no delete of its own. It reaches the same policy,
// server advisory, warning and export offer as the Sync Repair screen.

import 'dart:async';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';

import 'reset_path_host.dart';

const _ownerRemoved = {'own-pending', 'other-user', 'other-tenant'};

void main() {
  testWidgets(
      'AC1 a policy that does not permit a reset: the banner deletes nothing '
      'and says the action is not enabled', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    final router = await pumpBannerApp(
      tester,
      queue: queue,
      server: server,
      policy: SyncRepairPolicy.denyAll,
    );

    await tapBannerDiscard(tester);

    expectAnnounced(find.text(en.syncActionNotEnabled));
    expect(find.byType(AlertDialog), findsNothing);
    expect(router.state.uri.path, '/');
    expect(idsOf(queue), allMixedIds);
    expect(server.requests, isEmpty);
  });

  testWidgets(
      'AC1 the repair screen announces that no action is enabled and offers '
      'no reset', (tester) async {
    final router = await pumpBannerApp(
      tester,
      queue: await mixedQueue(),
      server: AdvisoryServer(),
      policy: SyncRepairPolicy.denyAll,
    );
    unawaited(router.push<void>('/sync/repair'));
    await tester.pumpAndSettle();

    expectAnnounced(find.text(en.syncActionNotEnabled));
    expect(find.byKey(const ValueKey('repair-reset')), findsNothing);
  });

  for (final reply in ['offline', 'refused', 'lost']) {
    testWidgets(
        'AC2 ($reply) nothing is deleted, it says so, and a retry from the '
        'banner reuses the same reset intent', (tester) async {
      final queue = await mixedQueue();
      final server = AdvisoryServer()..reply = reply;
      final router = await pumpBannerApp(tester, queue: queue, server: server);

      await tapBannerDiscard(tester);
      await openResetWarning(tester);
      await confirmWarning(tester);

      expectAnnounced(find.text(en.syncRepairAdvisoryFailed));
      expect(idsOf(queue), allMixedIds);

      router.pop();
      await drainMessages(tester);
      server.reply = 'ack';
      await tapBannerDiscard(tester);
      await openResetWarning(tester);
      await confirmWarning(tester);

      expect(server.requests, hasLength(2));
      final first = server.requests.first;
      final second = server.requests.last;
      expect(second.body['intent_id'], first.body['intent_id']);
      expect(second.body, first.body);
      expect(second.key, first.key);
      expect(second.key, first.body['idempotency_key']);
      expect(idsOf(queue), _ownerRemoved);
    });
  }

  testWidgets(
      'AC2 another failed change after a refused reset is a new decision with '
      'a new intent', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer()..reply = 'offline';
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    await confirmWarning(tester);
    await drainMessages(tester);

    await queue.enqueue(queuedOp('own-later'));
    await queue.markFailed('own-later', 'HTTP 400', permanent: true);
    server.reply = 'ack';
    await openResetWarning(tester);
    await confirmWarning(tester);

    expect(server.requests, hasLength(2));
    expect(
      server.requests.last.body['intent_id'],
      isNot(server.requests.first.body['intent_id']),
    );
    expect(server.requests.last.key, isNot(server.requests.first.key));
    expect(server.requests.last.body['unsynced_count'], 3);
  });

  testWidgets(
      'loading: while the advisory is in flight it is announced, the reset '
      'button is disabled and nothing is deleted', (tester) async {
    final queue = await mixedQueue();
    final held = Completer<void>();
    final server = AdvisoryServer()..beforeReply = () => held.future;
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    await tester.tap(
      find.widgetWithText(FilledButton, en.syncRepairResetConfirm),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));

    expectAnnounced(find.text(en.loading));
    final reset = tester.widget<ButtonStyleButton>(
      find.byKey(const ValueKey('repair-reset')),
    );
    expect(reset.onPressed, isNull);
    expect(idsOf(queue), allMixedIds);

    held.complete();
    await tester.pumpAndSettle();
    expect(find.text(en.loading), findsNothing);
    expect(idsOf(queue), _ownerRemoved);
  });

  testWidgets(
      'AC3 an acknowledged reset deletes only the signed-in owner and tenant '
      'failed work, after one USER_RESET advisory', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    await pumpBannerApp(tester, queue: queue, server: server);

    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    expect(server.requests, isEmpty);
    await confirmWarning(tester);

    expect(server.requests, hasLength(1));
    expect(server.requests.single.path, '/sync/repair-advisories');
    expect(server.requests.single.body['repair_kind'], 'USER_RESET');
    expect(server.requests.single.queued, 4);
    expect(idsOf(queue), _ownerRemoved);
    expectAnnounced(find.text(en.syncRepairDone(1)));
  });

  testWidgets(
      'AC4 the warning offers the export of exactly the rows it would delete, '
      'and choosing it deletes nothing', (tester) async {
    final copied = captureClipboard();
    final queue = await mixedQueue();
    await queue.enqueue(queuedOp('own-failed-2'));
    await queue.markFailed('own-failed-2', 'HTTP 400', permanent: true);
    final before = idsOf(queue);
    final server = AdvisoryServer();
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);

    await tester.tap(find.byKey(const ValueKey('repair-reset-export')));
    await tester.pumpAndSettle();

    expect(find.byType(AlertDialog), findsNothing);
    expectAnnounced(find.text(en.syncRepairExportDone));
    expect(idsOf(queue), before);
    expect(server.requests, isEmpty);
    final export = jsonDecode(copied.single) as Map<String, dynamic>;
    final exported = {
      for (final change in export['failedChanges'] as List<dynamic>)
        (change as Map<String, dynamic>)['operationId'],
    };

    await openResetWarning(tester);
    await confirmWarning(tester);

    expect(before.difference(idsOf(queue)), exported);
    expect(exported, {'own-failed', 'own-failed-2'});
  });

  testWidgets('AC4 a policy without export offers none in the warning',
      (tester) async {
    await pumpBannerApp(
      tester,
      queue: await mixedQueue(),
      server: AdvisoryServer(),
      policy: const SyncRepairPolicy(resetFailed: true),
    );
    await tapBannerDiscard(tester);
    await openResetWarning(tester);

    expect(find.byType(AlertDialog), findsOneWidget);
    expect(find.byKey(const ValueKey('repair-reset-export')), findsNothing);
  });

  testWidgets(
      'AC4 a change that fails while the warning is open is not deleted: the '
      'warning opens again with the new count and no advisory was sent',
      (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);

    await queue.markFailed('own-pending', 'HTTP 400', permanent: true);
    await confirmWarning(tester);

    expect(server.requests, isEmpty);
    expect(idsOf(queue), allMixedIds);
    expect(
      find.textContaining('permanently removes 2 unsynced changes'),
      findsOneWidget,
    );
    await confirmWarning(tester);
    expect(idsOf(queue), {'other-user', 'other-tenant'});
  });

  testWidgets(
      'AC4 a change that fails while the advisory is in flight is not deleted: '
      'the warning opens again and the next advisory is a new intent',
      (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    server.beforeReply = () async {
      server.beforeReply = null;
      await queue.markFailed('own-pending', 'HTTP 400', permanent: true);
    };
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    await confirmWarning(tester);

    expect(idsOf(queue), allMixedIds);
    expect(
      find.textContaining('permanently removes 2 unsynced changes'),
      findsOneWidget,
    );
    await confirmWarning(tester);

    expect(server.requests, hasLength(2));
    expect(
      server.requests.last.body['intent_id'],
      isNot(server.requests.first.body['intent_id']),
    );
    expect(idsOf(queue), {'other-user', 'other-tenant'});
  });

  testWidgets(
      'nothing to delete: the failed rows leave while the warning is open, so '
      'nothing is sent and it says so', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    await pumpBannerApp(tester, queue: queue, server: server);
    await tapBannerDiscard(tester);
    await openResetWarning(tester);

    await queue.requeueFailed(userId: 'user-a', tenantId: 'tenant-1');
    await confirmWarning(tester);

    expect(server.requests, isEmpty);
    expect(idsOf(queue), allMixedIds);
    expectAnnounced(find.text(en.syncRepairNoAttention));
  });

  testWidgets(
      'account changed: another owner signing in while the warning is open '
      'stops the reset', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    final auth = SwitchingAuth();
    await pumpBannerApp(
      tester,
      queue: queue,
      server: server,
      auth: () => auth,
    );
    await tapBannerDiscard(tester);
    await openResetWarning(tester);

    auth.switchTo('user-b');
    await tester.pumpAndSettle();
    await confirmWarning(tester);

    expect(server.requests, isEmpty);
    expect(idsOf(queue), allMixedIds);
  });

  testWidgets(
      'account changed: another owner signing in while the advisory is in '
      'flight stops the delete', (tester) async {
    final queue = await mixedQueue();
    final server = AdvisoryServer();
    final auth = SwitchingAuth();
    server.beforeReply = () async => auth.switchTo('user-b');
    await pumpBannerApp(
      tester,
      queue: queue,
      server: server,
      auth: () => auth,
    );
    await tapBannerDiscard(tester);
    await openResetWarning(tester);
    await confirmWarning(tester);

    expect(server.requests, hasLength(1));
    expect(idsOf(queue), allMixedIds);
  });

  testWidgets('the screen export answers in the app localisation, announced',
      (tester) async {
    final copied = captureClipboard();
    await pumpBannerApp(
      tester,
      queue: await mixedQueue(),
      server: AdvisoryServer(),
    );
    await tapBannerDiscard(tester);
    await tester.tap(find.byKey(const ValueKey('repair-export')));
    await tester.pumpAndSettle();

    expect(copied, hasLength(1));
    expectAnnounced(find.text(en.syncRepairExportDone));
  });
}
