// ADR-011 "Backup exclusion" (iOS) and INV-SEC-072: AppDatabase.open always
// asks the brightpath/backup_exclusion channel to exclude the store, so every
// engine that can open it needs a handler. These checks read the shipped
// Runner/AppDelegate.swift on the Dart VM, the same way the Android backup
// test reads the manifest, so CI catches a regression without a device build.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _appDelegatePath = 'ios/Runner/AppDelegate.swift';

String _source() => File(_appDelegatePath).readAsStringSync();

/// The braced body that starts at the first `{` after [marker].
String _bodyAfter(String source, String marker) {
  final markerIndex = source.indexOf(marker);
  expect(markerIndex, isNot(-1), reason: '$marker not found in $_appDelegatePath');
  final open = source.indexOf('{', markerIndex);
  expect(open, isNot(-1), reason: '$marker has no body');
  var depth = 0;
  for (var index = open; index < source.length; index++) {
    if (source[index] == '{') depth++;
    if (source[index] == '}') {
      depth--;
      if (depth == 0) return source.substring(open, index + 1);
    }
  }
  fail('$marker has an unbalanced body');
}

void main() {
  group('ADR-011 "Backup exclusion" — iOS engine wiring', () {
    test(
        'ADR-011 evidence item 12: the WorkManager background engine registers '
        'the brightpath/backup_exclusion handler', () {
      final registrant = _bodyAfter(_source(), 'setPluginRegistrantCallback');

      expect(_source(), contains('brightpath/backup_exclusion'));
      expect(registrant, contains('registerBackupExclusion'));
    });

    test(
        'ADR-011 "Backup exclusion": the UI engine and the background engine '
        'install one handler through one function', () {
      final source = _source();
      final implicitEngine =
          _bodyAfter(source, 'func didInitializeImplicitFlutterEngine');

      expect(source, contains('static func registerBackupExclusion'));
      expect(implicitEngine, contains('registerBackupExclusion'));
    });

    test(
        'ADR-011 "Backup exclusion": the handler guards the registrar and '
        'accepts only the app Documents store', () {
      final handler = _bodyAfter(_source(), 'static func registerBackupExclusion');

      expect(handler, contains('guard let registrar'));
      expect(handler, isNot(contains('forPlugin: "BackupExclusion")!')));
      expect(handler, contains('documentDirectory'));
    });
  });
}
