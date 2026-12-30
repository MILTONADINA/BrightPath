// INV-VERIFY-024-TOPOLOGY: Verifies Android native build wiring (Gradle settings, app build file and merged-manifest inputs) that no Dart test can execute.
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

    test('Firebase never starts before the Dart push gate (ADR-012 D1)', () {
      final manifest =
          File('android/app/src/main/AndroidManifest.xml').readAsStringSync();

      expect(
        manifest,
        matches(
          RegExp(
            r'<provider\s+'
            r'android:name="com\.google\.firebase\.provider\.FirebaseInitProvider"\s+'
            r'android:authorities="\$\{applicationId\}\.firebaseinitprovider"\s+'
            r'tools:node="remove"\s*/>',
            multiLine: true,
          ),
        ),
        reason: 'FirebaseInitProvider starts Firebase at process start, and '
            'Firebase Installations then writes its JWT to the sandbox.',
      );
      expect(
        manifest,
        matches(
          RegExp(
            r'android:name="firebase_messaging_auto_init_enabled"\s+'
            r'android:value="false"',
          ),
        ),
        reason: 'FCM auto-init must wait for an admitted push profile.',
      );
    });

    test('release signing never silently falls back to the debug key', () {
      final appBuild = File('android/app/build.gradle.kts').readAsStringSync();

      expect(
        appBuild,
        contains('BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE'),
        reason: 'Non-publishable release artifacts require an explicit opt-in.',
      );
      expect(
        appBuild,
        contains('throw GradleException('),
        reason: 'A normal release build must fail without upload credentials.',
      );
      expect(
        appBuild,
        isNot(
          matches(
            RegExp(
              r'else\s*\{\s*signingConfigs\.getByName\("debug"\)\s*\}',
              multiLine: true,
            ),
          ),
        ),
        reason: 'An unconditional debug-key fallback produces a rejected AAB.',
      );
    });

    test('one-shot gallery picking does not request broad media access', () {
      final manifest =
          File('android/app/src/main/AndroidManifest.xml').readAsStringSync();

      expect(
        manifest,
        contains('xmlns:tools="http://schemas.android.com/tools"'),
        reason: 'Manifest-merger removals require the Android tools namespace.',
      );
      expect(
        manifest,
        contains('android.permission.CAMERA'),
        reason: 'The camera picker still needs its runtime permission.',
      );
      for (final permission in const [
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
      ]) {
        expect(
          manifest,
          matches(
            RegExp(
              '<uses-permission\\s+'
              'android:name="${RegExp.escape(permission)}"\\s+'
              'tools:node="remove"\\s*/>',
              multiLine: true,
            ),
          ),
          reason: '$permission must be removed from dependency manifests.',
        );
      }
    });

    test('forced-update links can resolve an external HTTPS handler', () {
      final manifest =
          File('android/app/src/main/AndroidManifest.xml').readAsStringSync();
      final queries = RegExp(
        r'<queries>(.*?)</queries>',
        multiLine: true,
        dotAll: true,
      ).firstMatch(manifest)?.group(1);

      expect(queries, isNotNull);
      expect(
        queries,
        matches(
          RegExp(
            r'<intent>\s*'
            r'<action android:name="android\.intent\.action\.VIEW"\s*/>\s*'
            r'<category android:name="android\.intent\.category\.BROWSABLE"\s*/>\s*'
            r'<data android:scheme="https"\s*/>\s*'
            r'</intent>',
            multiLine: true,
          ),
        ),
        reason: 'Android 11+ must expose the HTTPS handler queried before a '
            'non-dismissible forced-update screen opens Google Play.',
      );
    });
  });
}
