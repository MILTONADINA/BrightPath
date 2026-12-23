// test/i18n/gen_l10n_freshness_test.dart
//
// tool/gen_l10n.sh is the one entry point for every localisation set. The
// committed Dart must be what it writes, its `--check` must fail when it is
// not, and every locale of every set must carry every key of that set's
// template.

@Timeout(Duration(minutes: 6))
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _generated = 'lib/l10n/app_localizations_generated/l10n';

/// Runs the tool of the app at [app] in check mode.
Future<ProcessResult> _check(String app) => Process.run(
      'bash',
      ['$app/tool/gen_l10n.sh', '--check'],
      workingDirectory: app,
    );

/// A copy of what the tool reads, outside any checkout.
Directory _copyOfApp() {
  final copy = Directory.systemTemp.createTempSync('gen_l10n_app_');
  addTearDown(() => copy.deleteSync(recursive: true));
  final inputs = [
    'tool/gen_l10n.sh',
    'l10n.yaml',
    'pubspec.yaml',
    'analysis_options.yaml',
    '.dart_tool/package_config.json',
    for (final file
        in Directory('lib/l10n').listSync(recursive: true).whereType<File>())
      file.path,
  ];
  for (final path in inputs) {
    final target = File('${copy.path}/$path');
    target.parent.createSync(recursive: true);
    File(path).copySync(target.path);
  }
  return copy;
}

/// Set name to folder: the main set and every `lib/l10n/<set>`.
Map<String, String> _sets() => {
      'app': 'lib/l10n',
      for (final dir in Directory('lib/l10n').listSync().whereType<Directory>())
        if (File('${dir.path}/${_name(dir.path)}_en.arb').existsSync())
          _name(dir.path): dir.path,
    };

String _name(String path) => path.split(Platform.pathSeparator).last;

Set<String> _keys(String path) => {
      for (final key in (jsonDecode(File(path).readAsStringSync()) as Map).keys)
        if (!(key as String).startsWith('@')) key,
    };

List<String> _locales(String prefix, String folder) => [
      for (final file in Directory(folder).listSync().whereType<File>())
        if (_name(file.path).startsWith('${prefix}_') &&
            file.path.endsWith('.arb'))
          _name(file.path)
              .substring(prefix.length + 1, _name(file.path).length - 4),
    ]..sort();

void main() {
  test('the committed Dart is what the tool writes, run after run', () async {
    for (var run = 0; run < 2; run++) {
      final result = await _check(Directory.current.path);
      expect(result.exitCode, 0, reason: '${result.stderr}');
    }
  });

  test('the check fails on stale output and names the file', () async {
    final app = _copyOfApp();
    File('${app.path}/$_generated/app_localizations_sync_fr.dart')
        .writeAsStringSync('// stale\n', mode: FileMode.append);

    final result = await _check(app.path);

    expect(result.exitCode, 1, reason: '${result.stderr}');
    expect('${result.stderr}', contains('app_localizations_sync_fr.dart'));
  });

  test('every set has the main set locales, each with every template key', () {
    final locales = _locales('app', 'lib/l10n');
    expect(locales, contains('en'));
    _sets().forEach((set, folder) {
      expect(_locales(set, folder), locales, reason: '$set locales');
      final template = _keys('$folder/${set}_en.arb');
      for (final locale in locales) {
        expect(
          _keys('$folder/${set}_$locale.arb'),
          template,
          reason: '${set}_$locale.arb',
        );
      }
    });
  });
}
