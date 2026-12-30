// ADR-012 F8: every shipped ARB locale carries every English message key, in
// the same order and with the same placeholders. A key therefore reaches a user
// in each locale through a translation someone wrote, never through a silent
// English fallback.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _dir = 'lib/l10n';
const _english = '$_dir/app_en.arb';

/// The message keys of an ARB file, in file order, each with its placeholder
/// names. `@`-prefixed metadata entries are not messages.
Map<String, List<String>> _messages(String path) {
  final decoded = jsonDecode(File(path).readAsStringSync());
  if (decoded is! Map<String, Object?>) fail('$path is not a JSON object');
  final messages = <String, List<String>>{};
  for (final entry in decoded.entries) {
    if (entry.key.startsWith('@')) continue;
    final value = entry.value;
    if (value is! String) fail('$path: ${entry.key} is not a string message');
    messages[entry.key] = [
      for (final match in RegExp(r'\{(\w+)\}').allMatches(value))
        match.group(1),
    ].whereType<String>().toSet().toList()..sort();
  }
  return messages;
}

/// Every shipped non-English ARB file.
List<String> _localeFiles() => [
      for (final entity in Directory(_dir).listSync())
        if (entity is File &&
            entity.path.endsWith('.arb') &&
            !entity.path.endsWith('app_en.arb'))
          entity.path,
    ]..sort();

void main() {
  final english = _messages(_english);
  final locales = _localeFiles();

  test('the shipped locale set is not empty', () {
    expect(locales, isNotEmpty);
  });

  test('every locale carries every English message key and no other', () {
    final englishKeys = english.keys.toSet();
    for (final path in locales) {
      final keys = _messages(path).keys.toSet();
      expect(
        englishKeys.difference(keys),
        isEmpty,
        reason: '$path lacks English keys',
      );
      expect(
        keys.difference(englishKeys),
        isEmpty,
        reason: '$path has keys English does not',
      );
    }
  });

  test('logoutSyncFirst sits between the same neighbours as in English', () {
    final keys = english.keys.toList();
    final at = keys.indexOf('logoutSyncFirst');
    expect(at, greaterThan(0));
    final before = keys[at - 1];
    final after = keys[at + 1];
    for (final path in locales) {
      final localeKeys = _messages(path).keys.toList();
      final localeAt = localeKeys.indexOf('logoutSyncFirst');
      expect(localeAt, greaterThan(0), reason: '$path lacks logoutSyncFirst');
      expect(localeKeys[localeAt - 1], before, reason: path);
      expect(localeKeys[localeAt + 1], after, reason: path);
    }
  });

  test('every locale uses the same placeholder names as English for each key',
      () {
    for (final path in locales) {
      final messages = _messages(path);
      for (final key in english.keys) {
        expect(
          messages[key],
          english[key],
          reason: '$path: $key has different placeholders',
        );
      }
    }
  });

  test('logoutSyncFirst is translated, not the English text, in every locale',
      () {
    final englishText = _text(_english, 'logoutSyncFirst');
    expect(englishText, 'Sync first');
    for (final path in locales) {
      expect(
        _text(path, 'logoutSyncFirst'),
        isNot(englishText),
        reason: '$path still carries the English logoutSyncFirst',
      );
    }
  });
}

/// The message text of [key] in the ARB file at [path].
String _text(String path, String key) {
  final decoded = jsonDecode(File(path).readAsStringSync());
  if (decoded is! Map<String, Object?>) fail('$path is not a JSON object');
  final value = decoded[key];
  if (value is! String) fail('$path has no string message $key');
  return value;
}
