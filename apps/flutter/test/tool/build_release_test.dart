import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';

void main() {
  test('release entry point passes the exact custody profile to Flutter', () async {
    final dir = await Directory.systemTemp.createTemp('bp-release-stub-');
    addTearDown(() => dir.delete(recursive: true));
    final stub = File('${dir.path}/flutter');
    await stub.writeAsString('#!/bin/bash\nprintf "%s\\n" "\$@" > "\$BP_CAPTURE"\n');
    await Process.run('chmod', ['+x', stub.path]);
    for (final target in ['appbundle', 'apk', 'ios']) {
      final capture = File('${dir.path}/$target.args');
      final result = await Process.run('bash', ['tool/build_release.sh', target],
          environment: {'PATH': '${dir.path}:${Platform.environment['PATH']}',
            'BP_CAPTURE': capture.path, 'BP_NATIVE_CUSTODY_PROFILE': 'profile-1',},);
      expect(result.exitCode, 0, reason: '${result.stderr}');
      expect(await capture.readAsLines(), [
        'build', target, '--release',
        '--dart-define=BP_NATIVE_CUSTODY_PROFILE=profile-1',
      ]);
    }
    expect(approvedNativeCustodyProfiles, isEmpty);
    expect(NativeCustodyActivation.evaluate(profileValue: 'profile-1',
        debugBuild: false, unprovedDevelopmentOptIn: true,).enabled, isFalse,);
  });

  test('empty profile stays explicit and caller arguments survive the process boundary', () async {
    final dir = await Directory.systemTemp.createTemp('bp-release-empty-');
    addTearDown(() => dir.delete(recursive: true));
    final stub = File('${dir.path}/flutter');
    await stub.writeAsString('#!/bin/bash\nprintf "%s\\n" "\$@" > "\$BP_CAPTURE"\n');
    await Process.run('chmod', ['+x', stub.path]);
    final capture = File('${dir.path}/args');
    final result = await Process.run('bash', ['tool/build_release.sh', 'ios',
      '--no-codesign', '--dart-define=API_BASE_URL=https://api.localhost/api/v1',],
      environment: {'PATH': '${dir.path}:${Platform.environment['PATH']}',
        'BP_CAPTURE': capture.path, 'BP_NATIVE_CUSTODY_PROFILE': '',},);
    expect(result.exitCode, 0);
    expect(await capture.readAsLines(), ['build', 'ios', '--release',
      '--dart-define=BP_NATIVE_CUSTODY_PROFILE=', '--no-codesign',
      '--dart-define=API_BASE_URL=https://api.localhost/api/v1',]);
    expect(NativeCustodyActivation.evaluate(profileValue: '', debugBuild: false)
      .releaseEligible, isFalse,);
  });

  test('invalid target and development overrides refuse before Flutter', () async {
    final dir = await Directory.systemTemp.createTemp('bp-release-refused-');
    addTearDown(() => dir.delete(recursive: true));
    final stub = File('${dir.path}/flutter');
    await stub.writeAsString('#!/bin/bash\nexit 0\n');
    await Process.run('chmod', ['+x', stub.path]);
    for (final args in [<String>[], ['web'], ['apk', '--debug'], ['apk', '--profile'],
      ['ios', '--dart-define=BP_NATIVE_CUSTODY_PROFILE=other'],
      ['ios', '--dart-define=BP_NATIVE_CUSTODY_UNPROVED_DEV=true'],]) {
      final result = await Process.run('bash', ['tool/build_release.sh', ...args],
        environment: {'PATH': '${dir.path}:${Platform.environment['PATH']}'},);
      expect(result.exitCode, 2);
    }
  });
}
