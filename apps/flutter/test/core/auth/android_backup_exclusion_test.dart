import 'dart:io';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

// ADR-012 "Falsifiers and acceptance tests", F13: Android backup exclusion.
// Credentials and the offline database must never leave the device through
// Android cloud backup or device-to-device transfer (OWNER-NATIVE-001 item 3).
// These checks read the shipped manifest and resource files on the Dart VM so
// CI catches a regression without an emulator.

const _manifestPath = 'android/app/src/main/AndroidManifest.xml';
const _resXml = 'android/app/src/main/res/xml';

/// Files flutter_secure_storage 10.x writes under shared_prefs/ with the
/// default options this app uses (FlutterSecureStorageConfig DEFAULT_PREF_NAME,
/// the legacy key store and the legacy global configuration file).
const _secureStoragePrefs = [
  'FlutterSecureStorage.xml',
  'FlutterSecureKeyStorage.xml',
  'FlutterSecureStorageConfiguration.xml',
];

String _read(String path) => File(path).readAsStringSync();

String _stripComments(String xml) =>
    xml.replaceAll(RegExp(r'<!--.*?-->', dotAll: true), '');

/// The Drift file name the app really opens, read from the factory source so a
/// rename that the backup rules miss fails here.
String _driftFileName() {
  final source = _read('lib/core/database/app_database.dart');
  final match = RegExp(r"p\.join\(dbFolder\.path, '([^']+)'\)").firstMatch(
    source,
  );
  expect(match, isNotNull, reason: 'AppDatabase.open() file name not found');
  return match!.group(1)!;
}

Set<String> _excludes(String xml) => RegExp(
      r'<exclude\s+domain="([^"]+)"\s+path="([^"]+)"\s*/>',
    ).allMatches(xml).map((m) => '${m.group(1)}:${m.group(2)}').toSet();

String _section(String xml, String tag) {
  final match = RegExp('<$tag>(.*?)</$tag>', dotAll: true).firstMatch(xml);
  expect(match, isNotNull, reason: '<$tag> section missing');
  return match!.group(1)!;
}

void _expectCustodyExcluded(Set<String> excludes, String where) {
  final db = _driftFileName();
  for (final file in _secureStoragePrefs) {
    expect(excludes, contains('sharedpref:$file'), reason: '$where: $file');
  }
  for (final suffix in ['', '-wal', '-shm']) {
    expect(
      excludes,
      contains('root:app_flutter/$db$suffix'),
      reason: '$where: Drift database $db$suffix',
    );
  }
}

void main() {
  group('F13 Android backup exclusion (ADR-012 section 3, OWNER-NATIVE-001)',
      () {
    final manifest = _stripComments(_read(_manifestPath));

    test('F13 OWNER-NATIVE-001 manifest keeps allowBackup false', () {
      expect(manifest, contains('android:allowBackup="false"'));
    });

    test(
        'F13 OWNER-NATIVE-001 manifest declares dataExtractionRules and '
        'fullBackupContent resources that exist', () {
      expect(
        manifest,
        contains('android:dataExtractionRules="@xml/data_extraction_rules"'),
      );
      expect(
        manifest,
        contains('android:fullBackupContent="@xml/backup_rules"'),
      );
      expect(File('$_resXml/data_extraction_rules.xml').existsSync(), isTrue);
      expect(File('$_resXml/backup_rules.xml').existsSync(), isTrue);
    });

    test(
        'F13 OWNER-NATIVE-001 data extraction rules exclude secure storage and '
        'the Drift database from cloud backup and device transfer', () {
      final xml = _stripComments(_read('$_resXml/data_extraction_rules.xml'));
      expect(xml, contains('<data-extraction-rules>'));
      for (final tag in ['cloud-backup', 'device-transfer']) {
        _expectCustodyExcluded(_excludes(_section(xml, tag)), tag);
      }
    });

    test(
        'F13 OWNER-NATIVE-001 full backup content excludes secure storage and '
        'the Drift database', () {
      final xml = _stripComments(_read('$_resXml/backup_rules.xml'));
      _expectCustodyExcluded(
        _excludes(_section(xml, 'full-backup-content')),
        'full-backup-content',
      );
    });

    test(
        'F13 NOT_PROVEN (explicit AndroidOptions with a Keystore security-level '
        'check needs app_secure_storage.dart, a core-session file outside this '
        'slice, plus a KeyInfo platform channel) - today the plugin defaults '
        'apply', () {
      expect(
        appSecureStorage.aOptions.toMap(),
        AndroidOptions.defaultOptions.toMap(),
      );
    });
  });
}
