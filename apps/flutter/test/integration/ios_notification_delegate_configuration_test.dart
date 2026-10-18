import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'AppDelegate installs the notification delegate before Flutter launch',
    () {
      final source = File('ios/Runner/AppDelegate.swift').readAsStringSync();
      final launchStart = source.indexOf(
        'override func application(\n'
        '    _ application: UIApplication,\n'
        '    didFinishLaunchingWithOptions',
      );
      final nextLifecycleMethod = source.indexOf(
        'override func applicationWillEnterForeground',
        launchStart,
      );

      expect(launchStart, isNonNegative,
          reason: 'Launch lifecycle hook missing.',);
      expect(
        nextLifecycleMethod,
        greaterThan(launchStart),
        reason: 'Could not isolate the launch lifecycle hook.',
      );

      final launchHook = source.substring(launchStart, nextLifecycleMethod);
      const delegateAssignment =
          'UNUserNotificationCenter.current().delegate = self';
      final delegateIndex = launchHook.indexOf(delegateAssignment);
      final flutterLaunchIndex = launchHook.indexOf('finishFlutterLaunch(');

      expect(
        source,
        contains('import UserNotifications'),
        reason: 'AppDelegate must import the notification-center API.',
      );
      expect(
        delegateIndex,
        isNonNegative,
        reason:
            'Local notification presentation and tap callbacks need AppDelegate '
            'installed as the notification-center delegate.',
      );
      expect(
        delegateIndex,
        lessThan(flutterLaunchIndex),
        reason:
            'Firebase Messaging captures the existing delegate during Flutter '
            'plugin registration, so ownership must be installed first.',
      );
    },
  );
}
