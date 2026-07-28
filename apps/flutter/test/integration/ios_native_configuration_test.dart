import 'dart:io';

// This configuration-only test deliberately runs on the Dart VM; Flutter's
// test dependency supplies package:test without requiring a device/runtime.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

void main() {
  group('iOS native configuration', () {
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

    test('atomically migrates legacy keychain accessibility for upgrades', () {
      final appDelegate =
          File('ios/Runner/AppDelegate.swift').readAsStringSync();

      expect(appDelegate, contains('import Security'));
      expect(appDelegate, contains('kSecAttrAccessibleWhenUnlocked'));
      expect(
        appDelegate,
        contains('kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly'),
      );
      expect(appDelegate, contains('SecItemUpdate('));
      expect(
        appDelegate.indexOf('migrateSecureStorageForBackgroundAccess()'),
        lessThan(
          appDelegate.indexOf('WorkmanagerPlugin.registerPeriodicTask'),
        ),
      );
      final foregroundMethod = RegExp(
        r'override func applicationWillEnterForeground'
        r'\(_ application: UIApplication\) \{([\s\S]*?)\n  \}',
      ).firstMatch(appDelegate);
      expect(foregroundMethod, isNotNull);
      expect(
        foregroundMethod!.group(1),
        allOf(
          contains('migrateSecureStorageForBackgroundAccess()'),
          contains('super.applicationWillEnterForeground(application)'),
        ),
        reason: 'migration must retry when a locked background launch later '
            'enters the foreground',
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
  });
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
