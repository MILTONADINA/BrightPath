import 'dart:io';

// These source-of-truth checks run on the Dart VM and need no device.
// ignore: depend_on_referenced_packages
import 'package:test/test.dart';

void main() {
  group('native release configuration', () {
    test('forced-update fallback targets the installed Android package', () {
      final androidBuild =
          File('android/app/build.gradle.kts').readAsStringSync();
      final versionHelper = File(
        '../../backend/src/app-version/app-version.helpers.ts',
      ).readAsStringSync();
      final applicationId = RegExp(
        r'applicationId\s*=\s*"([^"]+)"',
      ).firstMatch(androidBuild)?.group(1);

      expect(applicationId, 'school.brightpath.brightpath');
      expect(
        versionHelper,
        contains(
          'https://play.google.com/store/apps/details?id=$applicationId',
        ),
        reason: 'A forced update must open the listing for the installed app.',
      );
    });

    test('the iOS Runner supports phones only in every build mode', () {
      final project =
          File('ios/Runner.xcodeproj/project.pbxproj').readAsStringSync();
      final families = RegExp(
        r'TARGETED_DEVICE_FAMILY\s*=\s*"?([^";]+)"?;',
      ).allMatches(project).map((match) => match.group(1)!.trim()).toList();

      expect(families, hasLength(3));
      expect(families, everyElement('1'));
    });

    test('Android release artifacts use R8 and resource shrinking', () {
      final androidBuild =
          File('android/app/build.gradle.kts').readAsStringSync();
      final release = _gradleBlock(androidBuild, 'release');

      expect(release, contains('isMinifyEnabled = true'));
      expect(release, contains('isShrinkResources = true'));
      expect(
        release,
        contains('getDefaultProguardFile("proguard-android-optimize.txt")'),
      );
      expect(release, contains('"proguard-rules.pro"'));
    });
  });
}

String _gradleBlock(String source, String name) {
  final marker = RegExp('\\b${RegExp.escape(name)}\\s*\\{').firstMatch(source);
  if (marker == null) fail('Missing Gradle block: $name');

  final openBrace = source.indexOf('{', marker.start);
  var depth = 0;
  for (var index = openBrace; index < source.length; index += 1) {
    if (source[index] == '{') depth += 1;
    if (source[index] == '}') depth -= 1;
    if (depth == 0) return source.substring(openBrace + 1, index);
  }

  fail('Unclosed Gradle block: $name');
}
