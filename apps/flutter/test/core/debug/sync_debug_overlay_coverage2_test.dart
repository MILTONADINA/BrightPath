import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/debug/sync_debug_overlay.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

// ---------------------------------------------------------------------------
// Fakes — exercise the callbacks the first coverage suite never triggered:
//   * onForceSync  -> ref.read(syncServiceProvider).processQueue()
//   * onClearQueue -> showDialog branches (confirm == true / false / null)
// ---------------------------------------------------------------------------

/// ApiClient stub so SyncService can be constructed without a real network
/// stack or platform secure-storage channel.
class _StubApiClient extends ApiClient {
  _StubApiClient() : super(storage: FakeSecureStorage());
}

/// Records whether [processQueue] was invoked by the "Sync Now" button.
class _RecordingSyncService extends SyncService {
  bool processQueueCalled = false;
  bool? forceRequested;

  _RecordingSyncService(SyncQueueManager queue)
      : super(api: _StubApiClient(), queue: queue);

  @override
  Future<int> processQueue({
    bool force = false,
    bool connectivityRestored = false,
  }) async {
    processQueueCalled = true;
    forceRequested = force;
    return 0;
  }
}

/// Tracks [clearAll] so the "confirmed == true" vs "false/null" branches of
/// onClearQueue can be distinguished.
class _RecordingQueueManager extends SyncQueueManager {
  bool clearAllCalled = false;
  final int _pendingCount;
  final int _failedCount;

  _RecordingQueueManager({int pendingCount = 0, int failedCount = 0})
      : _pendingCount = pendingCount,
        _failedCount = failedCount,
        super(lock: testSyncQueueLock());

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

Widget _buildOverlay({
  required _RecordingQueueManager queue,
  _RecordingSyncService? syncService,
  bool isOnline = true,
}) {
  return ProviderScope(
    overrides: [
      syncStateProvider.overrideWithValue(
        SyncState(
          pendingCount: queue.pendingCount,
          failedCount: queue.failedCount,
        ),
      ),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(queue),
      apiClientProvider.overrideWithValue(_StubApiClient()),
      if (syncService != null)
        syncServiceProvider.overrideWithValue(syncService),
    ],
    child: const MaterialApp(
      home: SyncDebugOverlay(
        child: Scaffold(body: Center(child: Text('Main Content'))),
      ),
    ),
  );
}

Future<void> _expand(WidgetTester tester) async {
  await tester.tap(find.byType(GestureDetector).first);
  await tester.pump();
}

/// Roomy surface so the Stack + Card never overflows the test viewport.
Future<void> _sizeSurface(WidgetTester tester) async {
  await tester.binding.setSurfaceSize(const Size(1200, 2000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
}

void main() {
  group('SyncDebugOverlay — uncovered callbacks', () {
    testWidgets('Sync Now button invokes syncService.processQueue',
        (tester) async {
      await _sizeSurface(tester);
      final queue = _RecordingQueueManager(pendingCount: 4);
      final svc = _RecordingSyncService(queue);

      await tester.pumpWidget(
        _buildOverlay(queue: queue, syncService: svc),
      );
      await tester.pump();
      await _expand(tester);

      expect(svc.processQueueCalled, isFalse);
      await tester.tap(find.text('Sync Now'));
      await tester.pump();

      expect(svc.processQueueCalled, isTrue);
      expect(svc.forceRequested, isTrue);
    });

    testWidgets('Clear -> confirm dialog -> Clear calls clearAll',
        (tester) async {
      await _sizeSurface(tester);
      final queue = _RecordingQueueManager(pendingCount: 2);
      final svc = _RecordingSyncService(queue);

      await tester.pumpWidget(
        _buildOverlay(queue: queue, syncService: svc),
      );
      await tester.pump();
      await _expand(tester);

      // Tap the panel "Clear" button (opens the confirmation dialog).
      await tester.tap(find.widgetWithText(OutlinedButton, 'Clear'));
      await tester.pump();

      // The AlertDialog appears.
      expect(find.text('Clear sync queue?'), findsOneWidget);
      expect(
        find.textContaining('deleting permanently removes 0 unsynced'),
        findsNothing,
      );
      expect(
        find.textContaining('No unsynced changes will be deleted.'),
        findsOneWidget,
      );

      // Confirm via the dialog's FilledButton 'Clear'.
      await tester.tap(find.widgetWithText(FilledButton, 'Clear'));
      await tester.pumpAndSettle();

      expect(queue.clearAllCalled, isTrue);
      expect(find.text('Clear sync queue?'), findsNothing);
    });

    testWidgets('Clear -> confirm dialog -> Cancel does NOT call clearAll',
        (tester) async {
      await _sizeSurface(tester);
      final queue = _RecordingQueueManager(pendingCount: 1);
      final svc = _RecordingSyncService(queue);

      await tester.pumpWidget(
        _buildOverlay(queue: queue, syncService: svc),
      );
      await tester.pump();
      await _expand(tester);

      await tester.tap(find.widgetWithText(OutlinedButton, 'Clear'));
      await tester.pump();
      expect(find.text('Clear sync queue?'), findsOneWidget);

      // Cancel via the dialog's TextButton.
      await tester.tap(find.widgetWithText(TextButton, 'Cancel'));
      await tester.pumpAndSettle();

      expect(queue.clearAllCalled, isFalse);
      expect(find.text('Clear sync queue?'), findsNothing);
    });

    testWidgets('Clear -> dialog dismissed by barrier (confirmed == null)',
        (tester) async {
      await _sizeSurface(tester);
      final queue = _RecordingQueueManager(pendingCount: 1);
      final svc = _RecordingSyncService(queue);

      await tester.pumpWidget(
        _buildOverlay(queue: queue, syncService: svc),
      );
      await tester.pump();
      await _expand(tester);

      await tester.tap(find.widgetWithText(OutlinedButton, 'Clear'));
      await tester.pump();
      expect(find.text('Clear sync queue?'), findsOneWidget);

      // Dismiss via the barrier (tap top-left corner, outside the dialog).
      // showDialog returns null -> confirmed != true -> clearAll not called.
      await tester.tapAt(const Offset(5, 5));
      await tester.pumpAndSettle();

      expect(queue.clearAllCalled, isFalse);
      expect(find.text('Clear sync queue?'), findsNothing);
    });
  });

  group('SyncDebugOverlay — expanded panel offline branch', () {
    testWidgets('expanded panel renders Offline network state', (tester) async {
      await _sizeSurface(tester);
      final queue = _RecordingQueueManager(pendingCount: 0, failedCount: 3);
      final svc = _RecordingSyncService(queue);

      await tester.pumpWidget(
        _buildOverlay(queue: queue, syncService: svc, isOnline: false),
      );
      await tester.pump();
      await _expand(tester);

      // _Row('Network', 'Offline ✗', Colors.red) — the isOnline==false branch.
      expect(find.text('Offline ✗'), findsOneWidget);
      // Failed row with failedCount > 0 (red) value.
      expect(find.text('Failed'), findsOneWidget);
      expect(find.text('3'), findsWidgets);
    });
  });
}
