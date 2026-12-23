// [BP-OFFLINE-CONFLICT-001] FR-020: a refused add-only record offers "Try
// again" with the reason it was refused, never "keep my changes", on the
// needs-attention review and on the sync status sheet; if the server cannot
// confirm the re-send, the card says so.

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/conflict_resolution_retry.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../helpers/fake_secure_storage.dart';
import 'attention_test_helpers.dart';

const _refused = 'This round is not assigned to you. The observation was not '
    'recorded.';

SyncOperation _observation({
  SyncStatus status = SyncStatus.conflicted,
  String? lastError = _refused,
}) =>
    SyncOperation(
      id: 'o1',
      type: SyncOperationType.create,
      table: 'security_round_observations',
      entityId: 'observation-1',
      data: const {'id': 'observation-1', 'checkpoint': 'Gate A'},
      tenantId: 'tenant-1',
      userId: 'user-1',
      status: status,
      lastError: lastError,
    );

Future<void> _signIn() async {
  final storage = FakeSecureStorage();
  await writeSyncSessionUserFence(storage, 'user-1');
  await writeSyncSessionTenantFence(storage, 'tenant-1');
  await writeSyncSessionOrganizationFence(storage, 'org-1');
  addTearDown(() => clearSyncSessionFence(storage));
}

void main() {
  testWidgets('a refused observation offers Try again with its reason',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([_observation()]);
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();
    await tester.tap(
      find.byKey(const ValueKey('attention-action-reviewConflict-o1')),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));

    expect(find.text(_refused), findsOneWidget);
    expect(find.text('Send my change again'), findsNothing);
    expect(find.textContaining('Someone changed this record'), findsNothing);
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();

    expect(queue.pending.single.id, 'o1');
    expect(queue.conflictedCount, 0);
  });

  testWidgets('the sync status sheet offers Try again and sends the same row',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([_observation()]);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(queue),
          syncServiceProvider.overrideWith(
            (ref) => throw UnimplementedError('no network in test'),
          ),
        ],
        child: const MaterialApp(
          home: Scaffold(body: Center(child: SyncStatusIndicator())),
        ),
      ),
    );
    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();

    expect(find.text('Keep my changes'), findsNothing);
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();

    expect(queue.pending.single.id, 'o1');
    expect(queue.conflictedCount, 0);
  });

  testWidgets('an unconfirmed re-send says it could not be confirmed',
      (tester) async {
    await _signIn();
    final queue = await attentionQueue([
      _observation(
        status: SyncStatus.failed,
        lastError: 'error:indeterminate',
      ),
    ]);
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();

    expect(find.text(retryUnconfirmedMessage), findsOneWidget);
    expect(find.textContaining('may already be saved'), findsNothing);
    expect(queue.all, hasLength(1));
  });
}
