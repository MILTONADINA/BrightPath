// test/core/offline/connectivity_monitor_test.dart
//
// Unit tests for connectivity_monitor.dart.
// The connectivityProvider uses connectivity_plus (platform channels) and Dio
// (makes real HTTP calls), so we test the Riverpod provider contract and the
// isOnlineProvider helper using overrides — no real network required.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';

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
    test('falls back to the prod backend health endpoint when API_BASE_URL '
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
}
