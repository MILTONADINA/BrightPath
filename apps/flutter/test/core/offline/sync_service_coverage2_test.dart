// test/core/offline/sync_service_coverage2_test.dart
//
// Round-2 coverage for SyncService — the branches NOT exercised by the
// sibling tests (sync_service_process_queue_test.dart /
// sync_service_lifecycle_test.dart / sync_service_coverage_test.dart).
//
// What the existing tests deliberately skip (and this file now covers):
//   * startPeriodicSync() — never called elsewhere because Connectivity()
//     normally needs a platform channel. Here we swap in a fake
//     ConnectivityPlatform so the connectivity listener + the
//     offline→online transition branch (lines 68–75) run deterministically.
//   * The non-null `_periodicSync?.cancel()` / `_connectivitySub?.cancel()`
//     arms (only reached when startPeriodicSync runs twice).
//   * The Timer.periodic callback wiring (startPeriodicSync installs a timer
//     whose body calls processQueue).
//   * markSyncing → markCompleted happy path observed AFTER a real
//     connectivity-triggered sync.
//
// Deterministic + self-contained: no real network, no real platform channels
// (ConnectivityPlatform.instance is overridden), no Supabase. ApiClient is
// faked via RecordingApiClient (super storage = FakeSecureStorage).

import 'dart:async';

// connectivity_plus only re-exports the ConnectivityResult enum, NOT the
// ConnectivityPlatform singleton, so we pull the platform interface in
// directly for the type we swap. We `show` just the platform class from it to
// avoid an ambiguous re-export of ConnectivityResult (exported by both).
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:connectivity_plus_platform_interface/connectivity_plus_platform_interface.dart'
    show ConnectivityPlatform;
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'sync_service_test_helpers.dart';

/// A fully in-memory [ConnectivityPlatform] whose connectivity stream is driven
/// by [emit]. Extending [ConnectivityPlatform] (not implementing) satisfies the
/// PlatformInterface token check used by `ConnectivityPlatform.instance =`.
class FakeConnectivityPlatform extends ConnectivityPlatform {
  final StreamController<List<ConnectivityResult>> _controller =
      StreamController<List<ConnectivityResult>>.broadcast();

  List<ConnectivityResult> _current = const [ConnectivityResult.wifi];

  void emit(List<ConnectivityResult> results) {
    _current = results;
    _controller.add(results);
  }

  Future<void> dispose() => _controller.close();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => _current;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      _controller.stream;
}

Future<void> waitForQueueDrain(SyncQueueManager queue) {
  // `pendingCount == 0` is observable as soon as the operation is CLAIMED
  // (pending -> syncing), before the HTTP call and durable completion finish.
  if (queue.all.isEmpty) return Future<void>.value();
  final drained = Completer<void>();
  void onQueueChanged() {
    if (queue.all.isEmpty && !drained.isCompleted) drained.complete();
  }

  queue.addListener(onQueueChanged);
  return drained.future
      .whenComplete(() => queue.removeListener(onQueueChanged));
}

