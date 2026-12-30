// test/core/update/update_dialog_coverage2_test.dart
//
// Coverage round 2 for lib/core/update/update_dialog.dart.
//
// The existing update_dialog_gate_test.dart + update_dialog_show_test.dart
// cover the common paths (upToDate gate, forceUpdate gate + force AlertDialog
// existence, optional AlertDialog existence + "Not Now" dismiss). This file
// targets the branches those leave behind:
//
//   UpdateGate.build (asyncState.when):
//     * loading: () => child          — the genuine pending-future branch.
//                                        The existing "loading" test actually
//                                        feeds upToDate data; here we override
//                                        the provider with a future that never
//                                        completes so the loading arm runs.
//     * data → UpdateStatus.optionalUpdate → OptionalUpdateOverlay — the gate's
//                                        switch arm that builds the overlay
//                                        (never exercised through UpdateGate).
//
//   showUpdateDialog:
//     * forceUpdate, state.result != null  — tapping the enabled "Update Now"
//                                        FilledButton routes to launchExternalUrl.
//     * forceUpdate, state.result == null  — the "Update Now" button is disabled
//                                        (onPressed == null ternary branch).
//     * optionalUpdate, state.result != null — tapping the enabled "Update"
//                                        FilledButton launches the URL then pops.
//     * optionalUpdate, state.result == null — the "Update" button is disabled
//                                        and the content interpolates
//                                        `${state.result?.currentVersion}` →
//                                        "null" (the ?. null branch on line 86).
//
// url_launcher is replaced with a recording fake so the launch branches never
// touch a real platform channel.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// `Override` (the type returned by provider.overrideWith*) is exported from
// flutter_riverpod's misc.dart barrel in Riverpod 3.x, not the main barrel.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:url_launcher_platform_interface/url_launcher_platform_interface.dart';

import 'package:brightpath/core/update/update_dialog.dart';
import 'package:brightpath/core/update/update_checker.dart';
import 'package:brightpath/core/update/update_dialog_widgets.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'update_dialog_test_helpers.dart';

/// Recording [UrlLauncherPlatform] so the FilledButton callbacks that call
/// launchExternalUrl never hit a real platform channel. Mirrors the fake used
/// in update_launch_coverage_test.dart.
class _RecordingUrlLauncher extends UrlLauncherPlatform {
  _RecordingUrlLauncher();

  // These tests only need canLaunch to succeed; kept as a mutable field to
  // mirror the fake in update_launch_coverage_test.dart.
  bool canLaunchResult = true;

  final List<String> canLaunchCalls = <String>[];
  final List<String> launchedUrls = <String>[];

  @override
  // ignore: always_declare_return_types
  get linkDelegate => null;

  @override
  Future<bool> canLaunch(String url) async {
    canLaunchCalls.add(url);
    return canLaunchResult;
  }

  @override
  Future<bool> launchUrl(String url, LaunchOptions options) async {
    launchedUrls.add(url);
    return true;
  }
}

/// Wraps [UpdateGate] with a provider scope whose [updateCheckStateProvider]
/// resolution is supplied by [build]. Used to drive the loading branch (with a
/// never-completing future) without going through the convenience helper, which
/// always resolves to data.
Widget buildGateWithProvider(
  Override updateOverride, {
  Widget child = const Text('App Content'),
}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      updateOverride,
    ],
    child: MaterialApp(home: UpdateGate(child: child)),
  );
}

/// Mounts a button that invokes [showUpdateDialog] with [state] when tapped.
Widget showDialogHarness(UpdateCheckState state) {
  return MaterialApp(
    home: Builder(
      builder: (context) => ElevatedButton(
        onPressed: () => showUpdateDialog(context, state),
        child: const Text('Show'),
      ),
    ),
  );
}

