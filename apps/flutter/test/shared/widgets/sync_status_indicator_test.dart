import 'dart:async';
import 'dart:ui' show SemanticsAction;

import 'package:brightpath/core/api/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/shared/widgets/sync_conflict_sheet.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_conflict_refresh.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../core/offline/sync_queue_extended_helpers.dart';
import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;

/// Keep mine is offered only against a named server version.
const _versioned = ConflictState(
  server: ServerVersion(updatedAt: '2026-07-31T08:00:00.000Z'),
);

class _StubApiClient extends ApiClient {
  _StubApiClient() : super(storage: FakeSecureStorage());
}

class _HangingSyncService extends SyncService {
  _HangingSyncService(SyncQueueManager queue)
      : super(api: _StubApiClient(), queue: queue);

  final drain = Completer<int>();

  @override
  Future<int> processQueue({
    bool force = false,
    bool connectivityRestored = false,
  }) =>
      drain.future;
}

class _TrackedGradeNotifier extends GradeEntryNotifier {
  _TrackedGradeNotifier(this.onBuild);

  final void Function() onBuild;

  @override
  GradeEntryState build() {
    onBuild();
    return GradeEntryState(
      selectedClassId: 'class-1',
      selectedAssessmentId: 'assessment-1',
      dirtyStudentIds: const {'student-1'},
      entries: [
        GradeEntryModel(
          studentId: 'student-1',
          studentName: 'Ada',
          marksObtained: 70,
          maxMarks: 100,
        ),
      ],
    );
  }
}

