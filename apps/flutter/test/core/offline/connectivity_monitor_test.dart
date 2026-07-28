// test/core/offline/connectivity_monitor_test.dart
//
// Unit tests for connectivity_monitor.dart.
// The connectivityProvider uses connectivity_plus (platform channels) and Dio
// (makes real HTTP calls), so we test the Riverpod provider contract and the
// isOnlineProvider helper using overrides — no real network required.

import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';

/// Scripted ping: returns [script] values in order (last value repeats),
/// logging every call's timeout into [timeouts].
HealthPing scriptedPing(List<bool> script, {List<Duration>? timeouts}) {
  var i = 0;
  return (timeout) async {
    timeouts?.add(timeout);
    final result = i < script.length ? script[i] : script.last;
    i++;
    return result;
  };
}

/// Immediate wait that records every requested delay.
Wait recordingWait(List<Duration> log) => (d) async => log.add(d);

void main() {
  group('isOnlineProvider', () {
    test('defaults to false while loading even when stream will emit true', () {
      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith(
            (ref) => Stream.value(true),
          ),
        ],
      );
      addTearDown(container.dispose);

      // Read synchronously before the stream resolves: still loading →
      // defaults to offline (false) so writes are queued, not networked.
      final result = container.read(isOnlineProvider);
      expect(result, isFalse);
    });

    test('returns false when connectivityProvider is still loading', () {
      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith(
            (ref) => const Stream<bool>.empty(),
          ),
        ],
      );
      addTearDown(container.dispose);

      // loading state → assume offline until proven online
      final result = container.read(isOnlineProvider);
      expect(result, isFalse);
    });

    test('returns false when connectivityProvider errors', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      // Listen to force provider to be live and capture the error state.
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) {},
        fireImmediately: false,
      );

      controller.addError(Exception('connectivity failure'));
      await Future<void>.delayed(Duration.zero);

      // error state → assume offline so writes are queued, not networked.
      final result = container.read(isOnlineProvider);
      expect(result, isFalse);
    });

    test('returns false after connectivityProvider emits false', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      // Listen to force provider to be live
      final values = <bool>[];
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) => next.whenData(values.add),
        fireImmediately: false,
      );

      controller.add(false);
      await Future<void>.delayed(Duration.zero);

      final result = container.read(isOnlineProvider);
      expect(result, isFalse);
    });

    test('returns true when connectivityProvider emits true', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) {},
        fireImmediately: false,
      );

      controller.add(true);
      await Future<void>.delayed(Duration.zero);

      final result = container.read(isOnlineProvider);
      expect(result, isTrue);
    });
  });

  group('healthCheckUrl', () {
    test(
        'falls back to the prod backend health endpoint when API_BASE_URL '
        'is unset', () {
      // No --dart-define=API_BASE_URL is set in the test environment, so the
      // helper must fall back to the prod constant (mirroring ApiClient).
      expect(
        healthCheckUrl(),
        'https://brightpath-backend-delta.vercel.app/api/v1/health',
      );
    });

    test('derives /health from the configured base (no double slash)', () {
      // The URL is built from <base>/health and must never produce `//health`.
      final url = healthCheckUrl();
      expect(url.endsWith('/health'), isTrue);
      expect(url.endsWith('//health'), isFalse);
      // The base portion preserves the /api/v1 prefix that ApiClient uses.
      expect(url.contains('/api/v1/health'), isTrue);
    });
  });

  group('connectivityProvider', () {
    test('is a StreamProvider<bool>', () {
      expect(connectivityProvider, isA<StreamProvider<bool>>());
    });

    test('override delivers emitted values to listeners', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      final collected = <bool>[];
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) => next.whenData(collected.add),
        fireImmediately: false,
      );

      controller.add(false);
      controller.add(true);
      await Future<void>.delayed(Duration.zero);

      expect(collected, contains(false));
      expect(collected, contains(true));
    });

    test('async data value is true when stream emits true', () async {
      final controller = StreamController<bool>();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      final completer = Completer<bool>();
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) {
          next.whenData((v) {
            if (!completer.isCompleted) completer.complete(v);
          });
        },
        fireImmediately: false,
      );

      controller.add(true);
      final value = await completer.future.timeout(const Duration(seconds: 3));
      expect(value, isTrue);
    });
  });

  group('probeWithRetry — hysteresis (one slow ping is not authoritative)', () {
    test(
        'single failed ping followed by success returns ONLINE, with a '
        'longer confirmation timeout', () async {
      final timeouts = <Duration>[];
      final result = await probeWithRetry(
        scriptedPing([false, true], timeouts: timeouts),
        wait: recordingWait([]),
      );
      expect(
        result,
        isTrue,
        reason: 'one slow/failed ping must never flip the app offline',
      );
      expect(timeouts, [kFirstPingTimeout, kConfirmPingTimeout]);
      expect(
        kConfirmPingTimeout > kFirstPingTimeout,
        isTrue,
        reason: 'the confirmation attempt must tolerate a slow 3G link',
      );
    });

    test(
        'returns OFFLINE only after kPingFailureThreshold consecutive '
        'failures', () async {
      final timeouts = <Duration>[];
      final result = await probeWithRetry(
        scriptedPing([false], timeouts: timeouts),
        wait: recordingWait([]),
      );
      expect(result, isFalse);
      expect(timeouts.length, kPingFailureThreshold);
      expect(
        kPingFailureThreshold >= 2,
        isTrue,
        reason: 'threshold of 1 would make a single ping authoritative',
      );
    });

    test(
        'first successful ping short-circuits (no extra requests on a '
        'healthy link)', () async {
      final timeouts = <Duration>[];
      await probeWithRetry(
        scriptedPing([true], timeouts: timeouts),
        wait: recordingWait([]),
      );
      expect(timeouts.length, 1);
    });
  });

  group('offlineReprobeDelay — capped backoff', () {
    test(
        'doubles from 5s and caps at 60s (no tight polling, no unbounded '
        'growth)', () {
      expect(offlineReprobeDelay(0), const Duration(seconds: 5));
      expect(offlineReprobeDelay(1), const Duration(seconds: 10));
      expect(offlineReprobeDelay(2), const Duration(seconds: 20));
      expect(offlineReprobeDelay(3), const Duration(seconds: 40));
      expect(offlineReprobeDelay(4), const Duration(seconds: 60));
      expect(offlineReprobeDelay(100), const Duration(seconds: 60));
    });
  });

  group('connectivityStatusStream — state machine', () {
    test('no interface -> offline immediately, without any ping', () async {
      final pingTimeouts = <Duration>[];
      final changes = StreamController<List<ConnectivityResult>>();
      addTearDown(changes.close);

      final emissions = <bool>[];
      final sub = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.none],
        interfaceChanges: changes.stream,
        ping: scriptedPing([true], timeouts: pingTimeouts),
        wait: recordingWait([]),
      ).listen(emissions.add);
      addTearDown(sub.cancel);

      await pumpEventQueue();
      expect(emissions, [false]);
      expect(
        pingTimeouts,
        isEmpty,
        reason: 'pinging without an interface is pointless',
      );
    });

    test(
        'one slow ping on a live interface stays ONLINE — false is never '
        'emitted (regression: single-shot ping flipped offline)', () async {
      final changes = StreamController<List<ConnectivityResult>>();
      addTearDown(changes.close);

      final emissions = <bool>[];
      final sub = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.mobile],
        interfaceChanges: changes.stream,
        ping: scriptedPing([false, true]), // first ping times out, retry OK
        wait: recordingWait([]),
      ).listen(emissions.add);
      addTearDown(sub.cancel);

      await pumpEventQueue();
      expect(
        emissions,
        [true],
        reason: 'a single failed ping must not surface as offline',
      );
    });

    test(
        'RECOVERS via backoff re-probe with NO interface-change event '
        '(regression: stuck offline until an interface change)', () async {
      final changes = StreamController<List<ConnectivityResult>>();
      addTearDown(changes.close);
      final waits = <Duration>[];

      final emissions = <bool>[];
      final sub = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.mobile],
        // Both initial-probe attempts fail -> offline; the NEXT probe (fired
        // by the backoff loop, not by any interface event) succeeds.
        interfaceChanges: changes.stream,
        ping: scriptedPing([false, false, true]),
        wait: recordingWait(waits),
      ).listen(emissions.add);
      addTearDown(sub.cancel);

      await pumpEventQueue();
      expect(
        emissions,
        [false, true],
        reason: 'recovery must not depend on an interface-change event',
      );
      expect(
        waits,
        contains(offlineReprobeDelay(0)),
        reason: 're-probe must be scheduled on the backoff delay',
      );
    });

    test('interface loss event flips offline without further pinging',
        () async {
      final pingTimeouts = <Duration>[];
      final changes = StreamController<List<ConnectivityResult>>();
      addTearDown(changes.close);

      final emissions = <bool>[];
      final sub = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.wifi],
        interfaceChanges: changes.stream,
        ping: scriptedPing([true], timeouts: pingTimeouts),
        wait: recordingWait([]),
      ).listen(emissions.add);
      addTearDown(sub.cancel);

      await pumpEventQueue();
      expect(emissions, [true]);
      final pingsWhileOnline = pingTimeouts.length;

      changes.add([ConnectivityResult.none]);
      await pumpEventQueue();
      expect(emissions, [true, false]);
      expect(
        pingTimeouts.length,
        pingsWhileOnline,
        reason: 'losing the interface needs no health ping',
      );
    });

    test('duplicate states are not re-emitted (no rebuild churn)', () async {
      final changes = StreamController<List<ConnectivityResult>>();
      addTearDown(changes.close);

      final emissions = <bool>[];
      final sub = connectivityStatusStream(
        checkInterfaces: () async => [ConnectivityResult.wifi],
        interfaceChanges: changes.stream,
        ping: scriptedPing([true]),
        wait: recordingWait([]),
      ).listen(emissions.add);
      addTearDown(sub.cancel);

      await pumpEventQueue();
      // wifi -> mobile handover, still online: no duplicate `true`.
      changes.add([ConnectivityResult.mobile]);
      await pumpEventQueue();
      expect(emissions, [true]);
    });
  });
}
