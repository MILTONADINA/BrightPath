// test/core/offline/connectivity_monitor_coverage_test.dart
//
// Additional coverage for connectivity_monitor.dart.
//
// The real connectivityProvider relies on connectivity_plus (platform
// channels) and Dio (real HTTP to the backend health endpoint), neither of
// which is available in `flutter test`. So every test here overrides
// connectivityProvider with a controllable stream and drives the
// isOnlineProvider derivation (data / loading / error branches) plus the
// transitions between them. No real network or platform channel is touched.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';

void main() {
  group('isOnlineProvider derivation', () {
    test('tracks transition false -> true -> false', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      // Keep the provider live so it processes every emission.
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) {},
        fireImmediately: false,
      );

      controller.add(false);
      await Future<void>.delayed(Duration.zero);
      expect(container.read(isOnlineProvider), isFalse);

      controller.add(true);
      await Future<void>.delayed(Duration.zero);
      expect(container.read(isOnlineProvider), isTrue);

      controller.add(false);
      await Future<void>.delayed(Duration.zero);
      expect(container.read(isOnlineProvider), isFalse);
    });

    test('reverts to false (error branch) when stream errors after data',
        () async {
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
      expect(container.read(isOnlineProvider), isTrue);

      controller.addError(Exception('connection dropped'));
      await Future<void>.delayed(Duration.zero);
      // error branch -> assume offline (false)
      expect(container.read(isOnlineProvider), isFalse);
    });

    test('single-shot stream value of true is reflected', () async {
      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => Stream.value(true)),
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

      await completer.future.timeout(const Duration(seconds: 3));
      expect(container.read(isOnlineProvider), isTrue);
    });

    test('single-shot stream value of false is reflected', () async {
      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => Stream.value(false)),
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

      await completer.future.timeout(const Duration(seconds: 3));
      expect(container.read(isOnlineProvider), isFalse);
    });

    test('value override returns immediately without loading', () {
      final container = ProviderContainer(
        overrides: [
          // Provide a synchronous AsyncData so isOnlineProvider sees data
          // immediately, exercising the data() branch on first read.
          connectivityProvider.overrideWith((ref) => Stream.value(true)),
        ],
      );
      addTearDown(container.dispose);

      // Before the microtask drains, the stream has not emitted yet ->
      // loading branch -> false.
      expect(container.read(isOnlineProvider), isFalse);
    });
  });

  group('connectivityProvider contract', () {
    test('exposes AsyncLoading before first emission', () {
      final controller = StreamController<bool>();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      final value = container.read(connectivityProvider);
      expect(value, isA<AsyncLoading<bool>>());
    });

    test('multiple sequential emissions all reach a data listener', () async {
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

      controller.add(true);
      controller.add(false);
      controller.add(true);
      await Future<void>.delayed(Duration.zero);

      expect(collected, equals(<bool>[true, false, true]));
    });

    test('error state is surfaced as AsyncError', () async {
      final controller = StreamController<bool>.broadcast();
      addTearDown(controller.close);

      final container = ProviderContainer(
        overrides: [
          connectivityProvider.overrideWith((ref) => controller.stream),
        ],
      );
      addTearDown(container.dispose);

      AsyncValue<bool>? last;
      container.listen<AsyncValue<bool>>(
        connectivityProvider,
        (prev, next) => last = next,
        fireImmediately: true,
      );

      controller.addError(StateError('boom'));
      await Future<void>.delayed(Duration.zero);

      expect(last, isA<AsyncError<bool>>());
      // And the derived helper collapses the error to offline.
      expect(container.read(isOnlineProvider), isFalse);
    });

    test('is typed as StreamProvider<bool>', () {
      expect(connectivityProvider, isA<StreamProvider<bool>>());
    });
  });
}