/// The indicator inside a router, with a stand-in for the conflicts screen.
Widget _app({
  Widget home = const Scaffold(body: Center(child: SyncStatusIndicator())),
}) {
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => home),
      GoRoute(
        path: '/sync/conflicts',
        builder: (_, __) => const Scaffold(body: Text('conflicts screen')),
      ),
    ],
  );
  addTearDown(router.dispose);
  return MaterialApp.router(routerConfig: router);
}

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

  Future<FakeSecureStorage> establishSessionScope() async {
    final storage = FakeSecureStorage();
    await writeSyncSessionUserFence(storage, 'user-1');
    await writeSyncSessionTenantFence(storage, 'tenant-1');
    // As sign-in does: the queue binds each new record to this school.
    await writeSyncSessionOrganizationFence(storage, 'org-1');
    addTearDown(() => clearSyncSessionFence(storage));
    return storage;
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

  testWidgets('conflicts remain actionable while the device is offline',
      (tester) async {
    await tester.pumpWidget(
      buildWidget(isOnline: false, conflictedCount: 1),
    );

    expect(find.byIcon(Icons.merge_type), findsOneWidget);
    expect(find.byIcon(Icons.cloud_off), findsNothing);
  });

  testWidgets('conflicts take priority over unrelated pending work',
      (tester) async {
    await tester.pumpWidget(
      buildWidget(
        isOnline: true,
        pendingCount: 2,
        conflictedCount: 1,
      ),
    );

    expect(find.byIcon(Icons.merge_type), findsOneWidget);
    expect(find.byIcon(Icons.sync), findsNothing);
  });

  testWidgets('R7-14: tapping the conflict badge opens the resolution sheet',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'c-1',
        entityId: 'e-1',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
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
    expect(find.text('Review the conflict'), findsOneWidget);
    expect(find.text('Use the server version'), findsNothing);
  });

  testWidgets(
      'R7-14: "Review the conflict" opens the conflicts screen and discards '
      'nothing', (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'c-1',
        entityId: 'e-1',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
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
        child: _app(),
      ),
    );

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Review the conflict'));
    await tester.pumpAndSettle();

    // The conflict is evidence: it stays queued until it is resolved there.
    expect(find.text('conflicts screen'), findsOneWidget);
    expect(manager.conflictedCount, 1);
    expect(manager.all, hasLength(1));
  });

  testWidgets(
      'reviewing a conflict leaves the mounted grade editor and the queued '
      'change as they are', (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'grade-conflict',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
    );
    var editorBuilds = 0;

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
          gradeEntryProvider.overrideWith(
            () => _TrackedGradeNotifier(() => editorBuilds++),
          ),
        ],
        child: _app(
          home: Scaffold(
            body: Consumer(
              builder: (context, ref, _) {
                final entries = ref.watch(gradeEntryProvider).entries;
                return Column(
                  children: [
                    Text('editor rows: ${entries.length}'),
                    const SyncStatusIndicator(),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
    expect(find.text('editor rows: 1'), findsOneWidget);
    expect(editorBuilds, 1);

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Review the conflict'));
    await tester.pumpAndSettle();

    expect(manager.all, hasLength(1));
    expect(editorBuilds, 1);
  });

  testWidgets(
      'reviewing a conflict runs no editor refresh and discards nothing',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'attendance-conflict',
        entityId: 'attendance-1',
        table: 'attendance_records',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
    );
    final registry = SyncConflictRefreshRegistry();
    var refreshCalls = 0;
    registry.register(
      owner: Object(),
      tables: const {'attendance_records'},
      callback: (_) async => refreshCalls++,
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
          syncConflictRefreshRegistryProvider.overrideWithValue(registry),
        ],
        child: _app(),
      ),
    );
    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Review the conflict'));
    await tester.pumpAndSettle();

    expect(refreshCalls, 0);
    expect(manager.conflicted.single.id, 'attendance-conflict');
  });

  testWidgets(
      'a registered refresh that would fail is never called: the link still '
      'opens and the conflict stays', (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'attendance-conflict',
        entityId: 'attendance-1',
        table: 'attendance_records',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
    );
    final registry = SyncConflictRefreshRegistry();
    var refreshCalls = 0;
    registry.register(
      owner: Object(),
      tables: const {'attendance_records'},
      callback: (_) async {
        refreshCalls++;
        throw StateError('network unavailable');
      },
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
          syncConflictRefreshRegistryProvider.overrideWithValue(registry),
        ],
        child: _app(),
      ),
    );
    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Review the conflict'));
    await tester.pumpAndSettle();

    expect(find.text('conflicts screen'), findsOneWidget);
    expect(refreshCalls, 0);
    expect(manager.conflicted.single.id, 'attendance-conflict');
  });

  testWidgets('R7-14: "Keep my changes" re-queues the conflicted op as pending',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'c-1',
        entityId: 'e-1',
        userId: 'user-1',
        status: SyncStatus.conflicted,
        conflict: _versioned,
      ),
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

  testWidgets('resolves two conflicts independently in the same sheet',
      (tester) async {
    final storage = FakeSecureStorage();
    await writeSyncSessionUserFence(storage, 'user-1');
    await writeSyncSessionTenantFence(storage, 'tenant-1');
    // As sign-in does: the queue binds each new record to this school.
    await writeSyncSessionOrganizationFence(storage, 'org-1');
    addTearDown(() => clearSyncSessionFence(storage));
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'grade-conflict',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        status: SyncStatus.conflicted,
        conflict: _versioned,
      ),
    );
    await manager.enqueue(
      makeOp(
        id: 'attendance-conflict',
        entityId: 'attendance-1',
        table: 'attendance_records',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 2),
          ),
          syncQueueProvider.overrideWithValue(manager),
          syncServiceProvider.overrideWith(
            (ref) => throw UnimplementedError('no network in test'),
          ),
        ],
        child: _app(),
      ),
    );

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    final keepGrade = find.byKey(
      const ValueKey('sync-conflict-keep-grade-conflict'),
    );
    final reviewAttendance = find.byKey(
      const ValueKey('sync-conflict-review-attendance-conflict'),
    );
    expect(keepGrade, findsOneWidget);
    expect(reviewAttendance, findsOneWidget);

    await tester.ensureVisible(keepGrade);
    await tester.pump();
    await tester.tap(keepGrade);
    await tester.pumpAndSettle();
    expect(manager.pending.map((op) => op.id), contains('grade-conflict'));
    expect(
      manager.conflicted.map((op) => op.id),
      contains('attendance-conflict'),
    );
    expect(reviewAttendance, findsOneWidget);

    await tester.tap(reviewAttendance);
    await tester.pumpAndSettle();
    expect(manager.pending.map((op) => op.id), ['grade-conflict']);
    expect(manager.conflicted.single.id, 'attendance-conflict');
    expect(find.text('Sync conflict'), findsNothing);
    expect(find.text('conflicts screen'), findsOneWidget);
  });

  testWidgets('same-table conflicts expose distinct safe record summaries',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'grade-conflict-a',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        data: {'marks_obtained': 88, 'max_marks': 100},
        status: SyncStatus.conflicted,
      ),
    );
    await manager.enqueue(
      makeOp(
        id: 'grade-conflict-b',
        entityId: 'grade-2',
        table: 'grades',
        userId: 'user-1',
        data: {'marks_obtained': 61, 'max_marks': 100},
        status: SyncStatus.conflicted,
      ),
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 2),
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

    expect(find.text('Score 88 / 100'), findsOneWidget);
    expect(find.text('Score 61 / 100'), findsOneWidget);
    final keep = tester.getSemantics(
      find.byKey(const ValueKey('sync-conflict-keep-grade-conflict-a')),
    );
    expect(keep.label, contains('Grade change'));
    expect(keep.label, contains('Score 88 / 100'));
    expect(keep.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
    expect(find.bySemanticsLabel(keep.label), findsOneWidget);
    final review = tester.getSemantics(
      find.byKey(const ValueKey('sync-conflict-review-grade-conflict-a')),
    );
    expect(review.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
    expect(find.bySemanticsLabel(review.label), findsOneWidget);
  });

  testWidgets('slow best-effort drain does not block sibling resolution',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'slow-keep',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        status: SyncStatus.conflicted,
        conflict: _versioned,
      ),
    );
    await manager.enqueue(
      makeOp(
        id: 'sibling-accept',
        entityId: 'attendance-1',
        table: 'attendance_records',
        userId: 'user-1',
        status: SyncStatus.conflicted,
        conflict: _versioned,
      ),
    );
    final service = _HangingSyncService(manager);
    addTearDown(() {
      if (!service.drain.isCompleted) service.drain.complete(0);
    });
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 2),
          ),
          syncQueueProvider.overrideWithValue(manager),
          syncServiceProvider.overrideWithValue(service),
        ],
        child: const MaterialApp(
          home: Scaffold(body: Center(child: SyncStatusIndicator())),
        ),
      ),
    );

    await tester.tap(find.byIcon(Icons.merge_type));
    await tester.pumpAndSettle();
    final keepSlow = find.byKey(
      const ValueKey('sync-conflict-keep-slow-keep'),
    );
    await tester.ensureVisible(keepSlow);
    await tester.pump();
    await tester.tap(keepSlow);
    await tester.pump();
    final keepSibling = find.byKey(
      const ValueKey('sync-conflict-keep-sibling-accept'),
    );
    await tester.ensureVisible(keepSibling);
    await tester.pump();
    await tester.tap(keepSibling);
    await tester.pump();

    expect(
      manager.pending.map((op) => op.id),
      unorderedEquals(['slow-keep', 'sibling-accept']),
    );
    expect(manager.conflicted, isEmpty);
  });

  testWidgets('stale keep-mine row reports race without dropping pending',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'stale-conflict',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        status: SyncStatus.conflicted,
        conflict: _versioned,
      ),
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
    await manager.requeueConflictById(
      'stale-conflict',
      userId: 'user-1',
      tenantId: 'tenant-1',
    );
    await tester.tap(
      find.byKey(const ValueKey('sync-conflict-keep-stale-conflict')),
    );
    await tester.pump();

    expect(manager.pending.single.id, 'stale-conflict');
    expect(find.text('This change was already updated.'), findsOneWidget);
  });

  testWidgets('session switch while sheet is open cannot resolve old work',
      (tester) async {
    final storage = await establishSessionScope();
    final manager = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await manager.init();
    await manager.enqueue(
      makeOp(
        id: 'old-session-conflict',
        entityId: 'grade-1',
        table: 'grades',
        userId: 'user-1',
        status: SyncStatus.conflicted,
      ),
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(conflictedCount: 1),
          ),
          syncQueueProvider.overrideWithValue(manager),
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
    await writeSyncSessionUserFence(storage, 'user-2');
    await writeSyncSessionTenantFence(storage, 'tenant-1');
    await tester.tap(
      find.byKey(const ValueKey('sync-conflict-keep-old-session-conflict')),
    );
    await tester.pumpAndSettle();

    expect(manager.pending, isEmpty);
    expect(manager.conflicted.single.id, 'old-session-conflict');
    expect(find.text('Sync conflict'), findsNothing);
    expect(find.text('Account changed. Reopen sync review.'), findsOneWidget);
  });

  test('a refused keep-mine stays in review only while the row is conflicted',
      () {
    expect(
      keepMineOutcome(resolved: true, stillConflicted: false),
      SyncConflictResolution.resolved,
    );
    expect(
      keepMineOutcome(resolved: false, stillConflicted: true),
      SyncConflictResolution.stays,
    );
    expect(
      keepMineOutcome(resolved: false, stillConflicted: false),
      SyncConflictResolution.stale,
    );
  });

  testWidgets(
      'a "Keep my changes" that stays in review leaves the row visible with an '
      'announced message inside the sheet', (tester) async {
    var reviews = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SyncConflictSheet(
            // A row with no reason of its own shows the general message.
            conflicts: [
              makeOp(
                id: 'held',
                entityId: 'e-1',
                userId: 'user-1',
                conflict: _versioned,
              ).copyWith(organizationId: 'org-1'),
            ],
            onKeepMine: (_) async => SyncConflictResolution.stays,
            onReview: () => reviews++,
          ),
        ),
      ),
    );
    await tester.tap(find.byKey(const ValueKey('sync-conflict-keep-held')));
    await tester.pumpAndSettle();

    const message = 'This change stays in review. Nothing was changed.';
    expect(
      find.ancestor(
        of: find.text(message),
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is Semantics && (widget.properties.liveRegion ?? false),
        ),
      ),
      findsWidgets,
    );
    expect(
      find.byKey(const ValueKey('sync-conflict-keep-held')),
      findsOneWidget,
    );
    expect(reviews, 0);
  });

  testWidgets('a "Keep my changes" that throws keeps the row and says so',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SyncConflictSheet(
            conflicts: [makeOp(id: 'broken', entityId: 'e-1')],
            onKeepMine: (_) async => throw StateError('storage unavailable'),
            onReview: () {},
          ),
        ),
      ),
    );
    await tester.tap(find.byKey(const ValueKey('sync-conflict-keep-broken')));
    await tester.pumpAndSettle();

    expect(find.text('Could not resolve this change.'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('sync-conflict-keep-broken')),
      findsOneWidget,
    );
  });
}
