// test/core/offline/fr023_reset_disclosure_test.dart
//
// FR-023 (BP-OFFLINE-REPAIR-001): a destructive local reset must disclose the
// unsynced data it loses, keep the unsynced work the reset does not discard, and
// never count or delete another principal's intents.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_reset_disclosure.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/offline/sync_state.dart';

import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

SyncOperation _op(String id, String userId, {String tenantId = 'tenant-1'}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'entity-$id',
      tenantId: tenantId,
      userId: userId,
      data: const {'content': 'x'},
    );

void main() {
  group('FR-023 reset disclosure', () {
    test('discard counts only failed intents and keeps the other unsynced ones',
        () {
      final ops = [
        _op('a', 'user-a')..status = SyncStatus.failed,
        _op('b', 'user-a')..status = SyncStatus.pending,
        _op('c', 'user-a')..status = SyncStatus.conflicted,
      ];
      final disclosure = resetDisclosure(ops, clearsAll: false);

      expect(disclosure.discardedCount, 1);
      expect(disclosure.keptUnsyncedCount, 2);
      expect(disclosure.requiresWarning, isTrue);
      expect(disclosure.warningText, contains('removes 1 unsynced change'));
      expect(disclosure.warningText, contains('2 other unsynced changes stay'));
      expect(disclosure.warningText, contains('This cannot be undone.'));
      expect(disclosure.warningText, contains(kUnsyncedDataRpoStatement));
    });

    test('clear-all counts every queued intent as lost', () {
      final ops = [
        _op('a', 'user-a')..status = SyncStatus.pending,
        _op('b', 'user-a')..status = SyncStatus.failed,
      ];
      final disclosure = resetDisclosure(ops, clearsAll: true);

      expect(disclosure.discardedCount, 2);
      expect(disclosure.keptUnsyncedCount, 0);
      expect(disclosure.warningText, contains('removes 2 unsynced changes'));
    });

    test('an empty queue says nothing will be deleted', () {
      final disclosure = resetDisclosure(const [], clearsAll: true);

      expect(disclosure.requiresWarning, isFalse);
      expect(
        disclosure.warningText,
        'No unsynced changes will be deleted.',
      );
    });
  });

  testWidgets('FR-023 discard dialog discloses only the signed-in owner work',
      (tester) async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await queue.enqueue(_op('own-failed', 'user-a'));
    await queue.markFailed('own-failed', 'HTTP 400', permanent: true);
    await queue.enqueue(_op('own-pending', 'user-a'));
    await queue.enqueue(_op('foreign-failed', 'user-b'));
    await queue.markFailed('foreign-failed', 'HTTP 400', permanent: true);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => FakeAuthNotifier(fakeUserId: 'user-a'),
          ),
          syncQueueProvider.overrideWithValue(queue),
          syncStateProvider.overrideWithValue(const SyncState(failedCount: 1)),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: const MaterialApp(
          home: SyncStatusBanner(child: Scaffold(body: Text('App'))),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Discard'));
    await tester.pumpAndSettle();

    expect(find.text('Discard failed changes?'), findsOneWidget);
    expect(
      find.textContaining('removes 1 unsynced change from this device'),
      findsOneWidget,
    );
    expect(
      find.textContaining('1 other unsynced change stays queued'),
      findsOneWidget,
    );
    expect(find.textContaining(kUnsyncedDataRpoStatement), findsOneWidget);
    // Cancel keeps every intent; the foreign failed intent is never in the count.
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(queue.all, hasLength(3));
  });
}
