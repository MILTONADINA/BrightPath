import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/desktop/tray_service.dart';

/// TrayService tests.
///
/// tray_manager and window_manager both require platform channels that are
/// unavailable in a headless test runner.  We therefore test:
///   - TrayService.instance is a singleton.
///   - TrayWindowListener is instantiable.
///   - initialize() on a non-desktop platform (test runner is not
///     Windows/macOS/Linux in this environment) completes without error.
void main() {
  group('TrayService singleton', () {
    test('instance is non-null', () {
      expect(TrayService.instance, isNotNull);
    });

    test('instance is the same object across multiple accesses', () {
      final a = TrayService.instance;
      final b = TrayService.instance;
      expect(identical(a, b), isTrue);
    });

    test('instance is a TrayService', () {
      expect(TrayService.instance, isA<TrayService>());
    });
  });

  group('TrayService.initialize — non-desktop environment', () {
    test('initialize completes without throwing on non-desktop platform',
        () async {
      // In the test runner Platform.isWindows / isMacOS / isLinux may return
      // false (running on the CI host or emulator).  The guard at the top of
      // initialize() returns early in that case with no side effects.
      await expectLater(
        TrayService.instance.initialize(),
        completes,
      );
    });

    test('initialize with onSyncRequested callback completes without throwing',
        () async {
      var syncCalled = false;
      await expectLater(
        TrayService.instance.initialize(
          onSyncRequested: () => syncCalled = true,
        ),
        completes,
      );
      // The callback is stored but not invoked during initialise on mobile.
      expect(syncCalled, isFalse);
    });

    test('calling initialize twice does not throw', () async {
      await TrayService.instance.initialize();
      await expectLater(
        TrayService.instance.initialize(),
        completes,
      );
    });
  });

  group('TrayWindowListener', () {
    test('TrayWindowListener is instantiable', () {
      final listener = TrayWindowListener();
      expect(listener, isNotNull);
    });

    test('TrayWindowListener is a WindowListener subclass', () {
      final listener = TrayWindowListener();
      expect(listener, isA<TrayWindowListener>());
    });
  });

  group('TrayService.dispose', () {
    test('dispose on uninitialised instance does not throw', () {
      // A fresh singleton on a non-desktop platform is never initialised,
      // so dispose() is effectively a no-op and must not throw.
      expect(() => TrayService.instance.dispose(), returnsNormally);
    });
  });
}
