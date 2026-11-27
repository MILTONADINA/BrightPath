// INV-VERIFY-024-TOPOLOGY: Verifies iOS native build wiring (Info.plist, AppDelegate, Xcode project and Podfile) that no Dart test can execute.
import 'dart:io';

// This configuration-only test deliberately runs on the Dart VM; Flutter's
// test dependency supplies package:test without requiring a device/runtime.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

void main() {
  group('iOS native configuration', () {
    test('Firebase never starts before the Dart push gate (ADR-012 D1)', () {
      final info = File('ios/Runner/Info.plist').readAsStringSync();
      final appDelegate =
          File('ios/Runner/AppDelegate.swift').readAsStringSync();

      expect(
        info,
        matches(
          RegExp(r'<key>FirebaseMessagingAutoInitEnabled</key>\s*<false/>'),
        ),
      );
      expect(appDelegate, isNot(contains('FirebaseApp.configure')));
    });

    test('registers background sync with BGTaskScheduler', () {
      final info = File('ios/Runner/Info.plist').readAsStringSync();
      final appDelegate =
          File('ios/Runner/AppDelegate.swift').readAsStringSync();

      expect(
        _plistArray(info, 'BGTaskSchedulerPermittedIdentifiers'),
        contains('brightpath.backgroundSync'),
      );
      expect(_plistArray(info, 'UIBackgroundModes'), contains('fetch'));
      expect(appDelegate, contains('import workmanager_apple'));
      expect(
        appDelegate,
        matches(
          RegExp(
            r'WorkmanagerPlugin\.registerPeriodicTask\(\s*'
            r'withIdentifier:\s*"brightpath\.backgroundSync"',
            multiLine: true,
          ),
        ),
      );
      expect(
        appDelegate,
        matches(
          RegExp(
            r'WorkmanagerPlugin\.setPluginRegistrantCallback\s*\{.*?'
            r'GeneratedPluginRegistrant\.register\(with:',
            multiLine: true,
            dotAll: true,
          ),
        ),
      );
      expect(
        appDelegate.indexOf('WorkmanagerPlugin.setPluginRegistrantCallback'),
        lessThan(
          appDelegate.indexOf('WorkmanagerPlugin.registerPeriodicTask'),
        ),
        reason: 'Plugins must be ready before iOS can launch the task handler.',
      );
    });

    test('enables the iOS push notification capabilities', () {
      final info = File('ios/Runner/Info.plist').readAsStringSync();
      final entitlementsFile = File('ios/Runner/Runner.entitlements');
      if (!entitlementsFile.existsSync()) {
        fail('Runner.entitlements must exist');
      }
      final entitlements = entitlementsFile.readAsStringSync();
      final project =
          File('ios/Runner.xcodeproj/project.pbxproj').readAsStringSync();

      expect(
        _plistArray(info, 'UIBackgroundModes'),
        contains('remote-notification'),
      );
      expect(
        RegExp(
          r'<key>aps-environment</key>\s*<string>development</string>',
        ).hasMatch(entitlements),
        isTrue,
      );
      expect(
        'CODE_SIGN_ENTITLEMENTS = Runner/Runner.entitlements;'
            .allMatches(project)
            .length,
        3,
      );
      expect(
        project,
        matches(
          RegExp(r'com\.apple\.Push = \{\s*enabled = 1;', multiLine: true),
        ),
      );
      expect(
        project,
        matches(
          RegExp(
            r'com\.apple\.BackgroundModes = \{\s*enabled = 1;',
            multiLine: true,
          ),
        ),
      );
    });

    test('repairs the firebase_messaging privacy resource bundle', () {
      final podfile = File('ios/Podfile').readAsStringSync();
      final manifest = _readPrivacyManifest('firebase_messaging');

      expect(
        manifest,
        contains('NSPrivacyAccessedAPICategoryUserDefaults'),
      );
      expect(manifest, contains('<string>CA92.1</string>'));
      expect(
        podfile,
        contains('firebase_messaging-firebase_messaging_Privacy'),
      );
      expect(
        podfile,
        contains('PrivacyManifests/firebase_messaging/PrivacyInfo.xcprivacy'),
      );
    });

    test('declares package_info_plus FileTimestamp access', () {
      final podfile = File('ios/Podfile').readAsStringSync();
      final manifest = _readPrivacyManifest('package_info_plus');

      expect(
        manifest,
        contains('NSPrivacyAccessedAPICategoryFileTimestamp'),
      );
      expect(manifest, contains('<string>C617.1</string>'));
      expect(
        podfile,
        contains('package_info_plus-package_info_plus_privacy'),
      );
      expect(
        podfile,
        contains('PrivacyManifests/package_info_plus/PrivacyInfo.xcprivacy'),
      );
    });
  });
}

String _readPrivacyManifest(String packageName) {
  final file = File(
    'ios/PrivacyManifests/$packageName/PrivacyInfo.xcprivacy',
  );
  if (!file.existsSync()) {
    fail('${file.path} must exist');
  }
  return file.readAsStringSync();
}

List<String> _plistArray(String plist, String key) {
  final array = RegExp(
    '<key>${RegExp.escape(key)}</key>\\s*<array>(.*?)</array>',
    multiLine: true,
    dotAll: true,
  ).firstMatch(plist);
  if (array == null) return const [];

  return RegExp(r'<string>([^<]+)</string>')
      .allMatches(array.group(1)!)
      .map((match) => match.group(1)!)
      .toList();
}
