// ADR-011 decision 5 / INV-SEC-024 / INV-SEC-072: a plaintext database from a
// pre-encryption build (and its -wal and -shm) is purged before a key is
// resolved, a purge failure blocks admission, and an encrypted store is never
// touched by that purge. Host tests only; no device custody is claimed.

import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:flutter_test/flutter_test.dart';

final _key = Uint8List.fromList(List<int>.generate(32, (i) => i + 1));

const _plaintextHeader = 'SQLite format 3\u0000';
const _walMarker = 'PLAINTEXT-WAL-PAGES';

class _AbsentKeyCustodian implements LocalStoreKeyCustodian {
  int created = 0;

  @override
  Future<Uint8List?> read() async => null;

  @override
  Future<Uint8List> createVerified() async {
    created++;
    return _key;
  }

  @override
  Future<void> delete() async {}
}

class _FixedKeyCustodian implements LocalStoreKeyCustodian {
  _FixedKeyCustodian(this.key);

  final Uint8List key;

  @override
  Future<Uint8List?> read() async => key;

  @override
  Future<Uint8List> createVerified() async => throw StateError('not expected');

  @override
  Future<void> delete() async {}
}

bool _isPlaintext(File file) {
  final bytes = file.readAsBytesSync();
  if (bytes.length < 16) return false;
  return String.fromCharCodes(bytes.take(16)) == _plaintextHeader;
}

Iterable<File> _files(Directory directory) =>
    directory.listSync().whereType<File>();

void main() {
  group('ADR-011 decision 5 — plaintext purge', () {
    late Directory directory;
    late File main;

    setUp(() async {
      directory = await Directory.systemTemp.createTemp('bp-plaintext-purge-');
      main = File('${directory.path}/brightpath.sqlite')
        ..writeAsBytesSync('$_plaintextHeader${'learner rows' * 64}'.codeUnits);
      File('${main.path}-wal').writeAsStringSync('$_walMarker $_walMarker');
      File('${main.path}-shm').writeAsStringSync(_walMarker);
    });

    tearDown(() async {
      await Process.run('chmod', ['700', directory.path]);
      await directory.delete(recursive: true);
    });

    test(
        'ADR-011 decision 5: the plaintext database and both companions are '
        'deleted before a key is resolved, and no plaintext page survives',
        () async {
      final custodian = _AbsentKeyCustodian();
      final db = await AppDatabase.open(
        custodian: custodian,
        directoryResolver: () async => directory,
        backupExcluder: (_) async {},
      );
      addTearDown(db.close);
      await db.customSelect('SELECT count(*) AS c FROM sqlite_master').getSingle();

      expect(_isPlaintext(main), isFalse);
      final leftovers = _files(directory)
          .where(
            (f) => String.fromCharCodes(f.readAsBytesSync()).contains(_walMarker),
          )
          .toList();
      // SQLite recreates -wal/-shm for the new encrypted store; none of the
      // files in the directory now holds a plaintext page.
      expect(leftovers, isEmpty);
      // The purge follows the "absent key, absent files" row: one new key.
      expect(custodian.created, 1);
      expect(main.existsSync(), isTrue);
      expect(_isPlaintext(main), isFalse);
    });

    test(
        'INV-SEC-024: a purge that cannot delete the plaintext file blocks '
        'admission instead of opening it', () async {
      final result = await Process.run('chmod', ['500', directory.path]);
      expect(result.exitCode, 0);

      Object? failure;
      try {
        final db = await AppDatabase.open(
          custodian: _FixedKeyCustodian(_key),
          directoryResolver: () async => directory,
          backupExcluder: (_) async {},
        );
        await db.close();
      } catch (error) {
        failure = error;
      }

      expect(failure, isNotNull);
      expect(_isPlaintext(main), isTrue);
    });

    test(
        'INV-SEC-072: an encrypted store is opened again, never purged as '
        'plaintext', () async {
      final first = await AppDatabase.open(
        custodian: _FixedKeyCustodian(_key),
        directoryResolver: () async => directory,
        backupExcluder: (_) async {},
      );
      final sizeBefore = main.lengthSync();
      await first.close();

      final second = await AppDatabase.open(
        custodian: _FixedKeyCustodian(_key),
        directoryResolver: () async => directory,
        backupExcluder: (_) async {},
      );
      addTearDown(second.close);
      await second.customSelect('SELECT count(*) AS c FROM sqlite_master').getSingle();

      expect(_isPlaintext(main), isFalse);
      expect(main.lengthSync(), greaterThanOrEqualTo(sizeBefore));
    });
  });
}
