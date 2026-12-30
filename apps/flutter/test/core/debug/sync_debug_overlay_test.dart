import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/debug/sync_debug_overlay.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// Build a SyncDebugOverlay with controlled providers.
/// In kDebugMode (always true in tests) the overlay renders.
Widget _buildOverlay({
  int pendingCount = 0,
  int failedCount = 0,
  bool isOnline = true,
}) {
  final fakeQueue = _FakeSyncQueueManager(
    pendingCount: pendingCount,
    failedCount: failedCount,
  );

  return ProviderScope(
    overrides: [
      syncStateProvider.overrideWithValue(
        SyncState(pendingCount: pendingCount, failedCount: failedCount),
      ),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(fakeQueue),
      // Avoid real ApiClient construction
      syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
    ],
    child: const MaterialApp(
      home: SyncDebugOverlay(
        child: Scaffold(
          body: Center(child: Text('Main Content')),
        ),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Minimal fake queue for clearAll interaction test
// ---------------------------------------------------------------------------

class _FakeSyncQueueManager extends SyncQueueManager {
  bool clearAllCalled = false;
  final int _pendingCount;
  final int _failedCount;

  _FakeSyncQueueManager({
    required int pendingCount,
    required int failedCount,
  })  : _pendingCount = pendingCount,
        _failedCount = failedCount,
        super(lock: InMemorySyncQueueLock());

  @override
  int get pendingCount => _pendingCount;

  @override
  int get failedCount => _failedCount;

  @override
  int get conflictedCount => 0;

  @override
  List<SyncOperation> get pending => [];

  @override
  List<SyncOperation> get failed => [];

  @override
  Future<void> clearAll() async {
    clearAllCalled = true;
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('SyncDebugOverlay', () {
    testWidgets('renders child content', (tester) async {
      await tester.pumpWidget(_buildOverlay());
      expect(find.text('Main Content'), findsOneWidget);
    });

    testWidgets('compact chip is shown by default (collapsed state)',
        (tester) async {
      await tester.pumpWidget(_buildOverlay(pendingCount: 3, isOnline: true));
      await tester.pump();
      // Chip contains the pending count and online indicator
      expect(find.textContaining('3'), findsWidgets);
      expect(find.textContaining('Online'), findsOneWidget);
    });

    testWidgets('compact chip shows offline when not connected',
        (tester) async {
      await tester.pumpWidget(_buildOverlay(isOnline: false));
      await tester.pump();
      expect(find.textContaining('Offline'), findsOneWidget);
    });

    testWidgets('compact chip shows failure indicator when failedCount > 0',
        (tester) async {
      await tester.pumpWidget(_buildOverlay(failedCount: 2));
      await tester.pump();
      expect(find.textContaining('2'), findsWidgets);
    });

    testWidgets('tapping chip expands to panel', (tester) async {
      await tester.pumpWidget(_buildOverlay(pendingCount: 1));
      await tester.pump();

      // Tap the compact chip (GestureDetector wrapping it)
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();

      // Expanded panel shows 'Sync Debug' heading
      expect(find.text('Sync Debug'), findsOneWidget);
    });

    testWidgets('expanded panel shows Network row', (tester) async {
      await tester.pumpWidget(_buildOverlay(isOnline: true));
      await tester.pump();
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();
      expect(find.text('Network'), findsOneWidget);
    });

    testWidgets('expanded panel shows Pending and Failed rows', (tester) async {
      await tester.pumpWidget(_buildOverlay(pendingCount: 2, failedCount: 1));
      await tester.pump();
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();
      expect(find.text('Pending'), findsOneWidget);
      expect(find.text('Failed'), findsOneWidget);
    });

    testWidgets('close icon in expanded panel collapses back to chip',
        (tester) async {
      await tester.pumpWidget(_buildOverlay());
      await tester.pump();

      // Expand
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();
      expect(find.text('Sync Debug'), findsOneWidget);

      // Close
      await tester.tap(find.byIcon(Icons.close));
      await tester.pump();
      expect(find.text('Sync Debug'), findsNothing);
    });

    testWidgets('Sync Now button is visible in expanded panel', (tester) async {
      await tester.pumpWidget(_buildOverlay());
      await tester.pump();
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();
      expect(find.text('Sync Now'), findsOneWidget);
    });

    testWidgets('Clear button is visible in expanded panel', (tester) async {
      await tester.pumpWidget(_buildOverlay());
      await tester.pump();
      await tester.tap(find.byType(GestureDetector).first);
      await tester.pump();
      expect(find.text('Clear'), findsOneWidget);
    });
  });
}
