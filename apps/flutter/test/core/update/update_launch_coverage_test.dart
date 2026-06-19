// test/core/update/update_launch_coverage_test.dart
//
// Coverage tests for lib/core/update/update_launch.dart — the small
// `launchExternalUrl` helper used by the update screens and dialog.
//
// The real `url_launcher` top-level functions delegate to
// `UrlLauncherPlatform.instance`:
//   * canLaunchUrl(uri)            -> instance.canLaunch(uri.toString())
//   * launchUrl(uri, mode: ...)    -> instance.launchUrl(uri.toString(), opts)
//
// We install a recording fake platform so the helper never touches a real
// platform channel, then assert every branch of `launchExternalUrl`:
//   1. Uri.tryParse returns null            -> early return, no platform calls.
//   2. canLaunch returns false              -> no launch attempted.
//   3. canLaunch returns true               -> launch attempted with the
//                                              externalApplication mode.

import 'package:flutter_test/flutter_test.dart';
import 'package:url_launcher_platform_interface/url_launcher_platform_interface.dart';

import 'package:brightpath/core/update/update_launch.dart';

/// A recording [UrlLauncherPlatform] implementation that captures every
/// `canLaunch` / `launchUrl` invocation and returns a configurable result.
class _RecordingUrlLauncher extends UrlLauncherPlatform {
  _RecordingUrlLauncher({this.canLaunchResult = true});

  /// Value returned from [canLaunch].
  bool canLaunchResult;

  final List<String> canLaunchCalls = <String>[];
  final List<String> launchedUrls = <String>[];
  final List<PreferredLaunchMode> launchedModes = <PreferredLaunchMode>[];

  // The base class returns a `LinkDelegate?`. We omit the explicit type here so
  // the test does not need to import the (un-barreled) `link.dart` library; the
  // return type is inherited from the override target.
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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late UrlLauncherPlatform original;

  setUp(() {
    original = UrlLauncherPlatform.instance;
  });

  tearDown(() {
    // Restore the real platform implementation so we never leak our fake into
    // other test files in the same suite run.
    UrlLauncherPlatform.instance = original;
  });

  // Helper that installs a fresh recording platform for a test.
  _RecordingUrlLauncher install({bool canLaunch = true}) {
    final fake = _RecordingUrlLauncher(canLaunchResult: canLaunch);
    UrlLauncherPlatform.instance = fake;
    return fake;
  }

  group('launchExternalUrl', () {
    test('returns early without touching the platform for an unparseable URL',
        () async {
      final fake = install(canLaunch: true);

      // 'http://[' makes Uri.tryParse return null (verified literal).
      await launchExternalUrl('http://[');

      expect(fake.canLaunchCalls, isEmpty,
          reason: 'null Uri should short-circuit before canLaunchUrl',);
      expect(fake.launchedUrls, isEmpty);
    });

    test('does NOT launch when canLaunchUrl reports false', () async {
      final fake = install(canLaunch: false);

      await launchExternalUrl('https://play.google.com/store/apps');

      // canLaunch is consulted...
      expect(fake.canLaunchCalls, hasLength(1));
      expect(
        fake.canLaunchCalls.single,
        'https://play.google.com/store/apps',
      );
      // ...but launch is never attempted.
      expect(fake.launchedUrls, isEmpty);
      expect(fake.launchedModes, isEmpty);
    });

    test('launches with externalApplication mode when canLaunchUrl is true',
        () async {
      final fake = install(canLaunch: true);

      const url = 'https://play.google.com/store/apps/details?id=com.brightpath';
      await launchExternalUrl(url);

      expect(fake.canLaunchCalls, hasLength(1));
      expect(fake.canLaunchCalls.single, url);

      expect(fake.launchedUrls, hasLength(1));
      expect(fake.launchedUrls.single, url);
      // url_launcher maps LaunchMode.externalApplication ->
      // PreferredLaunchMode.externalApplication at the platform layer.
      expect(
        fake.launchedModes.single,
        PreferredLaunchMode.externalApplication,
      );
    });

    test('passes a normalized https URI through to the platform unchanged',
        () async {
      final fake = install(canLaunch: true);

      const url = 'https://apps.apple.com/app/id000000000';
      await launchExternalUrl(url);

      // The helper builds the Uri then converts back to String for the
      // platform call; for a well-formed https URL that round-trips intact.
      expect(fake.launchedUrls.single, url);
    });

    test('handles a custom-scheme URL that the platform refuses to launch',
        () async {
      final fake = install(canLaunch: false);

      await launchExternalUrl('market://details?id=com.brightpath');

      expect(fake.canLaunchCalls.single, 'market://details?id=com.brightpath');
      expect(fake.launchedUrls, isEmpty);
    });

    test('completes normally (no throw) across repeated invocations', () async {
      final fake = install(canLaunch: true);

      await launchExternalUrl('https://example.com/a');
      await launchExternalUrl('https://example.com/b');

      expect(fake.launchedUrls, <String>[
        'https://example.com/a',
        'https://example.com/b',
      ]);
    });

    test('installing the recording fake is accepted as a platform instance',
        () {
      // Assigning to UrlLauncherPlatform.instance runs PlatformInterface.verify
      // against the platform token; a malformed subclass would throw here.
      final fake = install(canLaunch: true);
      expect(UrlLauncherPlatform.instance, same(fake));
    });
  });
}
