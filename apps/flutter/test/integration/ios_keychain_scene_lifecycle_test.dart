import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

String _swiftMethod(String source, String signature) {
  final start = source.indexOf(signature);
  if (start < 0) return '';
  final openingBrace = source.indexOf('{', start);
  if (openingBrace < 0) return '';
  var depth = 0;
  for (var index = openingBrace; index < source.length; index++) {
    if (source[index] == '{') depth++;
    if (source[index] == '}') {
      depth--;
      if (depth == 0) return source.substring(start, index + 1);
    }
  }
  return '';
}

void main() {
  test('active iOS scene retries a locked-launch keychain migration', () {
    final plist = File('ios/Runner/Info.plist').readAsStringSync();
    final appDelegate = File('ios/Runner/AppDelegate.swift').readAsStringSync();
    final sceneDelegate =
        File('ios/Runner/SceneDelegate.swift').readAsStringSync();

    expect(
      plist,
      contains(r'$(PRODUCT_MODULE_NAME).SceneDelegate'),
      reason: 'The scene lifecycle must be active for this regression.',
    );
    final sceneForeground = _swiftMethod(
      sceneDelegate,
      'override func sceneWillEnterForeground(_ scene: UIScene)',
    );
    expect(
      sceneForeground,
      isNotEmpty,
      reason: 'The active SceneDelegate currently bypasses the app hook.',
    );
    const retry = 'retryKeychainAccessibilityMigration()';
    expect(appDelegate, contains('func $retry'));
    final retryMethod = _swiftMethod(appDelegate, 'func $retry');
    expect(
      retryMethod,
      contains('keychainMigration()'),
      reason: 'The scene hook must reach the actual migration seam.',
    );
    expect(sceneForeground, contains(retry));
    expect(
      sceneForeground.indexOf(retry),
      lessThan(
        sceneForeground.indexOf('super.sceneWillEnterForeground(scene)'),
      ),
      reason: 'Legacy credentials must be readable before Flutter resumes.',
    );
  });

  test('scene retry is narrow and does not duplicate launch registration', () {
    final source = File('ios/Runner/SceneDelegate.swift').readAsStringSync();
    final sceneForeground = _swiftMethod(
      source,
      'override func sceneWillEnterForeground(_ scene: UIScene)',
    );

    expect(
      'retryKeychainAccessibilityMigration()'
          .allMatches(sceneForeground)
          .length,
      1,
    );
    expect(sceneForeground, isNot(contains('backgroundSyncRegistration')));
  });
}