void main() {
  late UrlLauncherPlatform original;
  late _RecordingUrlLauncher launcher;

  setUp(() {
    original = UrlLauncherPlatform.instance;
    launcher = _RecordingUrlLauncher();
    UrlLauncherPlatform.instance = launcher;
  });

  tearDown(() {
    UrlLauncherPlatform.instance = original;
  });

  group('UpdateGate — loading branch', () {
    testWidgets('renders child while the update future is still pending',
        (tester) async {
      // A Completer we never complete keeps the FutureProvider in its loading
      // state, so asyncState.when hits the `loading: () => child` arm.
      final completer = Completer<UpdateCheckState>();
      addTearDown(() {
        if (!completer.isCompleted) {
          completer.complete(
            const UpdateCheckState(
              status: UpdateStatus.upToDate,
              appVersion: '2.0.0',
            ),
          );
        }
      });

      await tester.pumpWidget(
        buildGateWithProvider(
          updateCheckStateProvider.overrideWith((_) => completer.future),
        ),
      );
      // Single pump — pumpAndSettle would hang on the pending future.
      await tester.pump();

      expect(find.text('App Content'), findsOneWidget);
      // No blocking update UI while loading.
      expect(find.text('Update Required'), findsNothing);
      expect(find.byType(OptionalUpdateOverlay), findsNothing);
    });
  });

  group('UpdateGate — optionalUpdate branch', () {
    testWidgets('builds OptionalUpdateOverlay and renders child underneath',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(1200, 2000));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: makeResult(currentVersion: '2.0.0'),
      );

      await tester.pumpWidget(buildGate(state: state));
      // After the FutureProvider resolves, the gate switch returns the overlay,
      // which renders its child immediately (before the post-frame sheet).
      await tester.pump();
      expect(find.byType(OptionalUpdateOverlay), findsOneWidget);
      expect(find.text('App Content'), findsOneWidget);

      // Drive the post-frame callback so the optional sheet appears via the
      // gate-built overlay (no blocking force UI).
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('Update Required'), findsNothing);
      expect(find.text('Update Available'), findsWidgets);
    });
  });

  group('showUpdateDialog — force update button branches', () {
    testWidgets('tapping enabled "Update Now" launches the update URL',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
        result: makeResult(
          currentVersion: '2.0.0',
          updateUrl: 'https://play.google.com/store/apps/details?id=force',
        ),
      );

      await tester.pumpWidget(showDialogHarness(state));
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Update Now'));
      await tester.pumpAndSettle();

      expect(launcher.canLaunchCalls, hasLength(1));
      expect(
        launcher.launchedUrls.single,
        'https://play.google.com/store/apps/details?id=force',
      );
    });

    testWidgets('"Update Now" is disabled when state.result is null',
        (tester) async {
      const state = UpdateCheckState(
        status: UpdateStatus.forceUpdate,
        appVersion: '0.5.0',
      );

      await tester.pumpWidget(showDialogHarness(state));
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();

      // The dialog renders, but the FilledButton's onPressed is null.
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
      expect(button.enabled, isFalse);

      // Tapping the disabled button does nothing — no launch occurs.
      await tester.tap(find.text('Update Now'));
      await tester.pumpAndSettle();
      expect(launcher.canLaunchCalls, isEmpty);
      expect(launcher.launchedUrls, isEmpty);
    });
  });

  group('showUpdateDialog — optional update button branches', () {
    testWidgets('tapping enabled "Update" launches the URL and pops the dialog',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: makeResult(
          currentVersion: '2.0.0',
          updateUrl: 'https://play.google.com/store/apps/details?id=optional',
        ),
      );

      await tester.pumpWidget(showDialogHarness(state));
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Update'));
      await tester.pumpAndSettle();

      expect(launcher.canLaunchCalls, hasLength(1));
      expect(
        launcher.launchedUrls.single,
        'https://play.google.com/store/apps/details?id=optional',
      );
      // onPressed also pops the dialog after launching.
      expect(find.byType(AlertDialog), findsNothing);
    });

    testWidgets(
        '"Update" is disabled and content shows "null" when result is null',
        (tester) async {
      const state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
      );

      await tester.pumpWidget(showDialogHarness(state));
      await tester.tap(find.text('Show'));
      await tester.pumpAndSettle();

      // The optional dialog still renders.
      expect(find.text('Update Available'), findsOneWidget);
      expect(find.text('Not Now'), findsOneWidget);

      // `${state.result?.currentVersion}` resolves to "null" when result is
      // null — exercises the ?. null branch in the content string.
      expect(find.textContaining('Version null is available'), findsOneWidget);

      // The "Update" FilledButton is disabled (onPressed null ternary branch).
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
      expect(button.enabled, isFalse);

      // Tapping it launches nothing.
      await tester.tap(find.text('Update'));
      await tester.pumpAndSettle();
      expect(launcher.launchedUrls, isEmpty);

      // "Not Now" still works to dismiss.
      await tester.tap(find.text('Not Now'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsNothing);
    });
  });
}
