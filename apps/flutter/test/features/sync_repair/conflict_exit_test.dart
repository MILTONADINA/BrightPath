// test/features/sync_repair/conflict_exit_test.dart
//
// A person with a conflicted row always has a way out under the release
// default policy (BP-OFFLINE-REPAIR-001): use the server version for that one
// row, after a warning, with no server call and no other row touched.

import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_conflict_refresh.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/sync_repair/data/sync_conflict_decisions.dart';
import 'package:brightpath/features/sync_repair/data/sync_conflict_discard.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';

import 'conflict_exit_host.dart';
import 'reset_path_host.dart'
    show SwitchingAuth, captureClipboard, drainMessages, expectAnnounced;

const _failed = 'Deleting failed. Nothing was deleted.';

void main() {
  testWidgets(
      'from the indicator, under the deny policy, each own conflicted row '
      'offers the server version', (tester) async {
    final app = await pumpConflictApp(tester);

    await openFromIndicator(tester);

    expect(app.location, '/sync/conflicts');
    expect(useServerButton('grade-row'), findsOneWidget);
    expect(useServerButton('attendance-row'), findsOneWidget);
    expect(useServerButton('waiting'), findsNothing);
  });

  testWidgets(
      "only the signed-in person's own rows of this tenant and school are "
      'listed or removable', (tester) async {
    await pumpConflictApp(tester);
    await openFromIndicator(tester);

    Finder listed(String id) => find.byKey(ValueKey('local-conflict-$id'));
    expect(listed('grade-row'), findsOneWidget);
    expect(listed('attendance-row'), findsOneWidget);
    for (final id in notOfferedRows) {
      expect(listed(id), findsNothing, reason: id);
      expect(useServerButton(id), findsNothing, reason: id);
    }
  });

  testWidgets('on a shared phone the next person sees only their own row',
      (tester) async {
    final auth = SwitchingAuth(fakeOrganizationId: 'org-a');
    await pumpConflictApp(tester, auth: () => auth);
    await openFromIndicator(tester);

    auth.switchTo('user-b');
    await tester.pumpAndSettle();

    expect(useServerButton('foreign'), findsOneWidget);
    expect(useServerButton('grade-row'), findsNothing);
    expect(useServerButton('attendance-row'), findsNothing);
  });

  testWidgets(
      'the warning names what is lost, and until it is confirmed the row stays',
      (tester) async {
    final app = await pumpConflictApp(tester);
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');

    final warning = find.textContaining('permanently removes');
    expectAnnounced(warning);
    expect(warning, findsOneWidget);
    final text = tester.widget<Text>(warning).data!;
    expect(text, contains('Grade change'));
    expect(text, contains('Score 88 / 100'));
    expect(text, contains('grade-row'.substring(1)));
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    await openWarning(tester, 'grade-row');
    await tester.tapAt(const Offset(5, 1590));
    await tester.pumpAndSettle();

    expect(find.byType(AlertDialog), findsNothing);
    expect(await app.stored(), allConflictRows);
    expect(await app.decisions(), isEmpty);
  });

  testWidgets('the warning offers a copy of exactly that row first',
      (tester) async {
    final copied = captureClipboard();
    final app = await pumpConflictApp(tester);
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');

    await tester.tap(find.text('Copy details'));
    await tester.pumpAndSettle();

    final export = jsonDecode(copied.single) as Map<String, dynamic>;
    expect(export['operationId'], 'grade-row');
    expect((export['payload'] as Map<String, dynamic>)['marks_obtained'], 88);
    expectAnnounced(find.text('Details copied'));
    expect(await app.stored(), allConflictRows);
  });

  testWidgets(
      'confirmed: only that row goes, the decision is recorded and no sync '
      'endpoint is called', (tester) async {
    final app = await pumpConflictApp(tester);
    await openFromIndicator(tester);
    final before = DateTime.now().toUtc();
    await openWarning(tester, 'grade-row');
    await confirmDiscard(tester);

    expect(
      await app.stored(),
      {...allConflictRows}..remove('grade-row'),
    );
    expect(useServerButton('grade-row'), findsNothing);
    expect(useServerButton('attendance-row'), findsOneWidget);
    expectAnnounced(
      find.text(
        'Your change was removed from this device. The server version stays.',
      ),
    );
    final record = (await app.decisions()).single as Map<String, dynamic>;
    expect(record['decision'], 'use_server_version');
    expect(record['user_id'], 'user-a');
    expect(record['tenant_id'], 'tenant-1');
    expect(record['operation_id'], 'grade-row');
    expect(record['table'], 'grades');
    expect(record['entity_id'], 'entity-grade-row');
    expect(record.containsKey('server_version'), isTrue);
    expect(record.containsKey('payload'), isFalse);
    expect(
      DateTime.parse(record['decided_at'] as String).isBefore(before),
      isFalse,
    );
    expect(app.api.paths.where((path) => path.contains('/sync/')), isEmpty);
  });

  testWidgets('a failed delete keeps the row and says so', (tester) async {
    final app = await pumpConflictApp(tester);
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');
    app.storage.failWrites = true;
    await confirmDiscard(tester);

    expectAnnounced(find.text(_failed));
    expect(tester.takeException(), isA<PlatformException>());
    app.storage.failWrites = false;
    expect(await app.stored(), allConflictRows);
    expect(useServerButton('grade-row'), findsOneWidget);
    expect(
      (await app.decisions())
          .map((entry) => (entry as Map<String, dynamic>)['decision']),
      ['use_server_version', 'not_deleted'],
    );
  });

  testWidgets(
      'an open editor that cannot reload keeps the row, says to close it, and '
      'once closed the row can be removed offline', (tester) async {
    final editor = Object();
    final registry = SyncConflictRefreshRegistry()
      ..register(
        owner: editor,
        tables: const {'grades'},
        callback: (_) async => throw StateError('server unreachable'),
      );
    final app = await pumpConflictApp(tester, registry: registry);
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');
    await confirmDiscard(tester);

    expectAnnounced(
      find.text(
        'Nothing was deleted: an open screen still shows this change and '
        'could not reload it. Close that screen, then try again.',
      ),
    );
    expect(await app.stored(), allConflictRows);
    expect(await app.decisions(), isEmpty);

    registry.unregister(editor);
    await drainMessages(tester);
    await openWarning(tester, 'grade-row');
    await confirmDiscard(tester);
    expect(await app.stored(), {...allConflictRows}..remove('grade-row'));
  });

  test('an owner that changes while editors reload removes nothing', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final queue = await emptyQueue();
    final row = conflictedOp('grade-row');
    await queue.enqueue(row);
    const warned = (userId: 'user-a', tenantId: 'tenant-1', schoolId: 'org-a');
    ConflictOwner? signedInNow = warned;

    final outcome = await discardConflictedChange(
      warned: row,
      owner: warned,
      currentOwner: () => signedInNow,
      queue: queue,
      reloadEditors: (_) async =>
          signedInNow = conflictOwnerOf('user-b', 'tenant-1', 'org-a'),
      log: SyncConflictDecisionLog(const FlutterSecureStorage()),
    );

    expect(outcome, ConflictDiscardOutcome.principalChanged);
    expect(queue.all.map((op) => op.id), ['grade-row']);
    expect(await const FlutterSecureStorage().read(key: decisionKey), isNull);
  });

  testWidgets('another account signing in while the warning is open stops it',
      (tester) async {
    final auth = SwitchingAuth(fakeOrganizationId: 'org-a');
    final app = await pumpConflictApp(tester, auth: () => auth);
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');

    auth.switchTo('user-b');
    await tester.pumpAndSettle();
    if (find.byType(AlertDialog).evaluate().isNotEmpty) {
      await confirmDiscard(tester);
    }

    expect(await app.stored(), allConflictRows);
    expect(await app.decisions(), isEmpty);
  });

  testWidgets('a row handled elsewhere while the warning is open is left alone',
      (tester) async {
    // Keep mine records a choice against a server version, so the row needs one
    // for the other screen's re-queue to move it.
    final app = await pumpConflictApp(
      tester,
      gradeConflict: const ConflictState(
        server: ServerVersion(updatedAt: '2026-07-31T08:00:00.000Z'),
      ),
    );
    await openFromIndicator(tester);
    await openWarning(tester, 'grade-row');

    final requeued = await app.queue.requeueConflictedAtomically(
      userId: 'user-a',
      tenantId: 'tenant-1',
      operationId: 'grade-row',
    );
    expect(requeued, 1);
    await confirmDiscard(tester);

    expectAnnounced(find.text('This change was already updated.'));
    expect(await app.stored(), allConflictRows);
    expect(await app.decisions(), isEmpty);
  });

  testWidgets(
      'a row the server can resolve keeps the versioned path and offers no '
      'local discard', (tester) async {
    await pumpConflictApp(
      tester,
      gradeData: {'_conflict_id': 'conflict-9'},
      overrides: [
        syncRepairPolicyProvider.overrideWithValue(
          const SyncRepairPolicy(resolveConflicts: true),
        ),
      ],
    );
    await openFromIndicator(tester);

    expect(useServerButton('grade-row'), findsNothing);
    expect(useServerButton('attendance-row'), findsOneWidget);
  });

  testWidgets(
      'a row with a conflict id the policy will not resolve still has the way '
      'out', (tester) async {
    await pumpConflictApp(tester, gradeData: {'_conflict_id': 'conflict-9'});
    await openFromIndicator(tester);

    expect(useServerButton('grade-row'), findsOneWidget);
  });
}
