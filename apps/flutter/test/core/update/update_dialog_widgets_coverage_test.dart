// ignore_for_file: unused_element_parameter
// test/core/update/update_dialog_widgets_coverage_test.dart
//
// Widget coverage tests for lib/core/update/update_dialog_widgets.dart.
//
// Targets the OptionalUpdateOverlay StatefulWidget and its private
// _OptionalUpdateSheet content:
//   * The overlay renders its child immediately and posts a dismissible
//     modal bottom sheet after the first frame (addPostFrameCallback).
//   * The sheet shows the "Update Available" header, the new-releases icon,
//     and a body line interpolating result.currentVersion + state.appVersion.
//   * Tapping "Update Now" launches the update URL (externalApplication mode)
//     via launchExternalUrl, then pops the sheet — after which the overlay
//     flips _dismissed = true and the post-frame callback no longer re-posts.
//   * Tapping "Not Now" invokes onDismiss, which pops the sheet and sets
//     _dismissed = true; the overlay then renders the child directly with no
//     sheet re-appearing.
//
// OptionalUpdateOverlay uses no Riverpod providers, so the widgets are built
// directly inside a MaterialApp + Scaffold. The url_launcher platform channel
// is replaced with a recording fake so "Update Now" never touches a real
// platform channel.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:url_launcher_platform_interface/url_launcher_platform_interface.dart';

import 'package:brightpath/core/update/update_checker.dart';
import 'package:brightpath/core/update/update_dialog_widgets.dart';

/// Recording [UrlLauncherPlatform] so launchExternalUrl (invoked by the
/// "Update Now" button) never hits a real platform channel. Mirrors the fake
/// used in update_launch_coverage_test.dart.
class _RecordingUrlLauncher extends UrlLauncherPlatform {
  _RecordingUrlLauncher({this.canLaunchResult = true});

  bool canLaunchResult;

  final List<String> canLaunchCalls = <String>[];
  final List<String> launchedUrls = <String>[];
  final List<PreferredLaunchMode> launchedModes = <PreferredLaunchMode>[];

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
    launchedModes.add(options.mode);
    return true;
  }
}

VersionCheckResult _makeResult({
  String currentVersion = '2.0.0',
  String minimumVersion = '1.0.0',
  String updateUrl =
      'https://play.google.com/store/apps/details?id=com.brightpath',
  bool isForceUpdate = false,
}) {
  return VersionCheckResult(
    currentVersion: currentVersion,
    minimumVersion: minimumVersion,
    updateUrl: updateUrl,
    isForceUpdate: isForceUpdate,
  );
}

Widget _harness(UpdateCheckState state) {
  return MaterialApp(
    home: Scaffold(
      body: OptionalUpdateOverlay(
        state: state,
        child: const Text('App Content'),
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

  group('OptionalUpdateOverlay', () {
    testWidgets('renders its child immediately', (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );

      await tester.pumpWidget(_harness(state));
      // Before the post-frame callback runs, only the child is mounted.
      expect(find.text('App Content'), findsOneWidget);

      await tester.pumpAndSettle();
    });

    testWidgets('posts the optional update sheet after the first frame',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );

      await tester.pumpWidget(_harness(state));
      await tester.pumpAndSettle();

      // _OptionalUpdateSheet content is now visible.
      expect(find.text('Update Available'), findsOneWidget);
      expect(find.byIcon(Icons.new_releases_rounded), findsOneWidget);
      expect(find.text('Update Now'), findsOneWidget);
      expect(find.text('Not Now'), findsOneWidget);
      // Child stays mounted underneath the sheet.
      expect(find.text('App Content'), findsOneWidget);
    });

    testWidgets('sheet body interpolates current version and app version',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '3.4.5'),
      );

      await tester.pumpWidget(_harness(state));
      await tester.pumpAndSettle();

      // "Version 3.4.5 is available (you have 1.5.0). ..."
      expect(find.textContaining('3.4.5'), findsOneWidget);
      expect(find.textContaining('1.5.0'), findsOneWidget);
    });

    testWidgets(
        'tapping Update Now launches the update URL and dismisses the sheet',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(
          currentVersion: '2.0.0',
          updateUrl: 'https://play.google.com/store/apps/details?id=brightpath',
        ),
      );

      await tester.pumpWidget(_harness(state));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Update Now'));
      await tester.pumpAndSettle();

      // launchExternalUrl routed through the platform with the external mode.
      expect(launcher.canLaunchCalls, hasLength(1));
      expect(
        launcher.launchedUrls.single,
        'https://play.google.com/store/apps/details?id=brightpath',
      );
      expect(
        launcher.launchedModes.single,
        PreferredLaunchMode.externalApplication,
      );

      // Sheet is gone; the child remains and the sheet does not re-post.
      expect(find.text('Update Available'), findsNothing);
      expect(find.text('App Content'), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 16));
      expect(find.text('Update Available'), findsNothing);
    });

    testWidgets('tapping Not Now dismisses the sheet without launching',
        (tester) async {
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );

      await tester.pumpWidget(_harness(state));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Not Now'));
      await tester.pumpAndSettle();

      // onDismiss popped the sheet; no URL was launched.
      expect(launcher.launchedUrls, isEmpty);
      expect(find.text('Update Available'), findsNothing);
      // Child renders directly (overlay is now in the _dismissed branch).
      expect(find.text('App Content'), findsOneWidget);

      // A further frame must not re-post the sheet (_dismissed short-circuits
      // the build + the post-frame callback guard).
      await tester.pump(const Duration(milliseconds: 16));
      expect(find.text('Update Available'), findsNothing);
    });

    testWidgets('does not launch a URL when canLaunch reports false',
        (tester) async {
      launcher.canLaunchResult = false;
      final state = UpdateCheckState(
        status: UpdateStatus.optionalUpdate,
        appVersion: '1.5.0',
        result: _makeResult(currentVersion: '2.0.0'),
      );

      await tester.pumpWidget(_harness(state));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Update Now'));
      await tester.pumpAndSettle();

      // canLaunch consulted, but launch refused → sheet still dismissed.
      expect(launcher.canLaunchCalls, hasLength(1));
      expect(launcher.launchedUrls, isEmpty);
      expect(find.text('Update Available'), findsNothing);
      expect(find.text('App Content'), findsOneWidget);
    });
  });
}
