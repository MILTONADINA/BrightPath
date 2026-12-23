// Feature 57 FR-024/FR-025: "Needs attention" lists the same work the Offline
// section counts, from every durable store, so the section's link never opens
// a screen that hides what it just counted.

import 'dart:async';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/unified_attention/unified_offline_counts.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_screen.dart';
import 'package:brightpath/features/offline_attention/attention_copy.dart';
import 'package:brightpath/features/offline_attention/offline_attention_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/unified_attention/unified_work_fixtures.dart';
import 'attention_test_helpers.dart';

const _attendance = 'attendance.capture.commit';
const _grades = 'grade.entry.record';

Finder _work(String intentId) =>
    find.byKey(ValueKey('attention-work-$intentId'));

Stream<Map<String, OfflineOperationCounts>> Function() _saved(
  List<OfflineWorkRow> items, {
  Set<OfflineWorkStore> unreadable = const {},
}) =>
    () => Stream.value(
          UnifiedOfflineCounts(
            const {},
            items: items,
            unreadable: unreadable,
          ),
        );

const _mixed = <OfflineWorkRow>[
  (
    intentId: 'waiting',
    operationId: 'students.delete',
    state: OfflineWorkState.waiting,
  ),
  (
    intentId: 'held',
    operationId: _attendance,
    state: OfflineWorkState.locked,
  ),
  (
    intentId: 'clash',
    operationId: _grades,
    state: OfflineWorkState.needsAttention,
  ),
  (
    intentId: 'unsure',
    operationId: _grades,
    state: OfflineWorkState.unknownOutcome,
  ),
];

void main() {
  testWidgets('lists work of every store the queue has no card for',
      (tester) async {
    final queue = await attentionQueue([]);
    await tester.pumpWidget(attentionApp(queue, saved: _saved(_mixed)));
    await tester.pumpAndSettle();

    for (final item in _mixed) {
      expect(_work(item.intentId), findsOneWidget, reason: item.intentId);
    }
    expect(find.text('Waiting to send'), findsOneWidget);
    expect(find.text('Locked on this phone'), findsOneWidget);
    expect(find.text('Needs a decision'), findsOneWidget);
    expect(find.text('Outcome unknown'), findsOneWidget);
    expect(find.text('School task'), findsOneWidget);
    expect(find.text(attentionNotSaved), findsNWidgets(4));
    expect(find.text(attentionEmpty), findsNothing);
    expect(
      tester.getTopLeft(_work('held')).dy,
      lessThan(tester.getTopLeft(_work('waiting')).dy),
      reason: 'work needing a person comes before waiting work',
    );
  });

  testWidgets('an item that has a queue card is not listed twice',
      (tester) async {
    final queue = await attentionQueue([
      attentionOp(id: 'q-1', status: SyncStatus.conflicted),
    ]);
    await tester.pumpWidget(
      attentionApp(
        queue,
        saved: _saved(const [
          (
            intentId: 'q-1',
            operationId: _attendance,
            state: OfflineWorkState.needsAttention,
          ),
        ]),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.byKey(const ValueKey('attention-card-q-1')),
      findsOneWidget,
    );
    expect(_work('q-1'), findsNothing);
  });

  testWidgets('unreadable saved work is never "Nothing needs attention"',
      (tester) async {
    final queue = await attentionQueue([]);
    await tester.pumpWidget(
      attentionApp(
        queue,
        saved: _saved(const [], unreadable: {OfflineWorkStore.typedOutbox}),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.byKey(const Key('offline-work-unavailable')),
      findsOneWidget,
    );
    expect(find.text(attentionEmpty), findsNothing);
  });

  testWidgets('an unreadable queue still lists the other stores, and says so',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        // syncQueueProvider is not overridden: its default throws.
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          offlineOperationCountsProvider.overrideWith((_) => _saved(_mixed)()),
        ],
        child: const MaterialApp(home: OfflineAttentionScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(_work('held'), findsOneWidget);
    expect(
      find.byKey(const Key('offline-work-unavailable')),
      findsOneWidget,
    );
  });

  testWidgets('while the stores are read nothing is claimed', (tester) async {
    final never = StreamController<Map<String, OfflineOperationCounts>>();
    // Not awaited: close() of a stream nothing listens to never completes.
    addTearDown(() => unawaited(never.close()));
    final queue = await attentionQueue([]);
    await tester.pumpWidget(attentionApp(queue, saved: () => never.stream));
    await tester.pump();
    await tester.pump();

    expect(find.text(attentionEmpty), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('listed work has a label and holds at 200 percent text',
      (tester) async {
    tester.view.physicalSize = const Size(360, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    final queue = await attentionQueue([]);
    await tester.pumpWidget(
      attentionApp(queue, textScale: 2, saved: _saved(_mixed)),
    );
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(
      find.bySemanticsLabel(
        'Attendance. Locked on this phone. $attentionNotSaved',
      ),
      findsOneWidget,
    );
    handle.dispose();
  });

  testWidgets('the section link opens a list of what the section counted',
      (tester) async {
    final stores = WorkStores();
    addTearDown(() => tester.runAsync(stores.db.close));
    await tester.runAsync(() async {
      await stores.record('from-records', state: 'conflict');
      await stores.intent('from-intents');
      await stores.outbox('from-outbox');
    });
    final queue = await attentionQueue([]);
    final router = GoRouter(
      initialLocation: '/offline',
      routes: [
        GoRoute(
          path: '/offline',
          builder: (_, __) => const OfflineSectionScreen(),
        ),
        GoRoute(
          path: '/offline/attention',
          builder: (_, __) => const OfflineAttentionScreen(),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => authFor(mine)),
          appDatabaseProvider.overrideWithValue(stores.db),
          intentPayloadSealerProvider.overrideWithValue(stores.sealer),
          syncQueueProvider.overrideWithValue(queue),
          isOnlineProvider.overrideWithValue(true),
          nativeOfflineBoundaryProvider.overrideWithValue(
            NativeOfflineBoundary.firstSchoolPortalV1,
          ),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('3 saved items need'), findsOneWidget);

    await tester.tap(find.byKey(const Key('offline-other-work-open')));
    await tester.pumpAndSettle();

    for (final id in ['from-records', 'from-intents', 'from-outbox']) {
      expect(_work(id), findsOneWidget, reason: id);
    }
    // Let drift close its query streams before the test ends.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
  });

  // Last: the fence is process-wide and stays set.
  testWidgets('a locked list shows no saved work', (tester) async {
    markSyncSessionFenceHydrating();
    final queue = await attentionQueue([]);
    await tester.pumpWidget(attentionApp(queue, saved: _saved(_mixed)));
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('attention-denied')), findsOneWidget);
    expect(_work('held'), findsNothing);
  });
}
