import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../core/offline/sync_queue_extended_helpers.dart';
import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;

void main() {
  Widget buildWidget({
    bool isOnline = true,
    int pendingCount = 0,
    int failedCount = 0,
    int conflictedCount = 0,
  }) {
    return ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(isOnline),
        syncStateProvider.overrideWithValue(
          SyncState(
            pendingCount: pendingCount,
            failedCount: failedCount,
            conflictedCount: conflictedCount,
          ),
        ),
      ],
      child: const MaterialApp(
        home: Scaffold(
          appBar: null,
          body: Center(child: SyncStatusIndicator()),
        ),
      ),
    );
  }

  testWidgets('SyncStatusIndicator renders', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.byType(SyncStatusIndicator), findsOneWidget);
  });

  testWidgets('shows cloud_off icon when offline', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: false));
    expect(find.byIcon(Icons.cloud_off), findsOneWidget);
  });

  testWidgets('shows cloud_done icon when online and synced', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true));
    expect(find.byIcon(Icons.cloud_done), findsOneWidget);
  });

  testWidgets('shows sync icon with badge when pending operations exist',
      (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true, pendingCount: 5));
    expect(find.byIcon(Icons.sync), findsOneWidget);
    expect(find.text('5'), findsOneWidget);
  });

  testWidgets('shows sync_problem icon with badge when failures exist',
      (tester) async {
    await tester.pumpWidget(
      buildWidget(isOnline: true, failedCount: 2),
    );
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
  });

  testWidgets('offline tooltip message is correct', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: false));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(
      tooltip.message,
      'Offline — changes will sync when connected',
    );
  });

  testWidgets('all synced tooltip message is correct', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, 'All synced');
  });

  testWidgets('pending tooltip shows count', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true, pendingCount: 3));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, '3 changes syncing...');
  });

  testWidgets('failed tooltip shows count', (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true, failedCount: 1));
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(tooltip.message, '1 sync failures');
  });

  // ── R7-14: conflicts must be surfaced in the UI, not hidden behind
  //          the green "All synced" state ──────────────────────────────

  testWidgets(
      'R7-14: shows a conflict badge (not green "All synced") when conflicts exist',
      (tester) async {
    await tester.pumpWidget(buildWidget(isOnline: true, conflictedCount: 2));
    // The amber merge icon + count badge are shown…
    expect(find.byIcon(Icons.merge_type), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
    // …and the green "synced" state is NOT (the bug: conflicts were masked).
    expect(find.byIcon(Icons.cloud_done), findsNothing);
    final tooltip = tester.widget<Tooltip>(find.byType(Tooltip).first);
    expect(
      tooltip.message,
      '2 changes need review — a newer server version exists',
    );
  });

  testWidgets(
      'R7-14: conflicts take priority over the failed state when both exist',
      (tester) async {
    await tester.pumpWidget(
      buildWidget(isOnline: true, failedCount: 1, conflictedCount: 1),
    );
    expect(find.byIcon(Icons.merge_type), findsOneWidget);
    expect(find.byIcon(Icons.sync_problem), findsNothing);
  });

  testWidgets('R7-14: tapping the conflict badge opens the resolution sheet',
      (tester) async {
    final manager = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(id: 'c-1', entityId: 'e-1', status: SyncStatus.conflicted),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
        ],
        child: const MaterialApp(
          home: Scaffold(body: Center(child: SyncStatusIndicator())),
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();

    expect(find.text('Sync conflict'), findsOneWidget);
    expect(find.text('Keep my changes'), findsOneWidget);
    expect(find.text('Use the server version'), findsOneWidget);
  });

  testWidgets('R7-14: "Use the server version" discards the conflicted op',
      (tester) async {
    final manager = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(id: 'c-1', entityId: 'e-1', status: SyncStatus.conflicted),
    );
    expect(manager.conflictedCount, 1);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
        ],
        child: const MaterialApp(
          home: Scaffold(body: Center(child: SyncStatusIndicator())),
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Use the server version'));
    await tester.pumpAndSettle();

    // The local change was discarded (server-wins) and the queue is clear.
    expect(manager.conflictedCount, 0);
    expect(manager.all, isEmpty);
  });

  testWidgets('R7-14: "Keep my changes" re-queues the conflicted op as pending',
      (tester) async {
    final manager = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(id: 'c-1', entityId: 'e-1', status: SyncStatus.conflicted),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
          // The keep-mine path drains via syncServiceProvider; make it throw so
          // the widget's catch swallows it (no network in a widget test) while
          // requeueConflicted still runs first.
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
    await tester.tap(find.text('Keep my changes'));
    await tester.pumpAndSettle();

    // The local change was preserved and resurrected for another attempt.
    expect(manager.conflictedCount, 0);
    expect(manager.pendingCount, 1);
    expect(manager.pending.single.id, 'c-1');
  });
}
