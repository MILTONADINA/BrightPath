import 'dart:io';

// These native configuration checks run on the Dart VM so CI can catch
// Android release wiring regressions without requiring an emulator.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

void main() {
  group('Android native configuration', () {
    test('applies the Google Services plugin that generates Firebase resources',
        () {
      final settings = File('android/settings.gradle.kts').readAsStringSync();
      final appBuild = File('android/app/build.gradle.kts').readAsStringSync();

      expect(
        settings,
        matches(
          RegExp(
            r'id\("com\.google\.gms\.google-services"\)\s+'
            r'version\s+"4\.5\.0"\s+apply false',
          ),
        ),
      );
      expect(
        appBuild,
        matches(RegExp(r'id\("com\.google\.gms\.google-services"\)')),
      );
    });

    test('one-shot gallery picking does not request broad media access', () {
      final manifest =
          File('android/app/src/main/AndroidManifest.xml').readAsStringSync();

      expect(
        manifest,
        contains('android.permission.CAMERA'),
        reason: 'The camera picker still needs its runtime permission.',
      );
      for (final permission in const [
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_EXTERNAL_STORAGE',
      ]) {
        expect(
          manifest,
          isNot(contains(permission)),
          reason: '$permission grants access broader than the system picker.',
        );
      }
    });
  });
}
