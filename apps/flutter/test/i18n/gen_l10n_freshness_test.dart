// INV-VERIFY-024-CLASS: Enumerates every generated localisation file and every locale file, and compares them with a fresh run of the tool.
// test/i18n/gen_l10n_freshness_test.dart
//
// tool/gen_l10n.sh is the one entry point for every localisation set. It must
// write the same bytes every time, the committed Dart must be what it writes,
// and every locale of every set must carry every key of that set's template.

@Timeout(Duration(minutes: 6))
library;

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _generated = 'lib/l10n/app_localizations_generated/l10n';

Map<String, String> collectSourceFiles(Directory dir) => {
      for (final file in dir.listSync().whereType<File>())
        if (file.path.endsWith('.dart'))
          file.uri.pathSegments.last: file.readAsStringSync(),
    };

Future<Map<String, String>> _generate() async {
  final out = Directory.systemTemp.createTempSync('gen_l10n_');
  addTearDown(() => out.deleteSync(recursive: true));
  final run = await Process.run(
    'bash',
    ['tool/gen_l10n.sh', '--out', out.path],
  );
  expect(run.exitCode, 0, reason: '${run.stderr}');
  return collectSourceFiles(out);
}

/// Set name to (file prefix, folder): the main set and every `lib/l10n/<set>`.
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
  test('the tool is deterministic and the committed Dart is what it writes',
      () async {
    final first = await _generate();
    final second = await _generate();
    final committed = collectSourceFiles(Directory(_generated));

    expect(second.keys.toSet(), first.keys.toSet());
    expect(committed.keys.toSet(), first.keys.toSet());
    for (final name in first.keys) {
      expect(second[name] == first[name], isTrue, reason: '$name differs');
      expect(
        committed[name] == first[name],
        isTrue,
        reason: '$name is stale: run tool/gen_l10n.sh',
      );
    }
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
