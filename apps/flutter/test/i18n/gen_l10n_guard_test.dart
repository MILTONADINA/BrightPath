// test/i18n/gen_l10n_guard_test.dart
//
// tool/gen_l10n.sh writes only into the checkout it lives in: it refuses a
// caller standing in another checkout, a generated folder that leads outside,
// and an --out folder that already holds files.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _generated = 'lib/l10n/app_localizations_generated/l10n';

Directory _temp(String name) {
  final dir = Directory.systemTemp.createTempSync(name);
  addTearDown(() => dir.deleteSync(recursive: true));
  return dir;
}

/// Runs [script] from [from] with flutter pointing nowhere, so a run the guard
/// lets through fails before it generates anything.
ProcessResult _run(
  String script,
  String from, [
  List<String> args = const [],
]) =>
    Process.runSync(
      'bash',
      [script, ...args],
      workingDirectory: from,
      environment: const {'FLUTTER_ROOT': '/nonexistent-flutter'},
    );

String get _script => File('tool/gen_l10n.sh').absolute.path;

void main() {
  test('a caller standing in another checkout is refused', () {
    final other = _temp('other_checkout_');
    Process.runSync('git', ['init', '-q'], workingDirectory: other.path);

    final run = _run(_script, other.path);

    expect(run.exitCode, 65, reason: '${run.stderr}');
    expect('${run.stderr}', contains('another checkout'));
  });

  test('a generated folder that leads outside the checkout is refused', () {
    final app = _temp('app_');
    final outside = _temp('outside_');
    Directory('${app.path}/tool').createSync();
    File(_script).copySync('${app.path}/tool/gen_l10n.sh');
    Directory('${app.path}/lib/l10n/app_localizations_generated')
        .createSync(recursive: true);
    Link('${app.path}/$_generated').createSync(outside.path);

    final run = _run('${app.path}/tool/gen_l10n.sh', app.path);

    expect(run.exitCode, 65, reason: '${run.stderr}');
    expect('${run.stderr}', contains('outside'));
    expect(outside.listSync(), isEmpty);
  });

  test('a generated file that is a link is refused', () {
    final app = _temp('app_');
    final outside = _temp('outside_');
    final target = File('${outside.path}/kept.dart')..writeAsStringSync('kept');
    Directory('${app.path}/tool').createSync();
    File(_script).copySync('${app.path}/tool/gen_l10n.sh');
    Directory('${app.path}/$_generated').createSync(recursive: true);
    Link('${app.path}/$_generated/app_localizations.dart')
        .createSync(target.path);

    final run = _run('${app.path}/tool/gen_l10n.sh', app.path);

    expect(run.exitCode, 65, reason: '${run.stderr}');
    expect(target.readAsStringSync(), 'kept');
  });

  test('--out never overwrites: a folder that holds files is refused', () {
    final out = _temp('out_');
    File('${out.path}/mine.dart').writeAsStringSync('mine');

    final run = _run(_script, Directory.current.path, ['--out', out.path]);

    expect(run.exitCode, 65, reason: '${run.stderr}');
    expect(File('${out.path}/mine.dart').readAsStringSync(), 'mine');
    expect(out.listSync(), hasLength(1));
  });
}