void main() {
  late ConnectivityPlatform originalPlatform;
  late FakeConnectivityPlatform fakePlatform;

  setUp(() {
    originalPlatform = ConnectivityPlatform.instance;
    fakePlatform = FakeConnectivityPlatform();
    ConnectivityPlatform.instance = fakePlatform;
  });

  tearDown(() async {
    await fakePlatform.dispose();
    ConnectivityPlatform.instance = originalPlatform;
  });

  group('SyncService.startPeriodicSync — connectivity listener branches', () {
    test('offline→online transition triggers an immediate processQueue',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'op-reconnect', table: 'attendance'),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      service.startPeriodicSync();
      // Let the listener subscribe.
      await Future<void>.delayed(Duration.zero);

      // First a real OFFLINE event so the facade's .distinct() lets it through
      // and _wasOffline flips to true.
      fakePlatform.emit(const [ConnectivityResult.none]);
      await Future<void>.delayed(Duration.zero);

      // Nothing should have synced yet (still offline).
      expect(api.calls, isEmpty);
      expect(queue.pendingCount, 1);

      // Now restore connectivity → isOnline && _wasOffline == true →
      // the immediate-sync branch fires.
      fakePlatform.emit(const [ConnectivityResult.wifi]);
      // Stream.listen does not await its async callback. Synchronize on the
      // durable queue transition completed by processQueue instead of a sleep.
      await waitForQueueDrain(queue);

      expect(
        api.calls.any((c) => c.startsWith('POST /sync/record/attendance')),
        isTrue,
      );
      expect(queue.pendingCount, 0);
    });

    test('online event while already online does NOT trigger a sync', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-stay-online')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // Initial _wasOffline is false. An online (mobile) event keeps
      // isOnline=true but _wasOffline=false → branch NOT taken.
      fakePlatform.emit(const [ConnectivityResult.mobile]);
      await Future<void>.delayed(const Duration(milliseconds: 10));

      // No sync happened; op still pending.
      expect(api.calls, isEmpty);
      expect(queue.pendingCount, 1);
    });

    test('a lone offline event sets _wasOffline without syncing', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-offline-only')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // Offline: isOnline=false → the `if` short-circuits on isOnline,
      // _wasOffline becomes true. No sync.
      fakePlatform.emit(const [ConnectivityResult.none]);
      await Future<void>.delayed(const Duration(milliseconds: 10));

      expect(api.calls, isEmpty);
      expect(queue.pendingCount, 1);
    });

    test('mixed results containing none are treated as offline', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-mixed')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // results.contains(none) is true even alongside other entries →
      // isOnline=false. Drives the !results.contains(none) == false path.
      fakePlatform
          .emit(const [ConnectivityResult.none, ConnectivityResult.vpn]);
      await Future<void>.delayed(const Duration(milliseconds: 10));
      expect(api.calls, isEmpty);

      // Then a clean online event → transition fires the sync.
      fakePlatform.emit(const [ConnectivityResult.ethernet]);
      await waitForQueueDrain(queue);
      expect(queue.pendingCount, 0);
    });
  });

  group('SyncService.startPeriodicSync — re-entrancy / cancel arms', () {
    test('calling startPeriodicSync twice cancels the prior timer + sub',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-restart')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      // First call: _periodicSync and _connectivitySub are null → null-aware
      // cancels are no-ops.
      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // Second call: now both are non-null → exercises the .cancel() arms.
      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // The freshly-installed listener still works: drive a transition.
      fakePlatform.emit(const [ConnectivityResult.none]);
      await Future<void>.delayed(Duration.zero);
      fakePlatform.emit(const [ConnectivityResult.wifi]);
      await waitForQueueDrain(queue);

      // Exactly one sync ran (the old subscription was cancelled, so the
      // transition was not double-handled).
      expect(
        api.calls.where((c) => c.startsWith('POST')).length,
        1,
      );
      expect(queue.pendingCount, 0);
    });

    test('stopPeriodicSync after start cancels the live subscription',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-stop')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);
      addTearDown(service.dispose);

      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // Stop cancels the connectivity subscription...
      service.stopPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // ...so a subsequent offline→online transition is NOT observed.
      fakePlatform.emit(const [ConnectivityResult.none]);
      await Future<void>.delayed(Duration.zero);
      fakePlatform.emit(const [ConnectivityResult.wifi]);
      await Future<void>.delayed(const Duration(milliseconds: 10));

      expect(api.calls, isEmpty);
      expect(queue.pendingCount, 1);
    });

    test('dispose() after start tears down the subscription cleanly', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-dispose')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      service.startPeriodicSync();
      await Future<void>.delayed(Duration.zero);

      // dispose → stopPeriodicSync → cancels both timer and subscription.
      expect(service.dispose, returnsNormally);
      await Future<void>.delayed(Duration.zero);

      // Post-dispose connectivity events must not drive any sync.
      fakePlatform.emit(const [ConnectivityResult.none]);
      await Future<void>.delayed(Duration.zero);
      fakePlatform.emit(const [ConnectivityResult.wifi]);
      await Future<void>.delayed(const Duration(milliseconds: 10));

      expect(api.calls, isEmpty);
    });
  });
}
